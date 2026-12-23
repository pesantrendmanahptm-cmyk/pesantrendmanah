import { NextResponse } from "next/server";
import { requireActor } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions/constants";
import { handleApiError } from "@/lib/utils/api-response";
import { scoringRuleSchema, scoringRuleUpdateSchema } from "@/schemas/scoring";
import {
  createScoringRule,
  listScoringRules,
  updateScoringRule,
} from "@/repositories/scoring-repository";

export async function GET() {
  try {
    const actor = await requireActor(PERMISSIONS.SCORING_RULES_READ);
    return NextResponse.json({ rules: await listScoringRules(actor) });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request) {
  try {
    const actor = await requireActor(PERMISSIONS.SCORING_RULES_MANAGE);
    const body = await request.json();
    const parsed = scoringRuleSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Konfigurasi aturan scoring tidak valid." },
        { status: 400 }
      );
    }
    const rule = await createScoringRule(actor, parsed.data);
    return NextResponse.json({ rule }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request) {
  try {
    const actor = await requireActor(PERMISSIONS.SCORING_RULES_MANAGE);
    const body = await request.json();
    const parsed = scoringRuleUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Pembaruan aturan scoring tidak valid." },
        { status: 400 }
      );
    }
    const rule = await updateScoringRule(actor, parsed.data.id, parsed.data);
    return NextResponse.json({ rule });
  } catch (error) {
    return handleApiError(error);
  }
}
