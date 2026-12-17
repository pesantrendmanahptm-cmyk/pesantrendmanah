import { redirect } from "next/navigation";
import { getCurrentActor } from "@/lib/auth/session";
import { ROLES } from "@/lib/permissions/constants";
import { listAthletesForActor } from "@/repositories/users-repository";
import { WorkspaceShell } from "@/components/layout/workspace-shell";
import { ScoringSessionSetupForm } from "@/components/scoring/scoring-session-setup-form";

export const dynamic = "force-dynamic";

export default async function ScoringIndividuSetupPage() {
  const actor = await getCurrentActor();
  if (!actor.isAuthenticated || actor.role === ROLES.GUEST) {
    redirect("/login?redirectTo=%2Fdashboard%2Fscoring%2Findividu");
  }

  const canPickAthlete = actor.role === ROLES.SUPER_ADMIN || actor.role === ROLES.COACH;
  const athletes = canPickAthlete ? await listAthletesForActor(actor) : [];

  return (
    <WorkspaceShell actor={actor} pageTitle="Skoring — Scoring Individu">
      <ScoringSessionSetupForm mode="individual" actor={actor} athletes={athletes} />
    </WorkspaceShell>
  );
}
