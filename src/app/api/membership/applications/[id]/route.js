import { NextResponse } from "next/server";
import { requireActor } from "@/lib/auth/session";
import { handleApiError } from "@/lib/utils/api-response";
import { membershipReviewSchema } from "@/schemas/membership";
import { reviewMembershipApplication } from "@/repositories/membership-repository";

export async function PATCH(request, context) {
  try {
    const actor = await requireActor();
    const { id } = await context.params;
    const body = await request.json();
    const parsed = membershipReviewSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Keputusan verifikasi tidak valid." },
        { status: 400 }
      );
    }
    const application = await reviewMembershipApplication(actor, id, parsed.data);
    return NextResponse.json({ application });
  } catch (error) {
    return handleApiError(error);
  }
}
