import { NextResponse } from "next/server";
import { requireActor } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions/constants";
import { handleApiError } from "@/lib/utils/api-response";
import { athleteProfileSchema } from "@/schemas/member";
import {
  createAthleteForActor,
  listAthletesForActor,
} from "@/repositories/users-repository";

export async function GET(request) {
  try {
    const actor = await requireActor();
    const { searchParams } = new URL(request.url);
    const members = await listAthletesForActor(actor, {
      search: searchParams.get("search") || "",
      discipline: searchParams.get("discipline") || "",
      status: searchParams.get("status") || "",
    });
    return NextResponse.json({ members });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request) {
  try {
    const actor = await requireActor(PERMISSIONS.MEMBERS_CREATE);
    const body = await request.json();
    const parsed = athleteProfileSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Data atlet tidak valid." },
        { status: 400 }
      );
    }
    const member = await createAthleteForActor(actor, parsed.data);
    return NextResponse.json({ member }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
