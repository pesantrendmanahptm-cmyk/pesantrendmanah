import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, Calendar, MessageCircle, Package, Sparkles, Target, Trophy, UserPlus } from "lucide-react";
import { getCurrentActor } from "@/lib/auth/session";
import { CLUB_INFO, buildWhatsAppUrl } from "@/lib/config/club";
import { PERMISSIONS } from "@/lib/permissions/constants";
import { hasActorPermission } from "@/lib/permissions/matrix";
import { getGuestDashboardData } from "@/repositories/dashboard-repository";
import { formatDateID, formatIDR, formatStatusLabelID } from "@/lib/utils/formatters";
import { WorkspaceShell } from "@/components/layout/workspace-shell";
import { WeeklyPerformanceChart } from "@/components/charts/weekly-performance-chart";
import { Badge } from "@/components/ui/badge";

export const dynamic = "force-dynamic";

export default async function GuestDashboardPage() {
  const actor = await getCurrentActor();
  if (!actor.isAuthenticated) redirect("/login?redirectTo=%2Fdashboard%2Fguest");
  if (!hasActorPermission(actor, PERMISSIONS.DASHBOARD_GUEST_VIEW)) {
    redirect("/unauthorized");
  }

  const data = await getGuestDashboardData(actor);
  const waNumber = data.contactSocial?.whatsappNumber || CLUB_INFO.whatsappNumber;
  const appStatus = data.latestApplication?.status || null;

  return (
    <WorkspaceShell actor={actor} pageTitle="Dasbor Tamu">
      <div className="flex flex-col gap-[16px]">
        {/* Header Dasbor Tamu */}
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-wide text-[#b54814]">
              AKUN TAMU · PESANTRENDMANAH {CLUB_INFO.cityShort.toUpperCase()}
            </p>
            <h1 className="text-[30px] font-extrabold leading-[1.2] tracking-[-1px] text-[#1d221e] sm:text-[38px]">
              Halo, {actor.fullName}
            </h1>
            <p className="text-[14px] font-medium text-[#62675d]">
              Coba fitur skoring uji coba, jelajahi jadwal latihan klub, atau ajukan diri menjadi
              Anggota resmi.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              href="/dashboard/scoring"
              className="inline-flex h-[44px] items-center justify-center gap-2 rounded-[10px] bg-[#ffda42] px-4 text-[13px] font-extrabold text-[#1d221e] hover:bg-[#ffd11a]"
            >
              <Image src="/icons/figma/target-dark.svg" alt="" width={18} height={18} />
              Skoring Uji Coba
            </Link>
            <Link
              href="/dashboard/shop"
              className="inline-flex h-[44px] items-center justify-center rounded-[10px] border border-[#e7e6e0] bg-white px-4 text-[13px] font-bold text-[#1d221e] hover:bg-[#f7f6f3]"
            >
              Toko Klub
            </Link>
          </div>
        </div>

        {/* Bagian Khusus Tamu: Paket Pendaftaran Klub & Ajukan Anggota */}
        <section className="rounded-[18px] border border-[#ffda42] bg-[#fffdf2] p-5">
          <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant={appStatus === "pending" ? "orange" : "yellow"}>
                  {appStatus === "pending"
                    ? "PENGAJUAN MENUNGGU VERIFIKASI ADMIN"
                    : appStatus === "rejected"
                    ? "PENGAJUAN PERLU PERBAIKAN"
                    : "GABUNG KELUARGA PESANTRENDMANAH"}
                </Badge>
              </div>
              <h2 className="text-[20px] font-extrabold text-[#1d221e]">
                {appStatus === "pending"
                  ? `Pengajuan ${data.latestApplication.packageName} Sedang Diproses`
                  : "Paket Pendaftaran Anggota Klub"}
              </h2>
              <p className="text-[13px] font-medium text-[#62675d]">
                {appStatus === "pending"
                  ? `Data diri (${data.latestApplication.schoolOrigin}, Usia ${data.latestApplication.ageYears} thn) sudah masuk ke Super Admin. Silakan hubungi WhatsApp Admin jika ingin konsultasi biaya & jadwal.`
                  : "Pilih paket latihan yang cocok, lengkapi biodata diri, lalu konsultasikan biaya langsung bersama Admin via WhatsApp."}
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <Link
                href="/dashboard/membership"
                className="inline-flex h-[44px] items-center justify-center gap-2 rounded-[10px] bg-[#1d221e] px-4 text-[13px] font-extrabold text-white hover:bg-[#2a312c]"
              >
                <UserPlus className="size-4 text-[#ffda42]" />
                {appStatus === "pending"
                  ? "Lihat Status Pengajuan"
                  : "Daftar Jadi Anggota Klub"}
              </Link>
              <a
                href={buildWhatsAppUrl(
                  waNumber,
                  `Assalamu'alaikum Admin ${CLUB_INFO.name}, saya ${actor.fullName} (Akun Tamu) ingin bertanya mengenai pendaftaran anggota klub.`
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-[44px] items-center justify-center gap-2 rounded-[10px] border border-[#226247]/30 bg-[#e7f3e9] px-4 text-[13px] font-extrabold text-[#226247] hover:bg-[#d5ebd8]"
              >
                <MessageCircle className="size-4" />
                WhatsApp Admin
              </a>
            </div>
          </div>

          {data.packages.length > 0 && appStatus !== "pending" && (
            <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
              {data.packages.map((pkg) => (
                <div
                  key={pkg.id}
                  className="flex flex-col justify-between rounded-[14px] border border-[#e7e6e0] bg-white p-4"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[14px] font-extrabold text-[#1d221e]">{pkg.name}</span>
                      <Badge variant="yellow">{pkg.code}</Badge>
                    </div>
                    <p className="mt-1 text-[12px] font-medium text-[#62675d]">{pkg.tagline}</p>
                    <p className="mt-2 text-[12px] font-extrabold text-[#b54814]">
                      {pkg.priceLabel}
                    </p>
                    <ul className="mt-2 space-y-1 text-[11.5px] text-[#1d221e]">
                      {(pkg.benefits || []).slice(0, 3).map((b, idx) => (
                        <li key={idx} className="flex items-start gap-1.5">
                          <Sparkles className="mt-0.5 size-3 shrink-0 text-[#b54814]" />
                          <span>{b}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <Link
                    href="/dashboard/membership#form-pengajuan-anggota"
                    className="mt-3 inline-flex items-center gap-1 text-[12px] font-extrabold text-[#b54814] hover:underline"
                  >
                    Ajukan paket ini
                    <ArrowRight className="size-3.5" />
                  </Link>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* 4 Kartu KPI Pribadi Tamu */}
        <div className="grid grid-cols-1 gap-[16px] sm:grid-cols-2 xl:grid-cols-4">
          <div className="flex flex-col gap-2 rounded-[16px] border border-[#e7e6e0] bg-white p-4">
            <div className="flex items-center justify-between">
              <div className="flex size-8 items-center justify-center rounded-[8px] bg-[#fff4c5] text-[#6b5111]">
                <Trophy className="size-4" />
              </div>
              <span className="text-[12px] font-bold text-[#62675d]">Skor Uji Coba Terbaik</span>
            </div>
            <p className="text-[32px] font-extrabold text-[#b54814]">{data.kpis.personalBest}</p>
            <p className="text-[11px] font-bold text-[#62675d]">Terpisah dari data klub</p>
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
              {data.kpis.totalSessions} sesi skoring Tamu
            </p>
          </div>

          <div className="flex flex-col gap-2 rounded-[16px] border border-[#e7e6e0] bg-white p-4">
            <div className="flex items-center justify-between">
              <div className="flex size-8 items-center justify-center rounded-[8px] bg-[#e7f3e9] text-[#226247]">
                <Calendar className="size-4" />
              </div>
              <span className="text-[12px] font-bold text-[#62675d]">Jadwal Klub</span>
            </div>
            <p className="text-[32px] font-extrabold text-[#1d221e]">
              {data.upcomingTrainings.length}
            </p>
            <p className="text-[11px] font-bold text-[#226247]">Jadwal terbuka untuk disimak</p>
          </div>

          <div className="flex flex-col gap-2 rounded-[16px] border border-[#e7e6e0] bg-white p-4">
            <div className="flex items-center justify-between">
              <div className="flex size-8 items-center justify-center rounded-[8px] bg-[#fff4c5] text-[#6b5111]">
                <Package className="size-4" />
              </div>
              <span className="text-[12px] font-bold text-[#62675d]">Pesanan Saya</span>
            </div>
            <p className="text-[32px] font-extrabold text-[#1d221e]">{data.kpis.ordersCount}</p>
            <p className="text-[11px] font-bold text-[#62675d]">Riwayat belanja Toko Klub</p>
          </div>
        </div>

        {/* Grafik Uji Coba & Info Jadwal Latihan Daya Tarik Klub */}
        <div className="grid grid-cols-1 gap-[16px] lg:grid-cols-12">
          <div className="rounded-[16px] border border-[#e7e6e0] bg-white p-4 lg:col-span-7">
            <div className="mb-3 flex items-center justify-between">
              <div>
                <h2 className="text-[18px] font-extrabold text-[#1d221e]">
                  Grafik Skoring Uji Coba Anda
                </h2>
                <p className="text-[12px] font-medium text-[#62675d]">
                  Tersimpan khusus di akun Anda & tidak dicampur dengan papan peringkat klub
                </p>
              </div>
              <Badge variant="default">Skor Tamu</Badge>
            </div>
            <WeeklyPerformanceChart
              data={data.performanceSeries}
              dataKey="score"
              xKey="label"
              domain={[0, "auto"]}
              height={210}
            />
          </div>

          <div className="flex flex-col justify-between gap-3 rounded-[16px] border border-[#e7e6e0] bg-white p-4 lg:col-span-5">
            <div className="flex flex-col gap-2.5">
              <div className="flex items-center justify-between">
                <h2 className="text-[18px] font-extrabold text-[#1d221e]">
                  Agenda Latihan {CLUB_INFO.name}
                </h2>
                <Link
                  href="/dashboard/training"
                  className="text-[11px] font-extrabold text-[#b54814] hover:underline"
                >
                  Lihat Semua →
                </Link>
              </div>
              {data.upcomingTrainings.length === 0 ? (
                <p className="text-[12px] text-[#62675d]">Belum ada jadwal terdekat tercatat.</p>
              ) : (
                data.upcomingTrainings.map((t) => (
                  <div
                    key={t.id}
                    className="flex items-center justify-between rounded-[10px] bg-[#f6f5f2] px-3 py-2.5"
                  >
                    <div className="flex items-center gap-2.5">
                      <div className="flex size-[40px] shrink-0 flex-col items-center justify-center rounded-[8px] bg-[#fff4c5]">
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
                    <Badge variant="yellow">{t.discipline}</Badge>
                  </div>
                ))
              )}
            </div>

            <Link
              href="/dashboard/membership"
              className="rounded-[10px] bg-[#f6f5f2] px-3 py-2.5 text-center text-[12px] font-bold text-[#b54814] hover:bg-[#fff4c5]"
            >
              Tertarik ikut latihan rutin? Daftar Anggota Sekarang →
            </Link>
          </div>
        </div>

        {/* Riwayat Skor Uji Coba & Pesanan Terbaru */}
        <div className="grid grid-cols-1 gap-[16px] lg:grid-cols-2">
          <div className="rounded-[16px] border border-[#e7e6e0] bg-white p-4">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-[17px] font-extrabold text-[#1d221e]">
                Riwayat Skoring Uji Coba
              </h2>
              <Link
                href="/dashboard/scoring/history"
                className="text-[12px] font-bold text-[#b54814] hover:underline"
              >
                Lihat Semua →
              </Link>
            </div>
            {data.scoringHistory.length === 0 ? (
              <p className="text-[12px] text-[#62675d]">
                Belum ada catatan skoring. Klik &ldquo;Skoring Uji Coba&rdquo; untuk mencoba!
              </p>
            ) : (
              <div className="flex flex-col gap-2">
                {data.scoringHistory.map((ses) => (
                  <Link
                    key={ses.id}
                    href={`/dashboard/scoring/${ses.id}`}
                    className="flex items-center justify-between rounded-[10px] bg-[#f6f5f2] px-3 py-2.5"
                  >
                    <div>
                      <p className="text-[13px] font-bold text-[#1d221e]">
                        {ses.sessionTitle || ses.discipline}
                      </p>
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
