import { redirect } from "next/navigation";
import { getCurrentActor } from "@/lib/auth/session";
import { PERMISSIONS, ROLES } from "@/lib/permissions/constants";
import { hasPermission } from "@/lib/permissions/matrix";
import { listScoringSessionsForActor } from "@/repositories/scoring-repository";
import { WorkspaceShell } from "@/components/layout/workspace-shell";
import { ScoringHubClient } from "@/components/scoring/scoring-hub-client";

export const dynamic = "force-dynamic";

export default async function ScoringHubPage() {
  const actor = await getCurrentActor();
  if (!actor.isAuthenticated || actor.role === ROLES.GUEST) {
    redirect("/login?redirectTo=%2Fdashboard%2Fscoring");
  }

  const sessions = await listScoringSessionsForActor(actor);
  const canManageRules = hasPermission(actor.role, PERMISSIONS.SCORING_RULES_MANAGE);

  return (
    <WorkspaceShell actor={actor} pageTitle="Skoring">
      <ScoringHubClient sessions={sessions} canManageRules={canManageRules} />
    </WorkspaceShell>
  );
}
