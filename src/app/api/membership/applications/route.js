import { NextResponse } from "next/server";
import { requireActor } from "@/lib/auth/session";
import { handleApiError } from "@/lib/utils/api-response";
import { membershipApplicationSchema } from "@/schemas/membership";
import {
  listMembershipApplications,
  submitMembershipApplication,
} from "@/repositories/membership-repository";

export async function GET() {
  try {
    const actor = await requireActor();
    const applications = await listMembershipApplications(actor);
    return NextResponse.json({ applications });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request) {
  try {
    const actor = await requireActor();
    const body = await request.json();
    const parsed = membershipApplicationSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Data pengajuan anggota tidak valid." },
        { status: 400 }
      );
    }
    const application = await submitMembershipApplication(actor, parsed.data);
    return NextResponse.json({ application }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
