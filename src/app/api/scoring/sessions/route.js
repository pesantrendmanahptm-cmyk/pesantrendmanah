import { NextResponse } from "next/server";
import { requireActor } from "@/lib/auth/session";
import { handleApiError } from "@/lib/utils/api-response";
import { createScoringSessionSchema } from "@/schemas/scoring";
import {
  createScoringSession,
  listScoringSessionsForActor,
} from "@/repositories/scoring-repository";

export async function GET(request) {
  try {
    const actor = await requireActor();
    const { searchParams } = new URL(request.url);
    const sessions = await listScoringSessionsForActor(actor, {
      athleteId: searchParams.get("athleteId") || "",
      activityType: searchParams.get("activityType") || "",
      discipline: searchParams.get("discipline") || "",
      dateFrom: searchParams.get("dateFrom") || "",
      dateTo: searchParams.get("dateTo") || "",
    });
    return NextResponse.json({ sessions });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request) {
  try {
    const actor = await requireActor();
    const body = await request.json();
    const parsed = createScoringSessionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Data sesi scoring tidak valid." },
        { status: 400 }
      );
    }
    const session = await createScoringSession(actor, parsed.data);
    return NextResponse.json({ session }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
