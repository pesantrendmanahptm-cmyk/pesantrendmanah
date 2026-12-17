import { redirect } from "next/navigation";
import { getCurrentActor } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions/constants";
import { hasPermission } from "@/lib/permissions/matrix";
import { listShopCatalog } from "@/repositories/shop-repository";
import { WorkspaceShell } from "@/components/layout/workspace-shell";
import { ShopManageClient } from "@/components/shop/shop-manage-client";

export const dynamic = "force-dynamic";

export default async function ShopManagePage() {
  const actor = await getCurrentActor();
  if (!actor.isAuthenticated) redirect("/login");
  if (!hasPermission(actor.role, PERMISSIONS.SHOP_PRODUCTS_MANAGE)) redirect("/unauthorized");

  const catalog = await listShopCatalog(actor, { includeInactive: true });
  return (
    <WorkspaceShell actor={actor} pageTitle="Kelola Produk & Stok">
      <ShopManageClient initialProducts={catalog.products} categories={catalog.categories} />
    </WorkspaceShell>
  );
}
