import { cache } from "react";
import { cookies, headers } from "next/headers";
import { ROLES } from "../permissions/constants.js";
import { assertPermission, AuthorizationError } from "../permissions/guard.js";
import { isDevDemoModeActive, isSupabaseConfigured } from "../supabase/config.js";
import { createSupabaseServerClient } from "../supabase/server.js";
import { verifyActorEnvelope } from "./actor-header.js";
import {
  DEV_SESSION_COOKIE,
  getDummyStore,
  verifyDevSessionToken,
} from "../store/dummy-store.js";

async function resolveCurrentActorUncached() {
  const guestActor = {
    userId: null,
    email: null,
    fullName: "Guest",
    avatarUrl: null,
    role: ROLES.GUEST,
    status: "active",
    superAdminId: null,
    athleteId: null,
    coachId: null,
    isAuthenticated: false,
    isDemo: false,
  };

  if (isSupabaseConfigured()) {
    try {
      const headerStore = await headers();
      const verified = verifyActorEnvelope(
        headerStore.get("x-ptm-actor"),
        headerStore.get("x-ptm-actor-sig")
      );
      if (verified && verified.userId) {
        return verified;
      }
    } catch {
      // Diabaikan bila dipanggil di luar konteks HTTP request (mis. unit test).
    }

    const supabase = await createSupabaseServerClient();
    if (!supabase) return guestActor;

    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      return guestActor;
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select(
        "id, email, full_name, phone, avatar_url, primary_role, status, super_admin_profile:super_admin_profiles(id), coach_profile:coach_profiles(id), athlete_profile:athlete_profiles(id)"
      )
      .eq("id", user.id)
      .maybeSingle();

    if (!profile) {
      return guestActor;
    }

    const superAdminRec = Array.isArray(profile.super_admin_profile)
      ? profile.super_admin_profile[0]
      : profile.super_admin_profile;
    const coachRec = Array.isArray(profile.coach_profile)
      ? profile.coach_profile[0]
      : profile.coach_profile;
    const athleteRec = Array.isArray(profile.athlete_profile)
      ? profile.athlete_profile[0]
      : profile.athlete_profile;

    return {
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

  if (isDevDemoModeActive() || !isSupabaseConfigured()) {
    // Jika Supabase belum terkonfigurasi di local dev, baca cookie sesi dummy ter-sign HMAC
    if (process.env.NODE_ENV === "production") return guestActor;
    const cookieStore = await cookies();
    const token = cookieStore.get(DEV_SESSION_COOKIE)?.value;
    const userId = verifyDevSessionToken(token);
    if (!userId) return guestActor;

    const store = getDummyStore();
    const user = store.users.find((u) => u.id === userId);
    if (!user) return guestActor;

    const superAdmin = (store.superAdmins || []).find((a) => a.profileId === user.id);
    const athlete = store.athletes.find((a) => a.profileId === user.id);
    const coach = store.coaches.find((c) => c.profileId === user.id);

    return {
      userId: user.id,
      email: user.email,
      fullName: user.fullName,
      phone: user.phone ?? null,
      avatarUrl: user.avatarUrl ?? null,
      role: user.primaryRole,
      status: user.status,
      superAdminId: superAdmin?.id ?? null,
      athleteId: athlete?.id ?? null,
      coachId: coach?.id ?? null,
      isAuthenticated: true,
      isDemo: true,
    };
  }

  return guestActor;
}

/**
 * Mengambil aktor terautentikasi saat ini di sisi server (ter-cache per request React).
 * Mendukung Supabase Auth (produksi/terkonfigurasi) serta Dummy Store Session (development).
 */
export const getCurrentActor = cache(resolveCurrentActorUncached);

/**
 * Memastikan request memiliki aktor terautentikasi aktif dan (opsional) permission tertentu.
 * @param {string} [requiredPermission]
 */
export async function requireActor(requiredPermission) {
  const actor = await getCurrentActor();
  if (!actor.isAuthenticated || actor.role === ROLES.GUEST) {
    throw new AuthorizationError("Silakan login terlebih dahulu.", 401, "UNAUTHENTICATED");
  }
  if (actor.status !== "active") {
    throw new AuthorizationError("Akun Anda sedang nonaktif atau ditangguhkan.", 403, "ACCOUNT_INACTIVE");
  }
  if (requiredPermission) {
    assertPermission(actor, requiredPermission);
  }
  return actor;
}
