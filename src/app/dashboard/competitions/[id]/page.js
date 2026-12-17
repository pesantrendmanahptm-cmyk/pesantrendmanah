import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentActor } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions/constants";
import { hasPermission } from "@/lib/permissions/matrix";
import { listCompetitions } from "@/repositories/activities-repository";
import { WorkspaceShell } from "@/components/layout/workspace-shell";
import { Badge } from "@/components/ui/badge";
import { formatDateID } from "@/lib/utils/formatters";

export const dynamic = "force-dynamic";

export default async function CompetitionDetailPage({ params }) {
  const actor = await getCurrentActor();
  if (!actor.isAuthenticated) redirect("/login");
  if (!hasPermission(actor.role, PERMISSIONS.COMPETITIONS_READ)) redirect("/unauthorized");
  const { id } = await params;

  const competitions = await listCompetitions(actor);
  const comp = competitions.find((c) => c.id === id);
  if (!comp) redirect("/dashboard/competitions");

  return (
    <WorkspaceShell actor={actor} pageTitle={comp.title}>
      <div className="flex flex-col gap-4">
        <div className="rounded-[16px] border border-[#e7e6e0] bg-white p-5">
          <Badge variant="yellow">{comp.level.toUpperCase()}</Badge>
          <h1 className="mt-2 text-[28px] font-extrabold text-[#1d221e]">{comp.title}</h1>
          <p className="text-[13px] text-[#62675d]">
            {formatDateID(comp.startDate)} – {formatDateID(comp.endDate)} · {comp.location}
          </p>
          <p className="mt-3 text-[13px] text-[#1d221e]">{comp.rulesSummary || comp.description}</p>
        </div>

        <div className="rounded-[16px] border border-[#e7e6e0] bg-white p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-[18px] font-extrabold text-[#1d221e]">Klasemen & Hasil Akhir</h2>
            <Link
              href="/dashboard/scoring"
              className="text-[12px] font-extrabold text-[#b54814] hover:underline"
            >
              Catat Skor Pertandingan →
            </Link>
          </div>
          <div className="mt-3 flex flex-col gap-2">
            {comp.participants.map((p, idx) => (
              <div
                key={p.athleteId}
                className={`flex items-center justify-between rounded-[10px] px-3 py-3 ${
                  idx === 0 ? "bg-[#fff8d9]" : "bg-[#f6f5f2]"
                }`}
              >
                <div className="flex items-center gap-3">
                  <span className="text-[16px] font-extrabold text-[#825500]">
                    {String(p.rank).padStart(2, "0")}
                  </span>
                  <div>
                    <p className="text-[13px] font-bold text-[#1d221e]">{p.athleteName}</p>
                    <p className="text-[11px] text-[#62675d]">
                      {p.categoryName} · Target {p.targetNumber || "-"} · X:{p.xCount} · 10:{p.tenCount}
                    </p>
                  </div>
                </div>
                <span className="text-[16px] font-extrabold text-[#1d221e]">
                  {p.finalScore} poin
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </WorkspaceShell>
  );
}
