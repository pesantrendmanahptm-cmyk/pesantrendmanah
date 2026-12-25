import { redirect } from "next/navigation";
import { getCurrentActor } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions/constants";
import { hasActorPermission } from "@/lib/permissions/matrix";
import { getCartForUser } from "@/repositories/shop-repository";
import { WorkspaceShell } from "@/components/layout/workspace-shell";
import { CheckoutClient } from "@/components/shop/checkout-client";

export const dynamic = "force-dynamic";

export default async function CheckoutPage() {
  const actor = await getCurrentActor();
  if (!actor.isAuthenticated) redirect("/login?redirectTo=%2Fdashboard%2Fshop%2Fcheckout");
  if (!hasActorPermission(actor, PERMISSIONS.SHOP_CHECKOUT_CREATE)) redirect("/unauthorized");

  const cart = await getCartForUser(actor);
  return (
    <WorkspaceShell actor={actor} pageTitle="Checkout" cartCount={cart.totalQuantity}>
      <CheckoutClient actor={actor} cart={cart} />
    </WorkspaceShell>
  );
}
