import { NextResponse } from "next/server";
import { requireActor } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions/constants";
import { handleApiError } from "@/lib/utils/api-response";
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
    if (!body.productId) {
      return NextResponse.json({ error: "ID produk wajib diisi." }, { status: 400 });
    }
    const cart = await addOrUpdateCartItem(actor, {
      productId: body.productId,
      quantity: Number(body.quantity ?? 1),
      mode: body.mode || "increment",
    });
    return NextResponse.json({ cart });
  } catch (error) {
    return handleApiError(error);
  }
}
