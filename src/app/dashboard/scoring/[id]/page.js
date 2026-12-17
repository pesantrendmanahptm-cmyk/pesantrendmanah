import { redirect } from "next/navigation";
import { getCurrentActor } from "@/lib/auth/session";
import { ROLES } from "@/lib/permissions/constants";
import {
  getScoringSessionById,
  listScoringRules,
  listScoringSessionsForActor,
} from "@/repositories/scoring-repository";
import { listAthletesForActor } from "@/repositories/users-repository";
import { WorkspaceShell } from "@/components/layout/workspace-shell";
import { ScoringWorkspaceClient } from "@/components/scoring/scoring-workspace";

export const dynamic = "force-dynamic";

export default async function ScoringSessionDetailPage({ params }) {
  const actor = await getCurrentActor();
  if (!actor.isAuthenticated || actor.role === ROLES.GUEST) {
    redirect("/login");
  }
  const { id } = await params;

  const session = await getScoringSessionById(actor, id);
  if (!session) redirect("/dashboard/scoring");
  if (session.forbidden) redirect("/unauthorized");

  const [sessions, rules, athletes] = await Promise.all([
    listScoringSessionsForActor(actor),
    listScoringRules(actor),
    listAthletesForActor(actor),
  ]);

  const modeLabel = session.scoringMode === "group" ? "Skoring Bersama" : "Scoring Individu";
  return (
    <WorkspaceShell actor={actor} pageTitle={`Skoring — ${modeLabel}`}>
      <ScoringWorkspaceClient
        actor={actor}
        initialSession={session}
        athletes={athletes}
        rules={rules}
        allSessions={sessions}
      />
    </WorkspaceShell>
  );
}
