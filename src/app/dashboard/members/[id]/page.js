import { redirect } from "next/navigation";
import { getCurrentActor } from "@/lib/auth/session";
import { getAthleteDetailForActor, listCoachesForActor } from "@/repositories/users-repository";
import { WorkspaceShell } from "@/components/layout/workspace-shell";
import { AthleteProfileClient } from "@/components/management/athlete-profile-client";
import { ROLES } from "@/lib/permissions/constants";

export const dynamic = "force-dynamic";

export default async function AthleteDetailPage({ params }) {
  const actor = await getCurrentActor();
  if (!actor.isAuthenticated) redirect("/login");
  const { id } = await params;

  const detail = await getAthleteDetailForActor(actor, id);
  if (!detail) redirect("/dashboard/members");
  if (detail.forbidden) redirect("/unauthorized");

  const coaches =
    actor.role === ROLES.SUPER_ADMIN || actor.role === ROLES.COACH
      ? await listCoachesForActor(actor)
      : [];

  return (
    <WorkspaceShell actor={actor} pageTitle={detail.athlete.fullName}>
      <AthleteProfileClient actor={actor} detail={detail} coaches={coaches} />
    </WorkspaceShell>
  );
}
