import { NextResponse } from "next/server";
import { requireActor } from "@/lib/auth/session";
import { handleApiError } from "@/lib/utils/api-response";
import { membershipPackageUpdateSchema } from "@/schemas/membership";
import {
  deleteMembershipPackage,
  updateMembershipPackage,
} from "@/repositories/membership-repository";

export async function PATCH(request, context) {
  try {
    const actor = await requireActor();
    const { id } = await context.params;
    const body = await request.json();
    const parsed = membershipPackageUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Data pembaruan paket tidak valid." },
        { status: 400 }
      );
    }
    const pkg = await updateMembershipPackage(actor, id, parsed.data);
    return NextResponse.json({ package: pkg });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(_request, context) {
  try {
    const actor = await requireActor();
    const { id } = await context.params;
    const result = await deleteMembershipPackage(actor, id);
    return NextResponse.json(result);
  } catch (error) {
    return handleApiError(error);
  }
}
