import { createServerClient } from "@supabase/ssr";
import { NextResponse } from "next/server";
import { ROLES } from "./lib/permissions/constants.js";
import { evaluateRouteAccess, normalizePath } from "./lib/permissions/guard.js";
import { getSupabasePublicConfig, isSupabaseConfigured } from "./lib/supabase/config.js";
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

  let response = NextResponse.next({ request });
  let role = ROLES.GUEST;
  let status = "active";

  if (isSupabaseConfigured()) {
    const { url, anonKey } = getSupabasePublicConfig();
    const supabase = createServerClient(url, anonKey, {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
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
        .select("primary_role, status")
        .eq("id", user.id)
        .maybeSingle();

      if (profile) {
        role = profile.primary_role;
        status = profile.status;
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
      }
    }
  }

  if (normalized.startsWith("/api/")) {
    const isPublicApi =
      normalized.startsWith("/api/auth/") ||
      normalized.startsWith("/api/public/") ||
      normalized === "/api/health";

    if (!isPublicApi && role === ROLES.GUEST) {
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

  const access = evaluateRouteAccess({ role, status, pathname: normalized });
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
