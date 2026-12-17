import { NextResponse } from "next/server";
import { requireActor } from "@/lib/auth/session";
import { handleApiError } from "@/lib/utils/api-response";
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
    if (!body.title || !body.body) {
      return NextResponse.json(
        { error: "Judul dan isi konten wajib diisi." },
        { status: 400 }
      );
    }
    const content = await upsertClubContent(actor, body);
    return NextResponse.json({ content }, { status: body.id ? 200 : 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
