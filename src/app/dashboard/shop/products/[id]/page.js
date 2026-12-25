import { redirect } from "next/navigation";
import { getCurrentActor } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions/constants";
import { hasActorPermission } from "@/lib/permissions/matrix";
import { getProductDetail } from "@/repositories/shop-repository";
import { WorkspaceShell } from "@/components/layout/workspace-shell";
import { ProductDetailClient } from "@/components/shop/product-detail-client";

export const dynamic = "force-dynamic";

export default async function ProductDetailPage({ params }) {
  const actor = await getCurrentActor();
  if (!actor.isAuthenticated) redirect("/login");
  if (!hasActorPermission(actor, PERMISSIONS.SHOP_CATALOG_READ)) redirect("/unauthorized");

  const { id } = await params;
  const product = await getProductDetail(actor, id);
  if (!product) redirect("/dashboard/shop");

  return (
    <WorkspaceShell actor={actor} pageTitle={product.name}>
      <ProductDetailClient product={product} />
    </WorkspaceShell>
  );
}
