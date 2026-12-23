import { NextResponse } from "next/server";
import { requireActor } from "@/lib/auth/session";
import { handleApiError } from "@/lib/utils/api-response";
import { clubContentSchema } from "@/schemas/training";
import { listClubContents, upsertClubContent } from "@/repositories/activities-repository";

export async function GET() {
  try {
    const actor = await requireActor();
    return NextResponse.json(await listClubContents(actor));
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request) {
  try {
    const actor = await requireActor();
    const body = await request.json();
    const parsed = clubContentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Data konten tidak valid." },
        { status: 400 }
      );
    }
    const content = await upsertClubContent(actor, parsed.data);
    return NextResponse.json({ content }, { status: parsed.data.id ? 200 : 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
