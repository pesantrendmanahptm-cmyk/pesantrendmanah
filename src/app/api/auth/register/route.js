import { NextResponse } from "next/server";
import { registerSchema } from "@/schemas/auth";
import { registerMember } from "@/repositories/auth-service";
import { DEV_SESSION_COOKIE } from "@/lib/store/dummy-store";
import { handleApiError } from "@/lib/utils/api-response";
import { checkRateLimit, getClientIp, RateLimitError } from "@/lib/utils/rate-limit";

export async function POST(request) {
  try {
    const ip = getClientIp(request);
    const regLimit = checkRateLimit({
      key: `register:ip:${ip}`,
      limit: 6,
      windowMs: 15 * 60 * 1000,
    });
    if (!regLimit.allowed) {
      throw new RateLimitError(
        `Terlalu banyak permintaan pendaftaran dari jaringan ini. Coba lagi dalam ${regLimit.retryAfterSeconds} detik.`,
        regLimit.retryAfterSeconds
      );
    }

    const body = await request.json();
    const parsed = registerSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Data pendaftaran tidak valid." },
        { status: 400 }
      );
    }

    const result = await registerMember(parsed.data);
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }

    const response = NextResponse.json({
      ok: true,
      user: result.user,
      requiresEmailConfirmation: result.requiresEmailConfirmation,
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
      { error: "Terjadi kesalahan saat memproses pendaftaran." },
      { status: 500 }
    );
  }
}
