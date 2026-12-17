import { redirect } from "next/navigation";
import { getCurrentActor } from "@/lib/auth/session";
import { getAnalyticsReportsData } from "@/repositories/dashboard-repository";
import { formatDateID, formatIDR } from "@/lib/utils/formatters";
import { WorkspaceShell } from "@/components/layout/workspace-shell";
import { WeeklyPerformanceChart } from "@/components/charts/weekly-performance-chart";
import { Badge } from "@/components/ui/badge";

export const dynamic = "force-dynamic";

export default async function ReportsPage() {
  const actor = await getCurrentActor();
  if (!actor.isAuthenticated) redirect("/login?redirectTo=%2Fdashboard%2Freports");

  const data = await getAnalyticsReportsData(actor);

  const chartData = data.scoringTrend.map((item) => ({
    label: `${formatDateID(item.date)} (${item.discipline})`,
    score: item.score,
  }));

  return (
    <WorkspaceShell actor={actor} pageTitle="Laporan & Analitik">
      <div className="flex flex-col gap-4">
        <div>
          <p className="text-[11px] font-extrabold uppercase tracking-wide text-[#b54814]">
            REKAP DATA KLUB & PERFORMA
          </p>
          <h1 className="text-[28px] font-extrabold text-[#1d221e] sm:text-[34px]">
            Laporan & Analitik
          </h1>
          <p className="text-[13px] font-medium text-[#62675d]">
            Ringkasan pertumbuhan anggota, keaktifan latihan, skor atlet, dan rekap penjualan toko.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-[16px] border border-[#e7e6e0] bg-white p-4">
            <p className="text-[11px] font-extrabold text-[#62675d]">ANGGOTA DALAM CAKUPAN</p>
            <p className="mt-1 text-[30px] font-extrabold text-[#1d221e]">{data.memberCount}</p>
          </div>
          <div className="rounded-[16px] border border-[#e7e6e0] bg-white p-4">
            <p className="text-[11px] font-extrabold text-[#62675d]">PARTISIPASI LATIHAN</p>
            <p className="mt-1 text-[30px] font-extrabold text-[#b54814]">
              {data.trainingAttendanceCount}
            </p>
          </div>
          <div className="rounded-[16px] border border-[#e7e6e0] bg-white p-4">
            <p className="text-[11px] font-extrabold text-[#62675d]">SESI SCORING TERDATA</p>
            <p className="mt-1 text-[30px] font-extrabold text-[#226247]">
              {data.scoringTrend.length}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="rounded-[16px] border border-[#e7e6e0] bg-white p-5 lg:col-span-7">
            <h2 className="mb-2 text-[18px] font-extrabold text-[#1d221e]">
              Tren Skor Sesi Tercatat
            </h2>
            <WeeklyPerformanceChart
              data={chartData}
              dataKey="score"
              xKey="label"
              domain={[0, "auto"]}
              height={230}
            />
          </div>

          <div className="rounded-[16px] border border-[#e7e6e0] bg-white p-5 lg:col-span-5">
            <h2 className="mb-3 text-[18px] font-extrabold text-[#1d221e]">
              Distribusi Disiplin Panahan
            </h2>
            <div className="flex flex-col gap-2">
              {data.disciplineBreakdown.map((d) => (
                <div
                  key={d.name}
                  className="flex items-center justify-between rounded-[10px] bg-[#f6f5f2] px-3 py-2.5"
                >
                  <span className="text-[13px] font-bold text-[#1d221e]">{d.name}</span>
                  <Badge variant="yellow">{d.count} atlet</Badge>
                </div>
              ))}
            </div>
          </div>
        </div>

        {data.salesSummary && (
          <div className="rounded-[16px] border border-[#e7e6e0] bg-white p-5">
            <h2 className="text-[18px] font-extrabold text-[#1d221e]">
              Rekap Penjualan & Stok Toko (Khusus Super Admin)
            </h2>
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-[12px] bg-[#e7f3e9] p-3.5">
                <p className="text-[11px] font-extrabold text-[#226247]">
                  PENDAPATAN TERVERIFIKASI
                </p>
                <p className="mt-1 text-[22px] font-extrabold text-[#1d221e]">
                  {formatIDR(data.salesSummary.totalRevenueIdr)}
                </p>
              </div>
              <div className="rounded-[12px] bg-[#fff4c5] p-3.5">
                <p className="text-[11px] font-extrabold text-[#6b5111]">
                  MENUNGGU VERIFIKASI BAYAR
                </p>
                <p className="mt-1 text-[22px] font-extrabold text-[#1d221e]">
                  {formatIDR(data.salesSummary.pendingRevenueIdr)}
                </p>
              </div>
              <div className="rounded-[12px] bg-[#f6f5f2] p-3.5">
                <p className="text-[11px] font-extrabold text-[#62675d]">TOTAL PESANAN</p>
                <p className="mt-1 text-[22px] font-extrabold text-[#1d221e]">
                  {data.salesSummary.totalOrders}
                </p>
              </div>
            </div>
          </div>
        )}
      </div>
    </WorkspaceShell>
  );
}
