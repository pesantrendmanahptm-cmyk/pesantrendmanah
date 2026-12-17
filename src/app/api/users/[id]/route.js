import { NextResponse } from "next/server";
import { requireActor } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions/constants";
import { handleApiError } from "@/lib/utils/api-response";
import { updateUserByAdmin } from "@/repositories/users-repository";

export async function PATCH(request, context) {
  try {
    const actor = await requireActor(PERMISSIONS.USERS_MANAGE);
    const { id } = await context.params;
    const body = await request.json();
    const user = await updateUserByAdmin(actor, id, body);
    return NextResponse.json({ user });
  } catch (error) {
    return handleApiError(error);
  }
}
