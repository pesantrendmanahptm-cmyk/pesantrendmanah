import { redirect } from "next/navigation";
import { getCurrentActor } from "@/lib/auth/session";
import { getDashboardPathForRole } from "@/lib/permissions/guard";

export const dynamic = "force-dynamic";

export default async function DashboardRootPage() {
  const actor = await getCurrentActor();
  if (!actor.isAuthenticated) {
    redirect("/login?redirectTo=%2Fdashboard");
  }
  redirect(getDashboardPathForRole(actor.role, true));
}
