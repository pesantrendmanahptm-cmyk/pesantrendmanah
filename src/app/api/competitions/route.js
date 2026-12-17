import { NextResponse } from "next/server";
import { requireActor } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions/constants";
import { handleApiError } from "@/lib/utils/api-response";
import { competitionSchema } from "@/schemas/training";
import { createCompetition, listCompetitions } from "@/repositories/activities-repository";

export async function GET() {
  try {
    const actor = await requireActor(PERMISSIONS.COMPETITIONS_READ);
    return NextResponse.json({ competitions: await listCompetitions(actor) });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request) {
  try {
    const actor = await requireActor(PERMISSIONS.COMPETITIONS_MANAGE);
    const body = await request.json();
    const parsed = competitionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Data kompetisi tidak valid." },
        { status: 400 }
      );
    }
    const competition = await createCompetition(actor, parsed.data);
    return NextResponse.json({ competition }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
