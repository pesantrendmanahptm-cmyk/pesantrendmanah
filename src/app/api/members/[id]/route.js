import { NextResponse } from "next/server";
import { requireActor } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions/constants";
import { handleApiError } from "@/lib/utils/api-response";
import {
  deleteAthleteByAdmin,
  getAthleteDetailForActor,
  updateAthleteForActor,
} from "@/repositories/users-repository";

export async function GET(_request, context) {
  try {
    const actor = await requireActor();
    const { id } = await context.params;
    const detail = await getAthleteDetailForActor(actor, id);
    if (!detail) {
      return NextResponse.json({ error: "Atlet tidak ditemukan." }, { status: 404 });
    }
    if (detail.forbidden) {
      return NextResponse.json(
        { error: "Anda tidak berwenang melihat profil atlet ini." },
        { status: 403 }
      );
    }
    return NextResponse.json(detail);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request, context) {
  try {
    const actor = await requireActor();
    const { id } = await context.params;
    const body = await request.json();
    const member = await updateAthleteForActor(actor, id, body);
    return NextResponse.json({ member });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(_request, context) {
  try {
    const actor = await requireActor(PERMISSIONS.MEMBERS_DELETE);
    const { id } = await context.params;
    const removed = await deleteAthleteByAdmin(actor, id);
    return NextResponse.json({ removed });
  } catch (error) {
    return handleApiError(error);
  }
}
