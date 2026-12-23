import { redirect } from "next/navigation";
import { getCurrentActor } from "@/lib/auth/session";
import { getOrderByIdForActor } from "@/repositories/shop-repository";
import { listClubContents } from "@/repositories/activities-repository";
import { WorkspaceShell } from "@/components/layout/workspace-shell";
import { OrderDetailClient } from "@/components/shop/order-detail-client";

export const dynamic = "force-dynamic";

export default async function OrderDetailPage({ params }) {
  const actor = await getCurrentActor();
  if (!actor.isAuthenticated) redirect("/login");
  const { id } = await params;

  const [order, contentData] = await Promise.all([
    getOrderByIdForActor(actor, id),
    listClubContents(actor).catch(() => ({ contents: [] })),
  ]);
  if (!order) redirect("/dashboard/shop/orders");
  if (order.forbidden) redirect("/unauthorized");

  const contactInfo = (contentData.contents || []).find(
    (c) => c.contentType === "contact" && c.status === "published"
  );

  return (
    <WorkspaceShell actor={actor} pageTitle={order.orderNumber}>
      <OrderDetailClient
        actor={actor}
        initialOrder={order}
        contactSummary={contactInfo?.body || ""}
      />
    </WorkspaceShell>
  );
}
