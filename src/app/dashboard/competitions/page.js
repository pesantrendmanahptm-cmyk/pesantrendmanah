import { redirect } from "next/navigation";
import { getCurrentActor } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions/constants";
import { hasActorPermission } from "@/lib/permissions/matrix";
import { listCompetitions } from "@/repositories/activities-repository";
import { WorkspaceShell } from "@/components/layout/workspace-shell";
import { CompetitionsManagerClient } from "@/components/management/competitions-manager";

export const dynamic = "force-dynamic";

export default async function CompetitionsPage() {
  const actor = await getCurrentActor();
  if (!actor.isAuthenticated) redirect("/login?redirectTo=%2Fdashboard%2Fcompetitions");
  if (!hasActorPermission(actor, PERMISSIONS.COMPETITIONS_READ)) redirect("/unauthorized");

  const competitions = await listCompetitions(actor);
  return (
    <WorkspaceShell actor={actor} pageTitle="Kompetisi">
      <CompetitionsManagerClient actor={actor} initialCompetitions={competitions} />
    </WorkspaceShell>
  );
}
