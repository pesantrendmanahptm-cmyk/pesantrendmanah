import { NextResponse } from "next/server";
import { loginSchema } from "@/schemas/auth";
import { authenticateUser } from "@/repositories/auth-service";
import { DEV_SESSION_COOKIE } from "@/lib/store/dummy-store";

export async function POST(request) {
  try {
    const body = await request.json();
    const parsed = loginSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Data login tidak valid." },
        { status: 400 }
      );
    }

    const result = await authenticateUser(parsed.data);
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }

    const response = NextResponse.json({
      ok: true,
      user: result.user,
      redirectTo: result.redirectTo,
    });

    if (result.devToken) {
      response.cookies.set(DEV_SESSION_COOKIE, result.devToken, {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        maxAge: 60 * 60 * 24 * 7,
      });
    }

    return response;
  } catch {
    return NextResponse.json(
      { error: "Terjadi kesalahan saat memproses login." },
      { status: 500 }
    );
  }
}
