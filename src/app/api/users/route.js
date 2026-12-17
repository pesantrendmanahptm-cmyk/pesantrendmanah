import { NextResponse } from "next/server";
import { requireActor } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions/constants";
import { handleApiError } from "@/lib/utils/api-response";
import { userManagementSchema } from "@/schemas/member";
import {
  createUserByAdmin,
  listUsersForAdmin,
} from "@/repositories/users-repository";

export async function GET(request) {
  try {
    const actor = await requireActor(PERMISSIONS.USERS_MANAGE);
    const { searchParams } = new URL(request.url);
    const users = await listUsersForAdmin(actor, {
      search: searchParams.get("search") || "",
      role: searchParams.get("role") || "",
      status: searchParams.get("status") || "",
    });
    return NextResponse.json({ users });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request) {
  try {
    const actor = await requireActor(PERMISSIONS.USERS_MANAGE);
    const body = await request.json();
    const parsed = userManagementSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Data pengguna tidak valid." },
        { status: 400 }
      );
    }
    const user = await createUserByAdmin(actor, {
      ...parsed.data,
      password: body.password,
    });
    return NextResponse.json({ user }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
