import { NextResponse } from "next/server";
import { requireActor } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions/constants";
import { handleApiError } from "@/lib/utils/api-response";
import { trainingSessionSchema } from "@/schemas/training";
import {
  createTrainingSession,
  listTrainingSessions,
} from "@/repositories/activities-repository";

export async function GET() {
  try {
    const actor = await requireActor(PERMISSIONS.TRAINING_READ);
    return NextResponse.json({ sessions: await listTrainingSessions(actor) });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request) {
  try {
    const actor = await requireActor(PERMISSIONS.TRAINING_MANAGE);
    const body = await request.json();
    const parsed = trainingSessionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Data jadwal latihan tidak valid." },
        { status: 400 }
      );
    }
    const session = await createTrainingSession(actor, {
      ...parsed.data,
      participantIds: body.participantIds || [],
    });
    return NextResponse.json({ session }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
