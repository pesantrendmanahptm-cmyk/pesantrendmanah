import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Award, CalendarDays, ClipboardCheck, Users } from "lucide-react";
import { getCurrentActor } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions/constants";
import { hasPermission } from "@/lib/permissions/matrix";
import { getCoachDashboardData } from "@/repositories/dashboard-repository";
import { formatDateID, formatStatusLabelID } from "@/lib/utils/formatters";
import { WorkspaceShell } from "@/components/layout/workspace-shell";
import { Badge } from "@/components/ui/badge";

export const dynamic = "force-dynamic";

export default async function CoachDashboardPage() {
  const actor = await getCurrentActor();
  if (!actor.isAuthenticated) redirect("/login?redirectTo=%2Fdashboard%2Fcoach");
  if (!hasPermission(actor.role, PERMISSIONS.DASHBOARD_COACH_VIEW)) {
    redirect("/unauthorized");
  }

  const data = await getCoachDashboardData(actor);

  return (
    <WorkspaceShell actor={actor} pageTitle="Dasbor Pelatih">
      <div className="flex flex-col gap-[16px]">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-wide text-[#b54814]">
              PEMBINAAN ATLET / MUSIM 2026
            </p>
            <h1 className="text-[30px] font-extrabold leading-[1.2] tracking-[-1px] text-[#1d221e] sm:text-[38px]">
              Dasbor Pelatih
            </h1>
            <p className="text-[14px] font-medium text-[#62675d]">
              Kelola atlet binaan, jadwal latihan, evaluasi rambahan, dan persiapan kompetisi.
            </p>
          </div>
          <Link
            href="/dashboard/scoring"
            className="inline-flex h-[44px] shrink-0 items-center justify-center gap-2 rounded-[10px] bg-[#ffda42] px-4 text-[13px] font-extrabold text-[#1d221e] hover:bg-[#ffd11a]"
          >
            <Image src="/icons/figma/target-dark.svg" alt="" width={18} height={18} />
            Catat Skor Atlet
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-[16px] sm:grid-cols-2 xl:grid-cols-4">
          <div className="flex flex-col gap-2 rounded-[16px] border border-[#e7e6e0] bg-white p-4">
            <div className="flex items-center justify-between">
              <div className="flex size-8 items-center justify-center rounded-[8px] bg-[#fff4c5] text-[#6b5111]">
                <Users className="size-4" />
              </div>
              <span className="text-[12px] font-bold text-[#62675d]">Atlet Binaan</span>
            </div>
            <p className="text-[32px] font-extrabold text-[#1d221e]">
              {data.kpis.assignedAthletesCount}
            </p>
            <p className="text-[11px] font-bold text-[#226247]">Dalam kewenangan Anda</p>
          </div>

          <div className="flex flex-col gap-2 rounded-[16px] border border-[#e7e6e0] bg-white p-4">
            <div className="flex items-center justify-between">
              <div className="flex size-8 items-center justify-center rounded-[8px] bg-[#fce8db] text-[#b54814]">
                <CalendarDays className="size-4" />
              </div>
              <span className="text-[12px] font-bold text-[#62675d]">Jadwal Latihan</span>
            </div>
            <p className="text-[32px] font-extrabold text-[#1d221e]">
              {data.kpis.activeTrainingsCount}
            </p>
            <p className="text-[11px] font-bold text-[#62675d]">Sesi aktif terjadwal</p>
          </div>

          <div className="flex flex-col gap-2 rounded-[16px] border border-[#e7e6e0] bg-white p-4">
            <div className="flex items-center justify-between">
              <div className="flex size-8 items-center justify-center rounded-[8px] bg-[#fff4c5] text-[#6b5111]">
                <Award className="size-4" />
              </div>
              <span className="text-[12px] font-bold text-[#62675d]">Rata-rata Atlet</span>
            </div>
            <p className="text-[32px] font-extrabold text-[#b54814]">
              {data.kpis.averageAthleteScore}
            </p>
            <p className="text-[11px] font-bold text-[#62675d]">
              Dari {data.kpis.scoringSessionsCount} sesi
            </p>
          </div>

          <div className="flex flex-col gap-2 rounded-[16px] border border-[#e7e6e0] bg-white p-4">
            <div className="flex items-center justify-between">
              <div className="flex size-8 items-center justify-center rounded-[8px] bg-[#e7f3e9] text-[#226247]">
                <ClipboardCheck className="size-4" />
              </div>
              <span className="text-[12px] font-bold text-[#62675d]">Menunggu Evaluasi</span>
            </div>
            <p className="text-[32px] font-extrabold text-[#1d221e]">
              {data.kpis.pendingEvaluationCount}
            </p>
            <p className="text-[11px] font-bold text-[#62675d]">Sesi selesai belum diverifikasi</p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-[16px] lg:grid-cols-2">
          <div className="flex flex-col gap-3 rounded-[16px] border border-[#e7e6e0] bg-white p-4">
            <div className="flex items-center justify-between">
              <h2 className="text-[18px] font-extrabold text-[#1d221e]">Atlet Binaan Anda</h2>
              <Link
                href="/dashboard/members"
                className="text-[12px] font-bold text-[#b54814] hover:underline"
              >
                Kelola Semua →
              </Link>
            </div>
            <div className="flex flex-col gap-2">
              {data.assignedAthletes.map((ath) => (
                <Link
                  key={ath.id}
                  href={`/dashboard/members/${ath.id}`}
                  className="flex items-center justify-between rounded-[10px] bg-[#f6f5f2] px-3 py-2.5 hover:bg-[#efede6]"
                >
                  <div>
                    <p className="text-[13px] font-bold text-[#1d221e]">{ath.fullName}</p>
                    <p className="text-[11px] font-medium text-[#62675d]">
                      {ath.memberCode} · {ath.primaryDiscipline}
                    </p>
                  </div>
                  <Badge variant="green">{formatStatusLabelID(ath.membershipStatus)}</Badge>
                </Link>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-3 rounded-[16px] border border-[#e7e6e0] bg-white p-4">
            <div className="flex items-center justify-between">
              <h2 className="text-[18px] font-extrabold text-[#1d221e]">
                Hasil Scoring Terbaru Atlet
              </h2>
              <Link
                href="/dashboard/scoring/history"
                className="text-[12px] font-bold text-[#b54814] hover:underline"
              >
                Riwayat Lengkap →
              </Link>
            </div>
            <div className="flex flex-col gap-2">
              {data.recentScoring.map((ses) => (
                <Link
                  key={ses.id}
                  href={`/dashboard/scoring/${ses.id}`}
                  className="flex items-center justify-between rounded-[10px] bg-[#f6f5f2] px-3 py-2.5 hover:bg-[#efede6]"
                >
                  <div>
                    <p className="text-[13px] font-bold text-[#1d221e]">{ses.athleteName}</p>
                    <p className="text-[11px] font-medium text-[#62675d]">
                      {ses.discipline} · {formatDateID(ses.sessionDate)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-[14px] font-extrabold text-[#1d221e]">
                      {ses.totalScore} poin
                    </span>
                    <Badge variant={ses.status === "verified" ? "green" : "yellow"}>
                      {formatStatusLabelID(ses.status)}
                    </Badge>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </div>
    </WorkspaceShell>
  );
}
