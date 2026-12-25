import { NextResponse } from "next/server";
import { requireActor } from "@/lib/auth/session";
import { ROLES } from "@/lib/permissions/constants";
import { handleApiError } from "@/lib/utils/api-response";
import { membershipPackageSchema } from "@/schemas/membership";
import {
  createMembershipPackage,
  listMembershipPackages,
} from "@/repositories/membership-repository";

export async function GET(request) {
  try {
    const actor = await requireActor();
    const { searchParams } = new URL(request.url);
    const includeInactive =
      actor.role === ROLES.SUPER_ADMIN && searchParams.get("all") === "1";
    const packages = await listMembershipPackages(actor, { includeInactive });
    return NextResponse.json({ packages });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request) {
  try {
    const actor = await requireActor();
    const body = await request.json();
    const parsed = membershipPackageSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Data paket pendaftaran tidak valid." },
        { status: 400 }
      );
    }
    const pkg = await createMembershipPackage(actor, parsed.data);
    return NextResponse.json({ package: pkg }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
