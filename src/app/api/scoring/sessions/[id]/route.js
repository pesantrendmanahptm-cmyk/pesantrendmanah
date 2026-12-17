import { NextResponse } from "next/server";
import { requireActor } from "@/lib/auth/session";
import { handleApiError } from "@/lib/utils/api-response";
import { arrowInputSchema, saveEndSchema } from "@/schemas/scoring";
import {
  getScoringSessionById,
  mutateScoringSessionArrows,
} from "@/repositories/scoring-repository";

export async function GET(_request, context) {
  try {
    const actor = await requireActor();
    const { id } = await context.params;
    const session = await getScoringSessionById(actor, id);
    if (!session) {
      return NextResponse.json({ error: "Sesi scoring tidak ditemukan." }, { status: 404 });
    }
    if (session.forbidden) {
      return NextResponse.json(
        { error: "Anda tidak berwenang mengakses sesi scoring ini." },
        { status: 403 }
      );
    }
    return NextResponse.json({ session });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request, context) {
  try {
    const actor = await requireActor();
    const { id } = await context.params;
    const body = await request.json();

    if (body.action === "save_end") {
      const parsed = saveEndSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { error: parsed.error.issues[0]?.message || "Data rambahan tidak valid." },
          { status: 400 }
        );
      }
      const session = await mutateScoringSessionArrows(actor, id, {
        type: "save_end",
        endNumber: parsed.data.endNumber,
        participantId: parsed.data.participantId,
        arrows: parsed.data.arrows,
        participantsEnds: parsed.data.participantsEnds,
      });
      return NextResponse.json({ session });
    }

    if (body.action === "add") {
      const parsed = arrowInputSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { error: parsed.error.issues[0]?.message || "Input panah tidak valid." },
          { status: 400 }
        );
      }
      const session = await mutateScoringSessionArrows(actor, id, {
        type: "add",
        endNumber: parsed.data.endNumber,
        participantId: parsed.data.participantId,
        arrowInput: {
          inputMethod: parsed.data.inputMethod,
          label: parsed.data.label,
          coordX: parsed.data.coordX,
          coordY: parsed.data.coordY,
        },
      });
      return NextResponse.json({ session });
    }

    if (body.action === "edit") {
      const parsed = arrowInputSchema.safeParse(body);
      if (!parsed.success || !body.arrowNumber) {
        return NextResponse.json(
          { error: "Data perubahan nilai panah tidak valid." },
          { status: 400 }
        );
      }
      const session = await mutateScoringSessionArrows(actor, id, {
        type: "edit",
        endNumber: parsed.data.endNumber,
        participantId: parsed.data.participantId,
        arrowNumber: Number(body.arrowNumber),
        arrowInput: {
          inputMethod: parsed.data.inputMethod,
          label: parsed.data.label,
          coordX: parsed.data.coordX,
          coordY: parsed.data.coordY,
        },
      });
      return NextResponse.json({ session });
    }

    if (body.action === "undo" || body.action === "complete" || body.action === "evaluate") {
      const session = await mutateScoringSessionArrows(actor, id, {
        type: body.action,
        participantId: body.participantId,
        coachEvaluation: body.coachEvaluation,
        verify: Boolean(body.verify),
      });
      return NextResponse.json({ session });
    }

    return NextResponse.json({ error: "Aksi tidak dikenali." }, { status: 400 });
  } catch (error) {
    return handleApiError(error);
  }
}
