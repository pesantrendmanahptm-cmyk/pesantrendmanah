import { redirect } from "next/navigation";
import { getCurrentActor } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions/constants";
import { hasPermission } from "@/lib/permissions/matrix";

export default async function ReportsSalesRedirectPage() {
  const actor = await getCurrentActor();
  if (!actor.isAuthenticated) redirect("/login");
  if (!hasPermission(actor.role, PERMISSIONS.REPORTS_SALES_READ)) redirect("/unauthorized");
  redirect("/dashboard/reports");
}
