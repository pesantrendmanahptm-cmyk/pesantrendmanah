import { redirect } from "next/navigation";
import { getCurrentActor } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions/constants";
import { hasPermission } from "@/lib/permissions/matrix";
import { listTrainingSessions } from "@/repositories/activities-repository";
import { listAthletesForActor, listCoachesForActor } from "@/repositories/users-repository";
import { WorkspaceShell } from "@/components/layout/workspace-shell";
import { TrainingManagerClient } from "@/components/management/training-manager";

export const dynamic = "force-dynamic";

export default async function TrainingPage() {
  const actor = await getCurrentActor();
  if (!actor.isAuthenticated) redirect("/login?redirectTo=%2Fdashboard%2Ftraining");
  if (!hasPermission(actor.role, PERMISSIONS.TRAINING_READ)) redirect("/unauthorized");

  const sessions = await listTrainingSessions(actor);
  const canManage = hasPermission(actor.role, PERMISSIONS.TRAINING_MANAGE);
  const coaches = canManage ? await listCoachesForActor(actor) : [];
  const athletes = canManage ? await listAthletesForActor(actor) : [];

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
