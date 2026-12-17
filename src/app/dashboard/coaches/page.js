import { redirect } from "next/navigation";
import { getCurrentActor } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions/constants";
import { hasAnyPermission } from "@/lib/permissions/matrix";
import { listCoachesForActor } from "@/repositories/users-repository";
import { WorkspaceShell } from "@/components/layout/workspace-shell";
import { CoachesManagerClient } from "@/components/management/coaches-manager";

export const dynamic = "force-dynamic";

export default async function CoachesPage() {
  const actor = await getCurrentActor();
  if (!actor.isAuthenticated) redirect("/login?redirectTo=%2Fdashboard%2Fcoaches");
  if (!hasAnyPermission(actor.role, [PERMISSIONS.COACHES_MANAGE, PERMISSIONS.COACHES_READ_OWN])) {
    redirect("/unauthorized");
  }

  const coaches = await listCoachesForActor(actor);
  return (
    <WorkspaceShell actor={actor} pageTitle="Manajemen Pelatih">
      <CoachesManagerClient actor={actor} initialCoaches={coaches} />
    </WorkspaceShell>
  );
}
