import { redirect } from "next/navigation";
import { getCurrentActor } from "@/lib/auth/session";
import { listAthletesForActor, listCoachesForActor } from "@/repositories/users-repository";
import { WorkspaceShell } from "@/components/layout/workspace-shell";
import { MembersManagerClient } from "@/components/management/members-manager";
import { ROLES } from "@/lib/permissions/constants";

export const dynamic = "force-dynamic";

export default async function MembersPage({ searchParams }) {
  const actor = await getCurrentActor();
  if (!actor.isAuthenticated) redirect("/login?redirectTo=%2Fdashboard%2Fmembers");

  const canViewCoaches = actor.role === ROLES.SUPER_ADMIN || actor.role === ROLES.COACH;
  const [resolvedSearchParams, members, coaches] = await Promise.all([
    searchParams,
    listAthletesForActor(actor),
    canViewCoaches ? listCoachesForActor(actor) : Promise.resolve([]),
  ]);

  return (
    <WorkspaceShell actor={actor} pageTitle="Anggota & Atlet">
      <MembersManagerClient
        actor={actor}
        initialMembers={members}
        coaches={coaches}
        initialSearch={resolvedSearchParams?.search || ""}
      />
    </WorkspaceShell>
  );
}
