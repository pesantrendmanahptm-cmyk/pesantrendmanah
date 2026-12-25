import { redirect } from "next/navigation";
import { getCurrentActor } from "@/lib/auth/session";
import { PERMISSIONS, ROLES } from "@/lib/permissions/constants";
import { hasActorPermission } from "@/lib/permissions/matrix";
import {
  getClubContactMeta,
  listMembershipApplications,
  listMembershipPackages,
} from "@/repositories/membership-repository";
import { listCoachesForActor } from "@/repositories/users-repository";
import { WorkspaceShell } from "@/components/layout/workspace-shell";
import { MembershipPortalClient } from "@/components/membership/membership-portal-client";
import { MembershipAdminClient } from "@/components/membership/membership-admin-client";

export const dynamic = "force-dynamic";

export default async function MembershipPage() {
  const actor = await getCurrentActor();
  if (!actor.isAuthenticated) redirect("/login?redirectTo=%2Fdashboard%2Fmembership");

  const isAdminManager =
    actor.role === ROLES.SUPER_ADMIN &&
    hasActorPermission(actor, PERMISSIONS.MEMBERSHIP_APPLICATIONS_VERIFY);

  const canApply = hasActorPermission(actor, PERMISSIONS.MEMBERSHIP_APPLY);

  if (!isAdminManager && !canApply) {
    redirect("/unauthorized");
  }

  if (isAdminManager) {
    const [packages, applications, coaches] = await Promise.all([
      listMembershipPackages(actor, { includeInactive: true }),
      listMembershipApplications(actor),
      listCoachesForActor(actor),
    ]);

    return (
      <WorkspaceShell actor={actor} pageTitle="Verifikasi & Paket Klub">
        <MembershipAdminClient
          initialPackages={packages}
          initialApplications={applications}
          coaches={coaches}
        />
      </WorkspaceShell>
    );
  }

  const [packages, applications, contactSocial] = await Promise.all([
    listMembershipPackages(actor),
    listMembershipApplications(actor),
    getClubContactMeta(),
  ]);

  return (
    <WorkspaceShell actor={actor} pageTitle="Gabung Anggota">
      <MembershipPortalClient
        actor={actor}
        packages={packages}
        initialApplications={applications}
        contactSocial={contactSocial}
      />
    </WorkspaceShell>
  );
}
