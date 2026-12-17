import { NextResponse } from "next/server";
import { requireActor } from "@/lib/auth/session";
import { handleApiError } from "@/lib/utils/api-response";
import {
  getOrderByIdForActor,
  submitManualPaymentConfirmation,
  updateOrderStatusByAdmin,
  verifyOrderPaymentByAdmin,
} from "@/repositories/shop-repository";

export async function GET(_request, context) {
  try {
    const actor = await requireActor();
    const { id } = await context.params;
    const order = await getOrderByIdForActor(actor, id);
    if (!order) {
      return NextResponse.json({ error: "Pesanan tidak ditemukan." }, { status: 404 });
    }
    if (order.forbidden) {
      return NextResponse.json(
        { error: "Anda tidak berwenang melihat pesanan ini." },
        { status: 403 }
      );
    }
    return NextResponse.json({ order });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request, context) {
  try {
    const actor = await requireActor();
    const { id } = await context.params;
    const body = await request.json();

    if (body.action === "submit_payment_proof") {
      const order = await submitManualPaymentConfirmation(actor, id, {
        transferReference: body.transferReference,
        notes: body.notes,
      });
      return NextResponse.json({ order });
    }

    if (body.action === "verify_payment") {
      const order = await verifyOrderPaymentByAdmin(actor, id, {
        decision: body.decision,
        notes: body.notes,
      });
      return NextResponse.json({ order });
    }

    if (body.action === "update_status") {
      const order = await updateOrderStatusByAdmin(actor, id, body.orderStatus);
      return NextResponse.json({ order });
    }

    return NextResponse.json({ error: "Aksi pesanan tidak dikenali." }, { status: 400 });
  } catch (error) {
    return handleApiError(error);
  }
}
