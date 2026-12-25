import { redirect } from "next/navigation";
import { getCurrentActor } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions/constants";
import { hasActorPermission } from "@/lib/permissions/matrix";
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

  const canViewLeaderboard = hasActorPermission(actor, PERMISSIONS.LEADERBOARD_READ);
  const [sessions, leaderboard] = await Promise.all([
    listScoringSessionsForActor(actor),
    canViewLeaderboard ? getLeaderboardData(actor) : Promise.resolve([]),
  ]);

  return (
    <WorkspaceShell
      actor={actor}
      pageTitle={canViewLeaderboard ? "Riwayat & Peringkat" : "Riwayat Uji Coba"}
    >
      <ScoringHistoryClient
        initialSessions={sessions}
        leaderboard={leaderboard}
        canViewLeaderboard={canViewLeaderboard}
      />
    </WorkspaceShell>
  );
}
