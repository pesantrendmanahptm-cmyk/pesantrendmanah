import { NextResponse } from "next/server";
import { ROLES } from "@/lib/permissions/constants";
import { getDashboardPathForRole } from "@/lib/permissions/guard";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import {
  DEV_SESSION_COOKIE,
  getDummyStore,
  signDevSessionToken,
} from "@/lib/store/dummy-store";

const DEMO_EMAIL_BY_ROLE = {
  [ROLES.SUPER_ADMIN]: "dimas@pesantrendmanah.id",
  [ROLES.COACH]: "rizky@pesantrendmanah.id",
  [ROLES.MEMBER]: "rania@pesantrendmanah.id",
  [ROLES.GUEST]: "tamu@pesantrendmanah.id",
};

/**
 * Endpoint login cepat mode demo development saat Supabase belum dihubungkan.
 * Diblokir total pada environment produksi atau ketika Supabase sudah aktif.
 */
export async function POST(request) {
  if (process.env.NODE_ENV === "production" || isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Mode demo cepat tidak tersedia pada environment ini." },
      { status: 403 }
    );
  }

  try {
    const { role } = await request.json();
    const demoEmail = DEMO_EMAIL_BY_ROLE[role];
    if (!demoEmail) {
      return NextResponse.json({ error: "Role demo tidak valid." }, { status: 400 });
    }

    const store = getDummyStore();
    const user = store.users.find((u) => u.email === demoEmail && u.status === "active");
    if (!user) {
      return NextResponse.json({ error: "Akun demo tidak ditemukan." }, { status: 404 });
    }

    const response = NextResponse.json({
      ok: true,
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        role: user.primaryRole,
      },
      redirectTo: getDashboardPathForRole(user.primaryRole, true),
    });

    response.cookies.set(DEV_SESSION_COOKIE, signDevSessionToken(user.id), {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });

    return response;
  } catch {
    return NextResponse.json({ error: "Gagal memulai sesi demo." }, { status: 400 });
  }
}
