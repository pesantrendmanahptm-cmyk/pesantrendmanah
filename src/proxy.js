import { createServerClient } from "@supabase/ssr";
import { NextResponse } from "next/server";
import { ROLES } from "./lib/permissions/constants.js";
import { evaluateRouteAccess, normalizePath } from "./lib/permissions/guard.js";
import { getSupabasePublicConfig, isSupabaseConfigured } from "./lib/supabase/config.js";
import { signActorEnvelope } from "./lib/auth/actor-header.js";
import {
  DEV_SESSION_COOKIE,
  getDummyStore,
  verifyDevSessionToken,
} from "./lib/store/dummy-store.js";

/**
 * Next.js 16 Proxy:
 * 1. Menyegarkan cookie sesi Supabase Auth bila terkonfigurasi.
 * 2. Menegakkan proteksi Guest, redirect login berbasis role, dan otorisasi rute internal.
 * @param {import('next/server').NextRequest} request
 */
export async function proxy(request) {
  const { pathname } = request.nextUrl;
  const normalized = normalizePath(pathname);

  if (
    normalized.startsWith("/_next") ||
    normalized.startsWith("/images") ||
    normalized.startsWith("/icons") ||
    normalized === "/favicon.ico"
  ) {
    return NextResponse.next();
  }

  // Hapus header internal agar klien tidak pernah bisa memalsukan aktor
  const requestHeaders = new Headers(request.headers);
  requestHeaders.delete("x-ptm-actor");
  requestHeaders.delete("x-ptm-actor-sig");

  let response = NextResponse.next({ request: { headers: requestHeaders } });
  let role = ROLES.GUEST;
  let status = "active";
  let isAuthenticated = false;
  let verifiedActor = null;

  if (isSupabaseConfigured()) {
    const { url, anonKey } = getSupabasePublicConfig();
    const supabase = createServerClient(url, anonKey, {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request: { headers: requestHeaders } });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options)
          );
        },
      },
    });

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (user) {
      const { data: profile } = await supabase
        .from("profiles")
        .select(
          "id, email, full_name, phone, avatar_url, primary_role, status, super_admin_profile:super_admin_profiles(id), coach_profile:coach_profiles(id), athlete_profile:athlete_profiles(id)"
        )
        .eq("id", user.id)
        .maybeSingle();

      if (profile) {
        role = profile.primary_role;
        status = profile.status;
        isAuthenticated = true;
        const superAdminRec = Array.isArray(profile.super_admin_profile)
          ? profile.super_admin_profile[0]
          : profile.super_admin_profile;
        const coachRec = Array.isArray(profile.coach_profile)
          ? profile.coach_profile[0]
          : profile.coach_profile;
        const athleteRec = Array.isArray(profile.athlete_profile)
          ? profile.athlete_profile[0]
          : profile.athlete_profile;

        verifiedActor = {
          userId: profile.id,
          email: profile.email,
          fullName: profile.full_name,
          phone: profile.phone ?? null,
          avatarUrl: profile.avatar_url ?? null,
          role: profile.primary_role,
          status: profile.status,
          superAdminId:
            profile.primary_role === ROLES.SUPER_ADMIN ? superAdminRec?.id ?? null : null,
          athleteId: athleteRec?.id ?? null,
          coachId: coachRec?.id ?? null,
          isAuthenticated: true,
          isDemo: false,
        };
      }
    }
  } else if (process.env.NODE_ENV !== "production") {
    const token = request.cookies.get(DEV_SESSION_COOKIE)?.value;
    const userId = verifyDevSessionToken(token);
    if (userId) {
      const store = getDummyStore();
      const user = store.users.find((u) => u.id === userId);
      if (user) {
        role = user.primaryRole;
        status = user.status;
        isAuthenticated = true;
      }
    }
  }

  if (verifiedActor) {
    const signed = signActorEnvelope(verifiedActor);
    if (signed) {
      requestHeaders.set("x-ptm-actor", signed.payload);
      requestHeaders.set("x-ptm-actor-sig", signed.signature);
      const nextRes = NextResponse.next({ request: { headers: requestHeaders } });
      response.cookies.getAll().forEach((cookie) => {
        nextRes.cookies.set(cookie);
      });
      response = nextRes;
    }
  }

  if (normalized.startsWith("/api/")) {
    const isPublicApi =
      normalized.startsWith("/api/auth/") ||
      normalized.startsWith("/api/public/") ||
      normalized === "/api/health";

    if (!isPublicApi && !isAuthenticated) {
      return NextResponse.json(
        { error: "Autentikasi diperlukan untuk mengakses endpoint ini." },
        { status: 401 }
      );
    }

    if (!isPublicApi && status !== "active") {
      return NextResponse.json(
        { error: "Akun Anda sedang nonaktif." },
        { status: 403 }
      );
    }

    return response;
  }

  const access = evaluateRouteAccess({ role, status, isAuthenticated, pathname: normalized });
  if (!access.allowed && access.redirectTo) {
    const redirectUrl = new URL(access.redirectTo, request.url);
    return NextResponse.redirect(redirectUrl);
  }

  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
