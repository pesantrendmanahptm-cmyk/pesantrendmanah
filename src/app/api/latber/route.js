import { NextResponse } from "next/server";
import { requireActor } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions/constants";
import { handleApiError } from "@/lib/utils/api-response";
import { latberEventSchema } from "@/schemas/training";
import { createLatberEvent, listLatberEvents } from "@/repositories/activities-repository";

export async function GET() {
  try {
    const actor = await requireActor(PERMISSIONS.LATBER_READ);
    return NextResponse.json({ events: await listLatberEvents(actor) });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request) {
  try {
    const actor = await requireActor(PERMISSIONS.LATBER_MANAGE);
    const body = await request.json();
    const parsed = latberEventSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Data Latber tidak valid." },
        { status: 400 }
      );
    }
    const event = await createLatberEvent(actor, parsed.data);
    return NextResponse.json({ event }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
