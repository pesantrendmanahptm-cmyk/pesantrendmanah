import { redirect } from "next/navigation";
import { getCurrentActor } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions/constants";
import { hasPermission } from "@/lib/permissions/matrix";
import { getCartForUser, listShopCatalog } from "@/repositories/shop-repository";
import { ShopCatalogClient } from "@/components/shop/shop-catalog-client";

export const dynamic = "force-dynamic";

export default async function ShopPage({ searchParams }) {
  const actor = await getCurrentActor();
  if (!actor.isAuthenticated) redirect("/login?redirectTo=%2Fdashboard%2Fshop");
  if (!hasPermission(actor.role, PERMISSIONS.SHOP_CATALOG_READ)) redirect("/unauthorized");

  const [resolvedSearchParams, catalog, cart] = await Promise.all([
    searchParams,
    listShopCatalog(actor),
    getCartForUser(actor),
  ]);
  const openCartInitially = resolvedSearchParams?.cart === "1";

  return (
    <ShopCatalogClient
      key={`${openCartInitially ? "open" : "closed"}-${cart.totalQuantity}-${cart.subtotalIdr}`}
      actor={actor}
      initialCategories={catalog.categories}
      initialProducts={catalog.products}
      initialCart={cart}
      openCartInitially={openCartInitially}
    />
  );
}
