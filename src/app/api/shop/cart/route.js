import { NextResponse } from "next/server";
import { requireActor } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions/constants";
import { handleApiError } from "@/lib/utils/api-response";
import { cartMutationSchema } from "@/schemas/shop";
import { addOrUpdateCartItem, getCartForUser } from "@/repositories/shop-repository";

export async function GET() {
  try {
    const actor = await requireActor(PERMISSIONS.SHOP_CART_MANAGE);
    return NextResponse.json({ cart: await getCartForUser(actor) });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request) {
  try {
    const actor = await requireActor(PERMISSIONS.SHOP_CART_MANAGE);
    const body = await request.json();
    const parsed = cartMutationSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Data keranjang tidak valid." },
        { status: 400 }
      );
    }
    const cart = await addOrUpdateCartItem(actor, {
      productId: parsed.data.productId,
      variantId: parsed.data.variantId || null,
      quantity: parsed.data.quantity,
      mode: parsed.data.mode,
    });
    return NextResponse.json({ cart });
  } catch (error) {
    return handleApiError(error);
  }
}
