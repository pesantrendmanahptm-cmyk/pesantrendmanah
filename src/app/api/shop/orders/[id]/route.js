import { NextResponse } from "next/server";
import { requireActor } from "@/lib/auth/session";
import { handleApiError } from "@/lib/utils/api-response";
import {
  orderStatusUpdateSchema,
  paymentProofSchema,
  paymentVerificationSchema,
} from "@/schemas/shop";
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
      const parsed = paymentProofSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { error: parsed.error.issues[0]?.message || "Konfirmasi pembayaran tidak valid." },
          { status: 400 }
        );
      }
      const order = await submitManualPaymentConfirmation(actor, id, {
        transferReference: parsed.data.transferReference,
        notes: parsed.data.notes || "",
      });
      return NextResponse.json({ order });
    }

    if (body.action === "verify_payment") {
      const parsed = paymentVerificationSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { error: parsed.error.issues[0]?.message || "Keputusan verifikasi tidak valid." },
          { status: 400 }
        );
      }
      const order = await verifyOrderPaymentByAdmin(actor, id, {
        decision: parsed.data.decision,
        notes: parsed.data.notes || "",
      });
      return NextResponse.json({ order });
    }

    if (body.action === "update_status") {
      const parsed = orderStatusUpdateSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { error: parsed.error.issues[0]?.message || "Status pesanan tidak valid." },
          { status: 400 }
        );
      }
      const order = await updateOrderStatusByAdmin(actor, id, parsed.data.orderStatus);
      return NextResponse.json({ order });
    }

    return NextResponse.json({ error: "Aksi pesanan tidak dikenali." }, { status: 400 });
  } catch (error) {
    return handleApiError(error);
  }
}
