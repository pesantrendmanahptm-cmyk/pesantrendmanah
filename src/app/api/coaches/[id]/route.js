import { NextResponse } from "next/server";
import { requireActor } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions/constants";
import { handleApiError } from "@/lib/utils/api-response";
import { coachAdminUpdateSchema } from "@/schemas/member";
import { updateCoachByAdmin } from "@/repositories/users-repository";

export async function PATCH(request, context) {
  try {
    const actor = await requireActor(PERMISSIONS.COACHES_MANAGE);
    const { id } = await context.params;
    const body = await request.json();
    const parsed = coachAdminUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Data pembaruan pelatih tidak valid." },
        { status: 400 }
      );
    }
    const coach = await updateCoachByAdmin(actor, id, parsed.data);
    return NextResponse.json({ coach });
  } catch (error) {
    return handleApiError(error);
  }
}
