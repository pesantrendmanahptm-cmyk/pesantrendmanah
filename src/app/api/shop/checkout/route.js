import { NextResponse } from "next/server";
import { requireActor } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions/constants";
import { handleApiError } from "@/lib/utils/api-response";
import { checkoutSchema } from "@/schemas/shop";
import { checkoutUserCart } from "@/repositories/shop-repository";

export async function POST(request) {
  try {
    const actor = await requireActor(PERMISSIONS.SHOP_CHECKOUT_CREATE);
    const body = await request.json();
    const parsed = checkoutSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Data checkout tidak valid." },
        { status: 400 }
      );
    }
    const order = await checkoutUserCart(actor, parsed.data);
    return NextResponse.json({ order }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
