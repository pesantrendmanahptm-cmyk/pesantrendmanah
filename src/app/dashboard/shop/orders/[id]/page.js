import { redirect } from "next/navigation";
import { getCurrentActor } from "@/lib/auth/session";
import { getOrderByIdForActor } from "@/repositories/shop-repository";
import { WorkspaceShell } from "@/components/layout/workspace-shell";
import { OrderDetailClient } from "@/components/shop/order-detail-client";

export const dynamic = "force-dynamic";

export default async function OrderDetailPage({ params }) {
  const actor = await getCurrentActor();
  if (!actor.isAuthenticated) redirect("/login");
  const { id } = await params;

  const order = await getOrderByIdForActor(actor, id);
  if (!order) redirect("/dashboard/shop/orders");
  if (order.forbidden) redirect("/unauthorized");

  return (
    <WorkspaceShell actor={actor} pageTitle={order.orderNumber}>
      <OrderDetailClient actor={actor} initialOrder={order} />
    </WorkspaceShell>
  );
}
