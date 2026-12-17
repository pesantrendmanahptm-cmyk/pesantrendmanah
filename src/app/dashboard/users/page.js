import { redirect } from "next/navigation";
import { getCurrentActor } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions/constants";
import { hasPermission } from "@/lib/permissions/matrix";
import { listUsersForAdmin } from "@/repositories/users-repository";
import { WorkspaceShell } from "@/components/layout/workspace-shell";
import { UsersManagerClient } from "@/components/management/users-manager";

export const dynamic = "force-dynamic";

export default async function UsersPage() {
  const actor = await getCurrentActor();
  if (!actor.isAuthenticated) redirect("/login?redirectTo=%2Fdashboard%2Fusers");
  if (!hasPermission(actor.role, PERMISSIONS.USERS_MANAGE)) redirect("/unauthorized");

  const users = await listUsersForAdmin(actor);
  return (
    <WorkspaceShell actor={actor} pageTitle="Manajemen Pengguna">
      <UsersManagerClient initialUsers={users} />
    </WorkspaceShell>
  );
}
