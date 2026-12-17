import { redirect } from "next/navigation";
import { getCurrentActor } from "@/lib/auth/session";
import { ROLES } from "@/lib/permissions/constants";
import { WorkspaceShell } from "@/components/layout/workspace-shell";
import { ScoringSessionSetupForm } from "@/components/scoring/scoring-session-setup-form";

export const dynamic = "force-dynamic";

export default async function ScoringBersamaSetupPage() {
  const actor = await getCurrentActor();
  if (!actor.isAuthenticated || actor.role === ROLES.GUEST) {
    redirect("/login?redirectTo=%2Fdashboard%2Fscoring%2Fbersama");
  }

  return (
    <WorkspaceShell actor={actor} pageTitle="Skoring — Skoring Bersama">
      <ScoringSessionSetupForm mode="group" actor={actor} athletes={[]} />
    </WorkspaceShell>
  );
}
