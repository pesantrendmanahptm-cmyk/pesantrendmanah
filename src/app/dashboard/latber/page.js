import { redirect } from "next/navigation";
import { getCurrentActor } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions/constants";
import { hasActorPermission } from "@/lib/permissions/matrix";
import { listLatberEvents } from "@/repositories/activities-repository";
import { WorkspaceShell } from "@/components/layout/workspace-shell";
import { LatberManagerClient } from "@/components/management/latber-manager";

export const dynamic = "force-dynamic";

export default async function LatberPage() {
  const actor = await getCurrentActor();
  if (!actor.isAuthenticated) redirect("/login?redirectTo=%2Fdashboard%2Flatber");
  if (!hasActorPermission(actor, PERMISSIONS.LATBER_READ)) redirect("/unauthorized");

  const events = await listLatberEvents(actor);
  return (
    <WorkspaceShell actor={actor} pageTitle="Latber Klub">
      <LatberManagerClient actor={actor} initialEvents={events} />
    </WorkspaceShell>
  );
}
