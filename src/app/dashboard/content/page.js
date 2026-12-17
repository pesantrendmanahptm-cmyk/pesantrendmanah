import { redirect } from "next/navigation";
import { getCurrentActor } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions/constants";
import { hasAnyPermission } from "@/lib/permissions/matrix";
import { listClubContents } from "@/repositories/activities-repository";
import { WorkspaceShell } from "@/components/layout/workspace-shell";
import { ContentManagerClient } from "@/components/management/content-manager";

export const dynamic = "force-dynamic";

export default async function ContentManagementPage() {
  const actor = await getCurrentActor();
  if (!actor.isAuthenticated) redirect("/login");
  if (
    !hasAnyPermission(actor.role, [
      PERMISSIONS.CONTENT_MANAGE_CLUB_CORE,
      PERMISSIONS.CONTENT_MANAGE_EDITORIAL,
    ])
  ) {
    redirect("/unauthorized");
  }

  const { contents } = await listClubContents(actor);
  return (
    <WorkspaceShell actor={actor} pageTitle="Konten Klub">
      <ContentManagerClient actor={actor} initialContents={contents} />
    </WorkspaceShell>
  );
}
