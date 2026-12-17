import { redirect } from "next/navigation";
import { getCurrentActor } from "@/lib/auth/session";
import {
  getLeaderboardData,
  listScoringSessionsForActor,
} from "@/repositories/scoring-repository";
import { WorkspaceShell } from "@/components/layout/workspace-shell";
import { ScoringHistoryClient } from "@/components/scoring/scoring-history-client";

export const dynamic = "force-dynamic";

export default async function ScoringHistoryPage() {
  const actor = await getCurrentActor();
  if (!actor.isAuthenticated) redirect("/login?redirectTo=%2Fdashboard%2Fscoring%2Fhistory");

  const [sessions, leaderboard] = await Promise.all([
    listScoringSessionsForActor(actor),
    getLeaderboardData(actor),
  ]);

  return (
    <WorkspaceShell actor={actor} pageTitle="Riwayat & Peringkat">
      <ScoringHistoryClient initialSessions={sessions} leaderboard={leaderboard} />
    </WorkspaceShell>
  );
}
