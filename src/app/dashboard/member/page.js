import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Calendar, Package, Target, Trophy } from "lucide-react";
import { getCurrentActor } from "@/lib/auth/session";
import { DEFAULT_ARCHERY_DISCIPLINE } from "@/lib/config/club";
import { PERMISSIONS } from "@/lib/permissions/constants";
import { hasPermission } from "@/lib/permissions/matrix";
import { getMemberDashboardData } from "@/repositories/dashboard-repository";
import { formatDateID, formatIDR, formatStatusLabelID } from "@/lib/utils/formatters";
import { WorkspaceShell } from "@/components/layout/workspace-shell";
import { WeeklyPerformanceChart } from "@/components/charts/weekly-performance-chart";
import { Badge } from "@/components/ui/badge";

export const dynamic = "force-dynamic";

export default async function MemberDashboardPage() {
  const actor = await getCurrentActor();
  if (!actor.isAuthenticated) redirect("/login?redirectTo=%2Fdashboard%2Fmember");
  if (!hasPermission(actor.role, PERMISSIONS.DASHBOARD_MEMBER_VIEW)) {
    redirect("/unauthorized");
  }

  const data = await getMemberDashboardData(actor);

  return (
    <WorkspaceShell actor={actor} pageTitle="Dasbor Anggota">
      <div className="flex flex-col gap-[16px]">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-wide text-[#b54814]">
              PROFIL ATLET · {data.athlete?.memberCode || "ANGGOTA"}
            </p>
            <h1 className="text-[30px] font-extrabold leading-[1.2] tracking-[-1px] text-[#1d221e] sm:text-[38px]">
              Halo, {actor.fullName}
            </h1>
            <p className="text-[14px] font-medium text-[#62675d]">
              Disiplin Utama: {data.athlete?.primaryDiscipline || DEFAULT_ARCHERY_DISCIPLINE} · Pantau skor dan
              jadwal latihanmu.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              href="/dashboard/scoring"
              className="inline-flex h-[44px] items-center justify-center gap-2 rounded-[10px] bg-[#ffda42] px-4 text-[13px] font-extrabold text-[#1d221e] hover:bg-[#ffd11a]"
            >
              <Image src="/icons/figma/target-dark.svg" alt="" width={18} height={18} />
              Mulai Skor Pribadi
            </Link>
            <Link
              href="/dashboard/shop"
              className="inline-flex h-[44px] items-center justify-center rounded-[10px] border border-[#e7e6e0] bg-white px-4 text-[13px] font-bold text-[#1d221e] hover:bg-[#f7f6f3]"
            >
              Toko Klub
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-[16px] sm:grid-cols-2 xl:grid-cols-4">
          <div className="flex flex-col gap-2 rounded-[16px] border border-[#e7e6e0] bg-white p-4">
            <div className="flex items-center justify-between">
              <div className="flex size-8 items-center justify-center rounded-[8px] bg-[#fff4c5] text-[#6b5111]">
                <Trophy className="size-4" />
              </div>
              <span className="text-[12px] font-bold text-[#62675d]">Skor Terbaik</span>
            </div>
            <p className="text-[32px] font-extrabold text-[#b54814]">{data.kpis.personalBest}</p>
            <p className="text-[11px] font-bold text-[#226247]">Personal Best Anda</p>
          </div>

          <div className="flex flex-col gap-2 rounded-[16px] border border-[#e7e6e0] bg-white p-4">
            <div className="flex items-center justify-between">
              <div className="flex size-8 items-center justify-center rounded-[8px] bg-[#fce8db] text-[#b54814]">
                <Target className="size-4" />
              </div>
              <span className="text-[12px] font-bold text-[#62675d]">Skor Terakhir</span>
            </div>
            <p className="text-[32px] font-extrabold text-[#1d221e]">{data.kpis.latestScore}</p>
            <p className="text-[11px] font-bold text-[#62675d]">
              {data.kpis.totalSessions} sesi resmi
              {data.kpis.guestTrialCount > 0
                ? ` (+${data.kpis.guestTrialCount} masa Tamu)`
                : ""}
            </p>
          </div>

          <div className="flex flex-col gap-2 rounded-[16px] border border-[#e7e6e0] bg-white p-4">
            <div className="flex items-center justify-between">
              <div className="flex size-8 items-center justify-center rounded-[8px] bg-[#e7f3e9] text-[#226247]">
                <Calendar className="size-4" />
              </div>
              <span className="text-[12px] font-bold text-[#62675d]">Jadwal Latihan</span>
            </div>
            <p className="text-[32px] font-extrabold text-[#1d221e]">
              {data.upcomingTrainings.length}
            </p>
            <p className="text-[11px] font-bold text-[#62675d]">Agenda terdekat klub</p>
          </div>

          <div className="flex flex-col gap-2 rounded-[16px] border border-[#e7e6e0] bg-white p-4">
            <div className="flex items-center justify-between">
              <div className="flex size-8 items-center justify-center rounded-[8px] bg-[#fff4c5] text-[#6b5111]">
                <Package className="size-4" />
              </div>
              <span className="text-[12px] font-bold text-[#62675d]">Pesanan Saya</span>
            </div>
            <p className="text-[32px] font-extrabold text-[#1d221e]">{data.kpis.ordersCount}</p>
            <p className="text-[11px] font-bold text-[#62675d]">Riwayat transaksi pribadi</p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-[16px] lg:grid-cols-12">
          <div className="rounded-[16px] border border-[#e7e6e0] bg-white p-4 lg:col-span-7">
            <div className="mb-3 flex items-center justify-between">
              <div>
                <h2 className="text-[18px] font-extrabold text-[#1d221e]">
                  Grafik Performa Pribadi
                </h2>
                <p className="text-[12px] font-medium text-[#62675d]">
                  Perkembangan total skor sesi Anda
                </p>
              </div>
              <Badge variant="orange">● Skor Sesi</Badge>
            </div>
            <WeeklyPerformanceChart
              data={data.performanceSeries}
              dataKey="score"
              xKey="label"
              domain={[0, "auto"]}
              height={210}
            />
          </div>

          <div className="flex flex-col gap-2.5 rounded-[16px] border border-[#e7e6e0] bg-white p-4 lg:col-span-5">
            <h2 className="text-[18px] font-extrabold text-[#1d221e]">Jadwal Latihan Klub</h2>
            {data.upcomingTrainings.map((t) => (
              <div
                key={t.id}
                className="flex items-center justify-between rounded-[10px] bg-[#f6f5f2] px-3 py-2.5"
              >
                <div className="flex items-center gap-2.5">
                  <div className="flex size-[40px] flex-col items-center justify-center rounded-[8px] bg-[#fff4c5]">
                    <span className="text-[14px] font-extrabold leading-none">{t.dayNumber}</span>
                    <span className="text-[9px] font-extrabold">{t.monthShort}</span>
                  </div>
                  <div>
                    <p className="text-[12px] font-bold text-[#1d221e]">{t.title}</p>
                    <p className="text-[11px] text-[#62675d]">
                      {t.dayTimeLabel} · {t.location}
                    </p>
                  </div>
                </div>
                <Badge variant="green">Terjadwal</Badge>
              </div>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-[16px] lg:grid-cols-2">
          <div className="rounded-[16px] border border-[#e7e6e0] bg-white p-4">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-[17px] font-extrabold text-[#1d221e]">Riwayat Scoring Pribadi</h2>
              <Link
                href="/dashboard/scoring/history"
                className="text-[12px] font-bold text-[#b54814] hover:underline"
              >
                Lihat Semua →
              </Link>
            </div>
            {data.scoringHistory.length === 0 ? (
              <p className="text-[12px] text-[#62675d]">Belum ada sesi scoring tercatat.</p>
            ) : (
              <div className="flex flex-col gap-2">
                {data.scoringHistory.map((ses) => (
                  <Link
                    key={ses.id}
                    href={`/dashboard/scoring/${ses.id}`}
                    className="flex items-center justify-between rounded-[10px] bg-[#f6f5f2] px-3 py-2.5"
                  >
                    <div>
                      <div className="flex items-center gap-1.5">
                        <p className="text-[13px] font-bold text-[#1d221e]">
                          {ses.sessionTitle || ses.discipline}
                        </p>
                        {ses.accountScope === "guest_trial" && (
                          <Badge variant="default">Masa Tamu</Badge>
                        )}
                      </div>
                      <p className="text-[11px] text-[#62675d]">
                        {formatDateID(ses.sessionDate)} · {ses.discipline} · {ses.distanceMeters}m
                      </p>
                    </div>
                    <span className="text-[14px] font-extrabold text-[#1d221e]">
                      {ses.totalScore} poin
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-[16px] border border-[#e7e6e0] bg-white p-4">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-[17px] font-extrabold text-[#1d221e]">Pesanan Toko Terbaru</h2>
              <Link
                href="/dashboard/shop/orders"
                className="text-[12px] font-bold text-[#b54814] hover:underline"
              >
                Semua Pesanan →
              </Link>
            </div>
            {data.recentOrders.length === 0 ? (
              <p className="text-[12px] text-[#62675d]">Belum ada riwayat pesanan.</p>
            ) : (
              <div className="flex flex-col gap-2">
                {data.recentOrders.map((ord) => (
                  <Link
                    key={ord.id}
                    href={`/dashboard/shop/orders/${ord.id}`}
                    className="flex items-center justify-between rounded-[10px] bg-[#f6f5f2] px-3 py-2.5"
                  >
                    <div>
                      <p className="text-[13px] font-bold text-[#1d221e]">{ord.orderNumber}</p>
                      <p className="text-[11px] text-[#62675d]">
                        {formatIDR(ord.totalIdr)} · {formatDateID(ord.createdAt)}
                      </p>
                    </div>
                    <Badge variant={ord.paymentStatus === "verified" ? "green" : "yellow"}>
                      {formatStatusLabelID(ord.orderStatus)}
                    </Badge>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </WorkspaceShell>
  );
}
