import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Calendar, ShoppingBag, Users } from "lucide-react";
import { getCurrentActor } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions/constants";
import { hasPermission } from "@/lib/permissions/matrix";
import { getAdminDashboardData } from "@/repositories/dashboard-repository";
import { formatDateTimeID, formatIDR, formatMonthYearID } from "@/lib/utils/formatters";
import { WorkspaceShell } from "@/components/layout/workspace-shell";
import { WeeklyPerformanceChart } from "@/components/charts/weekly-performance-chart";
import { Badge } from "@/components/ui/badge";

export const dynamic = "force-dynamic";

export default async function AdminDashboardPage() {
  const actor = await getCurrentActor();
  if (!actor.isAuthenticated) redirect("/login?redirectTo=%2Fdashboard%2Fadmin");
  if (!hasPermission(actor.role, PERMISSIONS.DASHBOARD_ADMIN_VIEW)) {
    redirect("/unauthorized");
  }

  const data = await getAdminDashboardData(actor);

  return (
    <WorkspaceShell actor={actor} pageTitle="Dasbor">
      <div className="flex flex-col gap-[16px]">
        {/* Header Dasbor (Figma 7:363) */}
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex flex-col gap-[2px]">
            <p className="text-[11px] font-extrabold uppercase tracking-wide text-[#b54814]">
              RINGKASAN KLUB / {formatMonthYearID()}
            </p>
            <h1 className="text-[30px] font-extrabold leading-[1.2] tracking-[-1px] text-[#1d221e] sm:text-[38px] sm:leading-[48px] sm:tracking-[-1.14px]">
              Dasbor Super Admin
            </h1>
            <p className="text-[14px] font-medium text-[#62675d]">
              Pantau kegiatan klub, performa atlet, dan penjualan dalam satu tempat.
            </p>
          </div>

          <Link
            href="/dashboard/scoring"
            className="inline-flex h-[44px] shrink-0 items-center justify-center gap-[8px] rounded-[10px] bg-[#ffda42] px-[14px] text-[13px] font-extrabold text-[#1d221e] hover:bg-[#ffd11a]"
          >
            <Image src="/icons/figma/target-dark.svg" alt="" width={18} height={18} />
            Mulai Skoring
          </Link>
        </div>

        {data.kpis.pendingApplicationsCount > 0 && (
          <Link
            href="/dashboard/membership"
            className="flex flex-col justify-between gap-2 rounded-[14px] border border-[#ffda42] bg-[#fffdf2] px-4 py-3 transition-colors hover:bg-[#fff8d9] sm:flex-row sm:items-center"
          >
            <div>
              <p className="text-[12px] font-extrabold text-[#825500]">
                {data.kpis.pendingApplicationsCount} Pengajuan Anggota Baru Menunggu Verifikasi
              </p>
              <p className="text-[11.5px] font-medium text-[#62675d]">
                Periksa biodata lengkap calon anggota (alamat, usia, asal sekolah) dan setujui setelah konfirmasi WhatsApp.
              </p>
            </div>
            <span className="inline-flex h-8 shrink-0 items-center rounded-[8px] bg-[#ffda42] px-3 text-[12px] font-extrabold text-[#1d221e]">
              Verifikasi Sekarang →
            </span>
          </Link>
        )}

        {/* 4 Kartu KPI (Figma 7:374) */}
        <div className="grid grid-cols-1 gap-[16px] sm:grid-cols-2 xl:grid-cols-4">
          <div className="flex flex-col gap-[7px] rounded-[16px] border border-[#e7e6e0] bg-[#ffffff] px-[16px] py-[14px]">
            <div className="flex items-center justify-between">
              <div className="flex size-[33px] items-center justify-center rounded-[8px] bg-[#fff4c5] text-[#6b5111]">
                <Users className="size-[18px]" />
              </div>
              <span className="text-[12px] font-bold text-[#62675d]">Total Anggota</span>
            </div>
            <p className="text-[33px] font-extrabold leading-[41px] tracking-[-1.32px] text-[#1d221e]">
              {data.kpis.totalMembers}
            </p>
            <p className="text-[11px] font-bold text-[#226247]">
              ↑ {data.kpis.activeMembers} anggota aktif · {data.kpis.totalCoaches} pelatih
            </p>
          </div>

          <div className="flex flex-col gap-[7px] rounded-[16px] border border-[#e7e6e0] bg-[#ffffff] px-[16px] py-[14px]">
            <div className="flex items-center justify-between">
              <div className="flex size-[33px] items-center justify-center rounded-[8px] bg-[#fce8db] text-[#b54814]">
                <Calendar className="size-[18px]" />
              </div>
              <span className="text-[12px] font-bold text-[#62675d]">Sesi Aktif</span>
            </div>
            <p className="text-[33px] font-extrabold leading-[41px] tracking-[-1.32px] text-[#1d221e]">
              {String(data.kpis.activeSessionsCount).padStart(2, "0")}
            </p>
            <p className="text-[11px] font-bold text-[#62675d]">
              {data.kpis.totalScoringSessions} sesi scoring tercatat
            </p>
          </div>

          <div className="flex flex-col gap-[7px] rounded-[16px] border border-[#e7e6e0] bg-[#ffffff] px-[16px] py-[14px]">
            <div className="flex items-center justify-between">
              <div className="flex size-[33px] items-center justify-center rounded-[8px] bg-[#fff4c5]">
                <Image src="/icons/figma/target-dark.svg" alt="" width={18} height={18} />
              </div>
              <span className="text-[12px] font-bold text-[#62675d]">Rata-rata Skor</span>
            </div>
            <p className="text-[33px] font-extrabold leading-[41px] tracking-[-1.32px] text-[#b54814]">
              {data.kpis.averageScore}
            </p>
            <p className="text-[11px] font-bold text-[#226247]">
              {data.kpis.totalCompetitions} kompetisi terdaftar
            </p>
          </div>

          <div className="flex flex-col gap-[7px] rounded-[16px] border border-[#e7e6e0] bg-[#ffffff] px-[16px] py-[14px]">
            <div className="flex items-center justify-between">
              <div className="flex size-[33px] items-center justify-center rounded-[8px] bg-[#fce8db] text-[#b54814]">
                <ShoppingBag className="size-[18px]" />
              </div>
              <span className="text-[12px] font-bold text-[#62675d]">Penjualan Toko</span>
            </div>
            <p className="text-[28px] font-extrabold leading-[41px] tracking-[-1px] text-[#1d221e] sm:text-[30px]">
              {formatIDR(data.kpis.totalSalesIdr)}
            </p>
            <p className="text-[11px] font-bold text-[#226247]">
              {data.kpis.totalOrders} pesanan · {data.kpis.totalProducts} produk
            </p>
          </div>
        </div>

        {/* Performa Mingguan & Jadwal Mendatang (Figma 7:411) */}
        <div className="grid grid-cols-1 gap-[16px] lg:grid-cols-12">
          <div className="flex flex-col gap-[11px] rounded-[16px] border border-[#e7e6e0] bg-[#ffffff] px-[16px] py-[14px] lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-[19px] font-extrabold leading-[24px] text-[#1d221e]">
                  Performa mingguan
                </h2>
                <p className="text-[12px] font-medium text-[#62675d]">
                  Rata-rata skor per hari
                </p>
              </div>
              <Badge variant="orange">● Rata-rata skor</Badge>
            </div>
            <WeeklyPerformanceChart data={data.weeklyChart} height={224} />
          </div>

          <div className="flex flex-col gap-[10px] rounded-[16px] border border-[#e7e6e0] bg-[#ffffff] px-[16px] py-[14px] lg:col-span-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[18px] font-extrabold leading-[23px] text-[#1d221e]">
                Jadwal latihan mendatang
              </h2>
              <Badge variant="yellow">{data.upcomingSchedules.length} SESI</Badge>
            </div>

            <div className="flex flex-col gap-[10px]">
              {data.upcomingSchedules.map((ses) => (
                <Link
                  key={ses.id}
                  href="/dashboard/training"
                  className="flex items-center justify-between gap-2 rounded-[10px] bg-[#f6f5f2] px-[10px] py-[11px] transition-colors hover:bg-[#efede6]"
                >
                  <div className="flex min-w-0 items-center gap-[10px]">
                    <div className="flex size-[42px] shrink-0 flex-col items-center justify-center rounded-[8px] bg-[#fff4c5] text-[#1d221e]">
                      <span className="text-[16px] font-extrabold leading-[20px]">
                        {ses.dayNumber}
                      </span>
                      <span className="text-[9px] font-extrabold leading-[11px]">
                        {ses.monthShort}
                      </span>
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-[12px] font-bold text-[#1d221e]">{ses.title}</p>
                      <p className="truncate text-[11px] font-medium text-[#62675d]">
                        {ses.dayTimeLabel}
                      </p>
                    </div>
                  </div>
                  <Badge variant={ses.badgeTone === "red" ? "red" : "green"}>
                    {ses.badgeLabel}
                  </Badge>
                </Link>
              ))}
            </div>
          </div>
        </div>

        {/* Aktivitas & Hasil Skor Terbaru (Figma 7:481) */}
        <div className="flex flex-col gap-[10px] rounded-[16px] border border-[#e7e6e0] bg-[#ffffff] px-[16px] py-[14px]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-[19px] font-extrabold leading-[24px] text-[#1d221e]">
                Aktivitas & hasil skor terbaru
              </h2>
              <p className="text-[12px] font-medium text-[#62675d]">
                Catatan terbaru dari sesi latihan dan operasional klub.
              </p>
            </div>
            <Badge variant="default">● {data.recentActivities.length} AKTIVITAS</Badge>
          </div>

          <div className="hidden overflow-x-auto md:block">
            <table className="w-full text-left">
              <thead>
                <tr className="rounded-[8px] bg-[#f6f5f2] text-[11px] font-extrabold text-[#62675d]">
                  <th className="rounded-l-[8px] px-3 py-2.5">WAKTU</th>
                  <th className="px-3 py-2.5 text-[#1d221e]">ATLET / AKTIVITAS</th>
                  <th className="px-3 py-2.5">KATEGORI</th>
                  <th className="px-3 py-2.5">HASIL</th>
                  <th className="rounded-r-[8px] px-3 py-2.5">STATUS</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-transparent text-[12px]">
                {data.recentActivities.map((log, idx) => (
                  <tr
                    key={log.id}
                    className={idx % 2 === 1 ? "bg-[#f6f5f2]" : "bg-[#ffffff]"}
                  >
                    <td className="rounded-l-[8px] px-3 py-3 font-medium text-[#62675d]">
                      {formatDateTimeID(log.createdAt)}
                    </td>
                    <td className="px-3 py-3 font-bold text-[#1d221e]">
                      {log.details?.athleteName || log.action}
                    </td>
                    <td className="px-3 py-3 font-medium text-[#62675d]">
                      {log.details?.category || log.entityType}
                    </td>
                    <td className="px-3 py-3 font-medium text-[#62675d]">
                      {log.details?.result || "-"}
                    </td>
                    <td className="rounded-r-[8px] px-3 py-3">
                      <Badge
                        variant={
                          log.statusTone === "red"
                            ? "red"
                            : log.statusTone === "yellow"
                            ? "yellow"
                            : "green"
                        }
                      >
                        {log.statusLabel || "Tercatat"}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile Card List (< md) */}
          <div className="flex flex-col gap-2 md:hidden">
            {data.recentActivities.map((log) => (
              <div
                key={log.id}
                className="flex items-center justify-between gap-2 rounded-[10px] bg-[#f6f5f2] p-3"
              >
                <div>
                  <p className="text-[13px] font-bold text-[#1d221e]">
                    {log.details?.athleteName || log.action}
                  </p>
                  <p className="text-[11px] font-medium text-[#62675d]">
                    {log.details?.category} · {log.details?.result}
                  </p>
                  <p className="text-[10px] text-[#62675d]">
                    {formatDateTimeID(log.createdAt)}
                  </p>
                </div>
                <Badge variant={log.statusTone === "red" ? "red" : "green"}>
                  {log.statusLabel || "Tercatat"}
                </Badge>
              </div>
            ))}
          </div>
        </div>
      </div>
    </WorkspaceShell>
  );
}
