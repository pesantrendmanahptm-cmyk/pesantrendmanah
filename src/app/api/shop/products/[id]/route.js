import { NextResponse } from "next/server";
import { requireActor } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions/constants";
import { handleApiError } from "@/lib/utils/api-response";
import { getProductDetail, updateProductByAdmin } from "@/repositories/shop-repository";

export async function GET(_request, context) {
  try {
    const actor = await requireActor(PERMISSIONS.SHOP_CATALOG_READ);
    const { id } = await context.params;
    const product = await getProductDetail(actor, id);
    if (!product) {
      return NextResponse.json({ error: "Produk tidak ditemukan." }, { status: 404 });
    }
    return NextResponse.json({ product });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request, context) {
  try {
    const actor = await requireActor(PERMISSIONS.SHOP_PRODUCTS_MANAGE);
    const { id } = await context.params;
    const body = await request.json();
    const product = await updateProductByAdmin(actor, id, body);
    return NextResponse.json({ product });
  } catch (error) {
    return handleApiError(error);
  }
}
