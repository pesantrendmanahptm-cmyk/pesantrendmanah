import { NextResponse } from "next/server";
import { requireActor } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions/constants";
import { handleApiError } from "@/lib/utils/api-response";
import { coachProfileSchema } from "@/schemas/member";
import {
  createCoachByAdmin,
  listCoachesForActor,
} from "@/repositories/users-repository";

export async function GET() {
  try {
    const actor = await requireActor();
    const coaches = await listCoachesForActor(actor);
    return NextResponse.json({ coaches });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request) {
  try {
    const actor = await requireActor(PERMISSIONS.COACHES_MANAGE);
    const body = await request.json();
    const parsed = coachProfileSchema.safeParse(body);
    if (!parsed.success || !body.fullName || !body.email) {
      return NextResponse.json(
        { error: parsed.error?.issues?.[0]?.message || "Nama, email, dan data pelatih wajib diisi." },
        { status: 400 }
      );
    }
    const coach = await createCoachByAdmin(actor, {
      ...parsed.data,
      fullName: String(body.fullName).trim(),
      email: String(body.email).trim().toLowerCase(),
      phone: body.phone || null,
    });
    return NextResponse.json({ coach }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
