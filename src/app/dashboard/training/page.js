import { redirect } from "next/navigation";
import { getCurrentActor } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions/constants";
import { hasActorPermission } from "@/lib/permissions/matrix";
import { listTrainingSessions } from "@/repositories/activities-repository";
import { listAthletesForActor, listCoachesForActor } from "@/repositories/users-repository";
import { WorkspaceShell } from "@/components/layout/workspace-shell";
import { TrainingManagerClient } from "@/components/management/training-manager";

export const dynamic = "force-dynamic";

export default async function TrainingPage() {
  const actor = await getCurrentActor();
  if (!actor.isAuthenticated) redirect("/login?redirectTo=%2Fdashboard%2Ftraining");
  if (!hasActorPermission(actor, PERMISSIONS.TRAINING_READ)) redirect("/unauthorized");

  const canManage = hasActorPermission(actor, PERMISSIONS.TRAINING_MANAGE);
  const [sessions, coaches, athletes] = await Promise.all([
    listTrainingSessions(actor),
    canManage ? listCoachesForActor(actor) : Promise.resolve([]),
    canManage ? listAthletesForActor(actor) : Promise.resolve([]),
  ]);

  return (
    <WorkspaceShell actor={actor} pageTitle="Jadwal Latihan">
      <TrainingManagerClient
        actor={actor}
        initialSessions={sessions}
        coaches={coaches}
        athletes={athletes}
      />
    </WorkspaceShell>
  );
}
