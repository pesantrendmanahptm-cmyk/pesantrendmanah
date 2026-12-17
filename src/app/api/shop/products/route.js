import { NextResponse } from "next/server";
import { requireActor } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions/constants";
import { handleApiError } from "@/lib/utils/api-response";
import { productSchema } from "@/schemas/shop";
import { createProductByAdmin, listShopCatalog } from "@/repositories/shop-repository";

export async function GET(request) {
  try {
    const actor = await requireActor(PERMISSIONS.SHOP_CATALOG_READ);
    const { searchParams } = new URL(request.url);
    const catalog = await listShopCatalog(actor, {
      category: searchParams.get("category") || "",
      search: searchParams.get("search") || "",
      includeInactive: searchParams.get("includeInactive") === "true",
    });
    return NextResponse.json(catalog);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request) {
  try {
    const actor = await requireActor(PERMISSIONS.SHOP_PRODUCTS_MANAGE);
    const body = await request.json();
    const parsed = productSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Data produk tidak valid." },
        { status: 400 }
      );
    }
    const product = await createProductByAdmin(actor, {
      ...parsed.data,
      subtitle: body.subtitle,
      imageUrl: body.imageUrl,
    });
    return NextResponse.json({ product }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
