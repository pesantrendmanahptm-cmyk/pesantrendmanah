import crypto from "node:crypto";
import { ROLES } from "@/lib/permissions/constants";
import { getDashboardPathForRole } from "@/lib/permissions/guard";
import { isSupabaseAdminConfigured, isSupabaseConfigured } from "@/lib/supabase/config";
import { createSupabaseAdminClient, createSupabaseServerClient } from "@/lib/supabase/server";
import {
  getDummyStore,
  hashPasswordLocal,
  signDevSessionToken,
  verifyPasswordLocal,
} from "@/lib/store/dummy-store";

/**
 * Login menggunakan email & password (Supabase Auth atau Dummy Store lokal).
 */
export async function authenticateUser({ email, password }) {
  const cleanEmail = String(email || "").trim().toLowerCase();

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.auth.signInWithPassword({
      email: cleanEmail,
      password,
    });

    if (error || !data.user) {
      return {
        ok: false,
        status: 401,
        error: "Email atau password salah.",
      };
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select("primary_role, status, full_name")
      .eq("id", data.user.id)
      .maybeSingle();

    if (!profile || profile.status !== "active") {
      await supabase.auth.signOut();
      return {
        ok: false,
        status: 403,
        error: "Akun Anda sedang nonaktif atau ditangguhkan. Hubungi Super Admin.",
      };
    }

    return {
      ok: true,
      user: {
        id: data.user.id,
        email: data.user.email,
        fullName: profile.full_name,
        role: profile.primary_role,
      },
      redirectTo: getDashboardPathForRole(profile.primary_role),
      devToken: null,
    };
  }

  if (process.env.NODE_ENV === "production") {
    return {
      ok: false,
      status: 503,
      error: "Konfigurasi autentikasi Supabase belum tersedia.",
    };
  }

  const store = getDummyStore();
  const user = store.users.find((u) => u.email.toLowerCase() === cleanEmail);
  if (!user || !verifyPasswordLocal(password, user.passwordHash)) {
    return {
      ok: false,
      status: 401,
      error: "Email atau password salah.",
    };
  }

  if (user.status !== "active") {
    return {
      ok: false,
      status: 403,
      error: "Akun Anda sedang nonaktif atau ditangguhkan.",
    };
  }

  return {
    ok: true,
    user: {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      role: user.primaryRole,
    },
    redirectTo: getDashboardPathForRole(user.primaryRole),
    devToken: signDevSessionToken(user.id),
  };
}

/**
 * Registrasi akun Anggota baru (role selalu dipaksa 'member' di sisi server).
 */
export async function registerMember({
  fullName,
  email,
  phone = "",
  primaryDiscipline = "Barebow Standart",
  password,
}) {
  const cleanEmail = String(email || "").trim().toLowerCase();

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();

    if (isSupabaseAdminConfigured()) {
      const admin = createSupabaseAdminClient();
      const { data: created, error: createErr } = await admin.auth.admin.createUser({
        email: cleanEmail,
        password,
        email_confirm: true,
        app_metadata: {
          initial_role: ROLES.MEMBER,
        },
        user_metadata: {
          full_name: fullName,
          phone,
          primary_discipline: primaryDiscipline,
        },
      });

      if (createErr || !created?.user) {
        const msg = createErr?.message || "";
        const isDuplicate =
          msg.toLowerCase().includes("already") || createErr?.status === 422;
        return {
          ok: false,
          status: isDuplicate ? 409 : 400,
          error: isDuplicate
            ? "Email sudah terdaftar. Silakan masuk atau gunakan email lain."
            : msg || "Gagal mendaftarkan akun.",
        };
      }

      const { error: signInErr } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password,
      });

      if (signInErr) {
        return {
          ok: false,
          status: 500,
          error: "Akun berhasil dibuat, namun gagal membuat sesi login otomatis.",
        };
      }

      return {
        ok: true,
        user: {
          id: created.user.id,
          email: created.user.email,
          fullName,
          role: ROLES.MEMBER,
        },
        requiresEmailConfirmation: false,
        redirectTo: "/",
        devToken: null,
      };
    }

    const { data, error } = await supabase.auth.signUp({
      email: cleanEmail,
      password,
      options: {
        data: {
          full_name: fullName,
          phone,
          primary_discipline: primaryDiscipline,
        },
      },
    });

    if (error) {
      return {
        ok: false,
        status: 400,
        error: error.message || "Gagal mendaftarkan akun.",
      };
    }

    if (Array.isArray(data.user?.identities) && data.user.identities.length === 0) {
      return {
        ok: false,
        status: 409,
        error: "Email sudah terdaftar. Silakan masuk atau gunakan email lain.",
      };
    }

    return {
      ok: true,
      user: data.user
        ? {
            id: data.user.id,
            email: data.user.email,
            fullName,
            role: ROLES.MEMBER,
          }
        : null,
      requiresEmailConfirmation: false,
      redirectTo: "/",
      devToken: null,
    };
  }

  if (process.env.NODE_ENV === "production") {
    return {
      ok: false,
      status: 503,
      error: "Konfigurasi autentikasi Supabase belum tersedia.",
    };
  }

  const store = getDummyStore();
  if (store.users.some((u) => u.email.toLowerCase() === cleanEmail)) {
    return {
      ok: false,
      status: 409,
      error: "Email sudah terdaftar. Silakan masuk atau gunakan email lain.",
    };
  }

  const userId = `user-member-${crypto.randomUUID().slice(0, 8)}`;
  const athleteId = `ath-${crypto.randomUUID().slice(0, 8)}`;
  const memberNum = String(store.athletes.length + 1).padStart(3, "0");

  const newUser = {
    id: userId,
    email: cleanEmail,
    fullName,
    phone: phone || null,
    avatarUrl: null,
    primaryRole: ROLES.MEMBER,
    status: "active",
    passwordHash: hashPasswordLocal(password),
    createdAt: new Date().toISOString(),
  };

  const newAthlete = {
    id: athleteId,
    profileId: userId,
    memberCode: `PTM-2026-${memberNum}`,
    fullName,
    gender: null,
    dateOfBirth: null,
    phone: phone || null,
    email: cleanEmail,
    address: null,
    joinDate: new Date().toISOString().slice(0, 10),
    membershipStatus: "active",
    primaryDiscipline,
    coachId: "coach-1",
    notes: "Anggota baru terdaftar via portal PesanTrendManah.",
  };

  store.users.push(newUser);
  store.athletes.push(newAthlete);
  store.coachAthletes.push({
    id: `ca-${crypto.randomUUID().slice(0, 8)}`,
    coachId: "coach-1",
    athleteId,
    isPrimary: true,
    status: "active",
  });

  return {
    ok: true,
    user: {
      id: newUser.id,
      email: newUser.email,
      fullName: newUser.fullName,
      role: newUser.primaryRole,
    },
    requiresEmailConfirmation: false,
    redirectTo: "/",
    devToken: signDevSessionToken(newUser.id),
  };
}
