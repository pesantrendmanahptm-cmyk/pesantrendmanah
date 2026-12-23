import { NextResponse } from "next/server";
import { requireActor } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions/constants";
import { handleApiError } from "@/lib/utils/api-response";
import { deleteProductCategoryByAdmin } from "@/repositories/shop-repository";

export async function DELETE(_request, context) {
  try {
    const actor = await requireActor(PERMISSIONS.SHOP_CATEGORIES_MANAGE);
    const { id } = await context.params;
    const deleted = await deleteProductCategoryByAdmin(actor, id);
    return NextResponse.json({ deleted });
  } catch (error) {
    return handleApiError(error);
  }
}
