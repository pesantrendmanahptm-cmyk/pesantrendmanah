import { NextResponse } from "next/server";
import { requireActor } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions/constants";
import { handleApiError } from "@/lib/utils/api-response";
import { userAdminUpdateSchema } from "@/schemas/member";
import { updateUserByAdmin } from "@/repositories/users-repository";

export async function PATCH(request, context) {
  try {
    const actor = await requireActor(PERMISSIONS.USERS_MANAGE);
    const { id } = await context.params;
    const body = await request.json();
    const parsed = userAdminUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Data pembaruan pengguna tidak valid." },
        { status: 400 }
      );
    }
    const user = await updateUserByAdmin(actor, id, parsed.data);
    return NextResponse.json({ user });
  } catch (error) {
    return handleApiError(error);
  }
}
