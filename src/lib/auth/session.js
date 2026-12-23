import { cookies } from "next/headers";
import { ROLES } from "../permissions/constants.js";
import { assertPermission, AuthorizationError } from "../permissions/guard.js";
import { isDevDemoModeActive, isSupabaseConfigured } from "../supabase/config.js";
import { createSupabaseServerClient } from "../supabase/server.js";
import {
  DEV_SESSION_COOKIE,
  getDummyStore,
  verifyDevSessionToken,
} from "../store/dummy-store.js";

/**
 * Mengambil aktor terautentikasi saat ini di sisi server.
 * Mendukung Supabase Auth (produksi/terkonfigurasi) serta Dummy Store Session (development).
 */
export async function getCurrentActor() {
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
      .select("id, email, full_name, phone, avatar_url, primary_role, status")
      .eq("id", user.id)
      .maybeSingle();

    if (!profile) {
      return guestActor;
    }

    const [{ data: superAdminProfile }, { data: athleteProfile }, { data: coachProfile }] =
      await Promise.all([
        profile.primary_role === ROLES.SUPER_ADMIN
          ? supabase
              .from("super_admin_profiles")
              .select("id")
              .eq("profile_id", user.id)
              .maybeSingle()
          : Promise.resolve({ data: null }),
        supabase
          .from("athlete_profiles")
          .select("id")
          .eq("profile_id", user.id)
          .maybeSingle(),
        supabase
          .from("coach_profiles")
          .select("id")
          .eq("profile_id", user.id)
          .maybeSingle(),
      ]);

    return {
      userId: profile.id,
      email: profile.email,
      fullName: profile.full_name,
      phone: profile.phone ?? null,
      avatarUrl: profile.avatar_url ?? null,
      role: profile.primary_role,
      status: profile.status,
      superAdminId: superAdminProfile?.id ?? null,
      athleteId: athleteProfile?.id ?? null,
      coachId: coachProfile?.id ?? null,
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
