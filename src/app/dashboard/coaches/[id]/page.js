import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentActor } from "@/lib/auth/session";
import { listCoachesForActor } from "@/repositories/users-repository";
import { WorkspaceShell } from "@/components/layout/workspace-shell";
import { Badge } from "@/components/ui/badge";
import { formatDateID } from "@/lib/utils/formatters";

export const dynamic = "force-dynamic";

export default async function CoachDetailPage({ params }) {
  const actor = await getCurrentActor();
  if (!actor.isAuthenticated) redirect("/login");
  const { id } = await params;

  const coaches = await listCoachesForActor(actor);
  const coach = coaches.find((c) => c.id === id);
  if (!coach) redirect("/dashboard/coaches");

  return (
    <WorkspaceShell actor={actor} pageTitle={coach.fullName}>
      <div className="flex flex-col gap-4">
        <div className="rounded-[16px] border border-[#e7e6e0] bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <Badge variant="yellow">{coach.coachCode}</Badge>
              <h1 className="mt-2 text-[28px] font-extrabold text-[#1d221e]">{coach.fullName}</h1>
              <p className="text-[13px] font-semibold text-[#b54814]">
                {coach.specialization} · {coach.certificationLevel}
              </p>
            </div>
            <Badge variant="green">{coach.status}</Badge>
          </div>
          <p className="mt-3 text-[13px] text-[#62675d]">
            {coach.bio} · Bergabung {formatDateID(coach.joinedAt)}
          </p>
        </div>

        <div className="rounded-[16px] border border-[#e7e6e0] bg-white p-5">
          <h2 className="text-[18px] font-extrabold text-[#1d221e]">
            Daftar Atlet yang Ditangani ({coach.athletes.length})
          </h2>
          <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {coach.athletes.map((ath) => (
              <Link
                key={ath.id}
                href={`/dashboard/members/${ath.id}`}
                className="flex items-center justify-between rounded-[10px] bg-[#f6f5f2] px-3 py-2.5 hover:bg-[#efede6]"
              >
                <div>
                  <p className="text-[13px] font-bold text-[#1d221e]">{ath.fullName}</p>
                  <p className="text-[11px] text-[#62675d]">
                    {ath.memberCode} · {ath.primaryDiscipline}
                  </p>
                </div>
                <Badge variant="green">{ath.membershipStatus}</Badge>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </WorkspaceShell>
  );
}
