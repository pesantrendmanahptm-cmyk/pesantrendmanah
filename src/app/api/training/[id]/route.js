import { NextResponse } from "next/server";
import { requireActor } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions/constants";
import { handleApiError } from "@/lib/utils/api-response";
import { trainingUpdateSchema } from "@/schemas/training";
import {
  deleteTrainingSession,
  updateTrainingSession,
} from "@/repositories/activities-repository";

export async function PATCH(request, context) {
  try {
    const actor = await requireActor(PERMISSIONS.TRAINING_MANAGE);
    const { id } = await context.params;
    const body = await request.json();
    const parsed = trainingUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Data pembaruan latihan tidak valid." },
        { status: 400 }
      );
    }
    const session = await updateTrainingSession(actor, id, parsed.data);
    return NextResponse.json({ session });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(_request, context) {
  try {
    const actor = await requireActor(PERMISSIONS.TRAINING_DELETE);
    const { id } = await context.params;
    const removed = await deleteTrainingSession(actor, id);
    return NextResponse.json({ removed });
  } catch (error) {
    return handleApiError(error);
  }
}
