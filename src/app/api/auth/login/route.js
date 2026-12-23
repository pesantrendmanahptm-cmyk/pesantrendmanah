import { NextResponse } from "next/server";
import { loginSchema } from "@/schemas/auth";
import { authenticateUser } from "@/repositories/auth-service";
import { DEV_SESSION_COOKIE } from "@/lib/store/dummy-store";
import { handleApiError } from "@/lib/utils/api-response";
import { checkRateLimit, getClientIp, RateLimitError } from "@/lib/utils/rate-limit";

export async function POST(request) {
  try {
    const ip = getClientIp(request);
    const ipLimit = checkRateLimit({
      key: `login:ip:${ip}`,
      limit: 20,
      windowMs: 10 * 60 * 1000,
    });
    if (!ipLimit.allowed) {
      throw new RateLimitError(
        `Terlalu banyak percobaan masuk. Coba lagi dalam ${ipLimit.retryAfterSeconds} detik.`,
        ipLimit.retryAfterSeconds
      );
    }

    const body = await request.json();
    const parsed = loginSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Data login tidak valid." },
        { status: 400 }
      );
    }

    const emailLimit = checkRateLimit({
      key: `login:email:${parsed.data.email.trim().toLowerCase()}`,
      limit: 12,
      windowMs: 10 * 60 * 1000,
    });
    if (!emailLimit.allowed) {
      throw new RateLimitError(
        `Terlalu banyak percobaan untuk akun ini. Coba lagi dalam ${emailLimit.retryAfterSeconds} detik.`,
        emailLimit.retryAfterSeconds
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
  } catch (error) {
    if (error instanceof RateLimitError) {
      return handleApiError(error);
    }
    return NextResponse.json(
      { error: "Terjadi kesalahan saat memproses login." },
      { status: 500 }
    );
  }
}
