import { redirect } from "next/navigation";
import { getCurrentActor } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions/constants";
import { hasPermission } from "@/lib/permissions/matrix";
import { listScoringRules } from "@/repositories/scoring-repository";
import { WorkspaceShell } from "@/components/layout/workspace-shell";
import { ScoringRulesManagerClient } from "@/components/scoring/scoring-rules-manager";

export const dynamic = "force-dynamic";

export default async function ScoringRulesPage() {
  const actor = await getCurrentActor();
  if (!actor.isAuthenticated) redirect("/login");
  if (!hasPermission(actor.role, PERMISSIONS.SCORING_RULES_MANAGE)) redirect("/unauthorized");

  const rules = await listScoringRules(actor);
  return (
    <WorkspaceShell actor={actor} pageTitle="Aturan Scoring">
      <ScoringRulesManagerClient initialRules={rules} />
    </WorkspaceShell>
  );
}
