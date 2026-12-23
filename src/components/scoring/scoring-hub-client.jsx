"use client";

import Link from "next/link";
import { ArrowRight, BarChart3, Calendar, SlidersHorizontal, Target, Trophy, Users } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatDateID } from "@/lib/utils/formatters";

const MENU_CATEGORIES = [
  {
    key: "individual",
    title: "Scoring Individu",
    description: "Catat skor pribadi per rambahan, lihat target 10 Ring PERPATRI & grafik progres.",
    href: "/dashboard/scoring/individu",
    cta: "Mulai Scoring Individu",
    icon: Target,
    iconBg: "bg-[#fff4c5] text-[#1d221e] border-[#f4df89]",
    accent: "hover:border-[#ffda42]",
  },
  {
    key: "group",
    title: "Skoring Bersama",
    description: "Skoring beberapa pemanah sekaligus dalam satu papan nilai & perbandingan grafik.",
    href: "/dashboard/scoring/bersama",
    cta: "Mulai Skoring Bersama",
    icon: Users,
    iconBg: "bg-[#fce8db] text-[#b54814] border-[#f5cbb0]",
    accent: "hover:border-[#ff9b24]",
  },
  {
    key: "history",
    title: "Riwayat & Statistik",
    description: "Lihat riwayat sesi yang tersimpan, grafik perkembangan, dan leaderboard klub.",
    href: "/dashboard/scoring/history",
    cta: "Buka Riwayat",
    icon: BarChart3,
    iconBg: "bg-[#e7f3e9] text-[#226247] border-[#c4e2c9]",
    accent: "hover:border-[#226247]",
  },
];

function getSavedEndsCount(session) {
  if (!session) return 0;
  if (session.scoringMode === "group" && session.participants?.length) {
    const counts = session.participants.map(
      (p) => (p.ends || []).filter((e) => (e.arrows || []).length > 0).length
    );
    return counts.length > 0 ? Math.min(...counts) : 0;
  }
  return (session.ends || []).filter((e) => (e.arrows || []).length > 0).length;
}

export function ScoringHubClient({ sessions = [], canManageRules = false }) {
  const activeSessions = sessions.filter((s) => s.status !== "completed");

  return (
    <div className="space-y-6">
      {/* Header & Kategori Menu Kotak */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <Badge variant="yellow" className="mb-2">
            Target Standar: 10 Ring PERPATRI
          </Badge>
          <h1 className="text-[22px] font-extrabold tracking-tight text-[#1d221e]">
            Menu Kategori Skoring
          </h1>
          <p className="mt-1 text-[13px] font-medium text-[#62675d]">
            Pilih mode skoring panahan yang ingin digunakan atau tinjau riwayat performa Anda.
          </p>
        </div>

        {canManageRules ? (
          <Link
            href="/dashboard/scoring/rules"
            className="inline-flex h-10 items-center gap-2 self-start rounded-[10px] border border-[#e7e6e0] bg-white px-3.5 text-[12px] font-bold text-[#1d221e] hover:bg-[#f7f6f3]"
          >
            <SlidersHorizontal className="h-4 w-4 text-[#62675d]" />
            Aturan Scoring (Admin/Pelatih)
          </Link>
        ) : null}
      </div>

      {/* 3 Pilihan Menu Kotak Berbentuk Icon */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {MENU_CATEGORIES.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.key}
              href={item.href}
              className={`group flex flex-col justify-between rounded-[18px] border border-[#e7e6e0] bg-white p-5 transition-all hover:-translate-y-0.5 hover:shadow-[0_12px_28px_rgba(29,34,30,0.08)] ${item.accent}`}
            >
              <div>
                <div
                  className={`flex h-14 w-14 items-center justify-center rounded-[14px] border transition-transform group-hover:scale-105 ${item.iconBg}`}
                >
                  <Icon className="h-7 w-7" />
                </div>
                <h3 className="mt-4 text-[17px] font-extrabold text-[#1d221e]">{item.title}</h3>
                <p className="mt-1.5 text-[12.5px] leading-relaxed text-[#62675d]">
                  {item.description}
                </p>
              </div>

              <div className="mt-5 flex items-center justify-between border-t border-[#f0efe9] pt-3.5 text-[12.5px] font-extrabold text-[#1d221e]">
                <span>{item.cta}</span>
                <ArrowRight className="h-4 w-4 text-[#62675d] transition-transform group-hover:translate-x-1 group-hover:text-[#1d221e]" />
              </div>
            </Link>
          );
        })}
      </div>

      {/* Sesi Sedang Berjalan (Jika Ada) */}
      {activeSessions.length > 0 ? (
        <Card className="border-[#ffda42]/70 bg-[#fffdf3]">
          <CardHeader className="pb-2">
            <CardTitle className="text-[16px]">Lanjutkan Sesi Berjalan</CardTitle>
            <CardDescription>
              Anda memiliki {activeSessions.length} sesi skoring yang belum diselesaikan.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {activeSessions.slice(0, 4).map((session) => (
              <Link
                key={session.id}
                href={`/dashboard/scoring/${session.id}`}
                className="flex items-center justify-between gap-3 rounded-[12px] border border-[#f2e29d] bg-white px-4 py-3 hover:border-[#ffda42] hover:shadow-sm"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge variant={session.scoringMode === "group" ? "orange" : "yellow"}>
                      {session.scoringMode === "group" ? "Skoring Bersama" : "Scoring Individu"}
                    </Badge>
                    <span className="text-[11px] font-bold text-[#62675d]">
                      {getSavedEndsCount(session)}/{session.plannedEnds} Rambahan
                    </span>
                  </div>
                  <p className="mt-1 truncate text-[14px] font-extrabold text-[#1d221e]">
                    {session.sessionTitle || session.ruleName}
                  </p>
                  <p className="text-[12px] font-medium text-[#62675d]">
                    {session.discipline} · {session.distanceMeters}m · {session.totalScore} poin
                  </p>
                </div>
                <span className="shrink-0 rounded-[9px] bg-[#ffda42] px-3 py-1.5 text-[12px] font-extrabold text-[#1d221e]">
                  Lanjut
                </span>
              </Link>
            ))}
          </CardContent>
        </Card>
      ) : null}

      {/* Daftar Sesi Terbaru */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-3">
          <div>
            <CardTitle className="text-[17px]">Sesi Skoring Terbaru</CardTitle>
            <CardDescription>
              Ringkasan sesi Scoring Individu & Skoring Bersama yang pernah dibuat.
            </CardDescription>
          </div>
          <Link
            href="/dashboard/scoring/history"
            className="text-[12px] font-extrabold text-[#1d221e] underline decoration-[#ffda42] decoration-2 underline-offset-4 hover:opacity-80"
          >
            Lihat Semua
          </Link>
        </CardHeader>
        <CardContent>
          {sessions.length === 0 ? (
            <div className="rounded-[12px] border border-dashed border-[#e7e6e0] bg-[#fafaf8] px-4 py-8 text-center">
              <p className="text-[14px] font-bold text-[#1d221e]">Belum ada sesi skoring</p>
              <p className="mt-1 text-[12.5px] text-[#62675d]">
                Klik kartu <strong>Scoring Individu</strong> atau <strong>Skoring Bersama</strong> di
                atas untuk menambahkan sesi baru.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[#f0efe9]">
              {sessions.slice(0, 6).map((session) => (
                <Link
                  key={session.id}
                  href={`/dashboard/scoring/${session.id}`}
                  className="flex flex-col gap-2 py-3.5 transition-colors hover:bg-[#fafaf8] sm:flex-row sm:items-center sm:justify-between sm:rounded-[10px] sm:px-2"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant={session.scoringMode === "group" ? "orange" : "yellow"}>
                        {session.scoringMode === "group" ? "Bersama" : "Individu"}
                      </Badge>
                      <Badge variant={session.status === "completed" ? "green" : "default"}>
                        {session.status === "completed" ? "Selesai" : "Berjalan"}
                      </Badge>
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#62675d]">
                        <Calendar className="h-3.5 w-3.5" />
                        {formatDateID(session.sessionDate)}
                      </span>
                    </div>
                    <p className="truncate text-[14px] font-extrabold text-[#1d221e]">
                      {session.sessionTitle || session.ruleName || "Sesi Skoring"}
                    </p>
                    <p className="text-[12px] font-medium text-[#62675d]">
                      {session.discipline} · Jarak {session.distanceMeters}m ·{" "}
                      {session.arrowsPerEnd} arrow × {session.plannedEnds} rambahan
                      {session.scoringMode === "group" && session.participants?.length
                        ? ` · ${session.participants.length} peserta`
                        : ""}
                    </p>
                  </div>

                  <div className="flex items-center gap-3 self-end sm:self-center">
                    <div className="text-right">
                      <p className="inline-flex items-center gap-1 text-[15px] font-extrabold text-[#1d221e]">
                        <Trophy className="h-4 w-4 text-[#e6a800]" />
                        {session.totalScore} poin
                      </p>
                      <p className="text-[11px] font-semibold text-[#62675d]">
                        {session.scoringMode === "group"
                          ? "Skor Tertinggi"
                          : `${session.xCount || 0} X · ${session.tenCount || 0} (10)`}
                      </p>
                    </div>
                    <ArrowRight className="h-4 w-4 text-[#62675d]" />
                  </div>
                </Link>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
