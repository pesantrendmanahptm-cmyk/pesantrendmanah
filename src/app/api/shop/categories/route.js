import { NextResponse } from "next/server";
import { requireActor } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions/constants";
import { handleApiError } from "@/lib/utils/api-response";
import { productCategorySchema } from "@/schemas/shop";
import {
  createProductCategoryByAdmin,
  listShopCatalog,
} from "@/repositories/shop-repository";

export async function GET() {
  try {
    const actor = await requireActor(PERMISSIONS.SHOP_CATALOG_READ);
    const catalog = await listShopCatalog(actor);
    return NextResponse.json({ categories: catalog.categories });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request) {
  try {
    const actor = await requireActor(PERMISSIONS.SHOP_CATEGORIES_MANAGE);
    const body = await request.json();
    const parsed = productCategorySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Data kategori tidak valid." },
        { status: 400 }
      );
    }
    const category = await createProductCategoryByAdmin(actor, parsed.data);
    return NextResponse.json({ category }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
