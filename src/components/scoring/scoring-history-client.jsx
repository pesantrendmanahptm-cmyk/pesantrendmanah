"use client";

import { useState } from "react";
import Link from "next/link";
import { ARCHERY_DISCIPLINES } from "@/schemas/member";
import { formatDateID, formatStatusLabelID } from "@/lib/utils/formatters";
import { Input, Select } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { WeeklyPerformanceChart } from "@/components/charts/weekly-performance-chart";

export function ScoringHistoryClient({
  initialSessions,
  leaderboard = [],
  canViewLeaderboard = true,
}) {
  const [athleteFilter, setAthleteFilter] = useState("");
  const [disciplineFilter, setDisciplineFilter] = useState("");
  const [activityFilter, setActivityFilter] = useState("");
  const [dateFilter, setDateFilter] = useState("");

  const filtered = initialSessions.filter((s) => {
    if (
      athleteFilter &&
      !s.athleteName.toLowerCase().includes(athleteFilter.trim().toLowerCase())
    ) {
      return false;
    }
    if (disciplineFilter && !s.discipline.includes(disciplineFilter)) return false;
    if (activityFilter && s.activityType !== activityFilter) return false;
    if (dateFilter && s.sessionDate !== dateFilter) return false;
    return true;
  });

  const totalScoreSum = filtered.reduce((sum, s) => sum + s.totalScore, 0);
  const avgSessionScore =
    filtered.length > 0 ? Math.round(totalScoreSum / filtered.length) : 0;

  const chartSeries = [...filtered]
    .reverse()
    .map((s) => ({
      label: `${s.athleteName.split(" ")[0]} (${formatDateID(s.sessionDate)})`,
      score: s.totalScore,
    }));

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <p className="text-[11px] font-extrabold uppercase tracking-wide text-[#b54814]">
            ANALITIK & KLASEMEN PANAHAN
          </p>
          <h1 className="text-[28px] font-extrabold text-[#1d221e] sm:text-[34px]">
            Riwayat Scoring & Leaderboard
          </h1>
          <p className="text-[13px] font-medium text-[#62675d]">
            Pantau catatan nilai, rata-rata panah, perbandingan hasil latihan, dan papan peringkat.
          </p>
        </div>
        <Link
          href="/dashboard/scoring"
          className="inline-flex h-10 items-center justify-center rounded-[10px] bg-[#ffda42] px-4 text-[13px] font-extrabold text-[#1d221e]"
        >
          + Sesi Scoring Baru
        </Link>
      </div>

      {/* Ringkasan Statistik */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-[16px] border border-[#e7e6e0] bg-white p-4">
          <p className="text-[11px] font-extrabold text-[#62675d]">TOTAL SESI TERFILTER</p>
          <p className="mt-1 text-[28px] font-extrabold text-[#1d221e]">{filtered.length}</p>
        </div>
        <div className="rounded-[16px] border border-[#e7e6e0] bg-white p-4">
          <p className="text-[11px] font-extrabold text-[#62675d]">RATA-RATA SKOR SESI</p>
          <p className="mt-1 text-[28px] font-extrabold text-[#b54814]">{avgSessionScore}</p>
        </div>
        <div className="rounded-[16px] border border-[#e7e6e0] bg-white p-4">
          <p className="text-[11px] font-extrabold text-[#62675d]">SKOR TERTINGGI</p>
          <p className="mt-1 text-[28px] font-extrabold text-[#226247]">
            {filtered.length > 0 ? Math.max(...filtered.map((s) => s.totalScore)) : 0}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="rounded-[16px] border border-[#e7e6e0] bg-white p-4 lg:col-span-7">
          <h2 className="mb-2 text-[17px] font-extrabold text-[#1d221e]">
            Grafik Perbandingan Skor
          </h2>
          <WeeklyPerformanceChart
            data={chartSeries}
            dataKey="score"
            xKey="label"
            domain={[0, "auto"]}
            height={220}
          />
        </div>

        <div className="rounded-[16px] border border-[#e7e6e0] bg-white p-4 lg:col-span-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-[17px] font-extrabold text-[#1d221e]">
              {canViewLeaderboard ? "Leaderboard Klub" : "Papan Peringkat Resmi Klub"}
            </h2>
            <Badge variant="yellow">{canViewLeaderboard ? "TERTINGGI" : "KHUSUS ANGGOTA"}</Badge>
          </div>
          {canViewLeaderboard ? (
            <div className="flex flex-col gap-2">
              {leaderboard.map((row, idx) => (
                <div
                  key={row.athleteId}
                  className={`flex items-center justify-between rounded-[10px] px-3 py-2.5 ${
                    idx === 0 ? "bg-[#fff8d9]" : "bg-[#f6f5f2]"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span className="text-[15px] font-extrabold text-[#825500]">
                      {row.rankLabel}
                    </span>
                    <div>
                      <p className="text-[13px] font-bold text-[#1d221e]">{row.athleteName}</p>
                      <p className="text-[11px] text-[#62675d]">
                        {row.discipline} · X:{row.xCount} · 10:{row.tenCount}
                      </p>
                    </div>
                  </div>
                  <span className="text-[14px] font-extrabold text-[#1d221e]">
                    {row.totalScore} poin
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div className="flex flex-col gap-3 rounded-[12px] border border-[#ffda42] bg-[#fffdf2] p-4">
              <p className="text-[13px] font-bold text-[#1d221e]">
                Skor uji coba Anda tersimpan terpisah dari klasemen resmi klub.
              </p>
              <p className="text-[12px] leading-relaxed text-[#62675d]">
                Untuk masuk ke papan peringkat resmi anggota dan mengikuti evaluasi pelatih,
                ajukan pendaftaran menjadi Anggota PesanTrendManah.
              </p>
              <Link
                href="/dashboard/membership"
                className="inline-flex h-9 items-center justify-center rounded-[9px] bg-[#ffda42] px-3 text-[12px] font-extrabold text-[#1d221e]"
              >
                Ajukan Jadi Anggota →
              </Link>
            </div>
          )}
        </div>
      </div>

      {/* Filter & Tabel Riwayat */}
      <div className="rounded-[16px] border border-[#e7e6e0] bg-white p-4">
        <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-4">
          <Input
            placeholder="Filter nama atlet..."
            value={athleteFilter}
            onChange={(e) => setAthleteFilter(e.target.value)}
          />
          <Select
            value={disciplineFilter}
            onChange={(e) => setDisciplineFilter(e.target.value)}
          >
            <option value="">Semua Disiplin</option>
            {ARCHERY_DISCIPLINES.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </Select>
          <Select
            value={activityFilter}
            onChange={(e) => setActivityFilter(e.target.value)}
          >
            <option value="">Semua Kegiatan</option>
            <option value="training">Latihan</option>
            <option value="latber">Latber</option>
            <option value="competition">Kompetisi</option>
          </Select>
          <Input
            type="date"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
          />
        </div>

        <div className="flex flex-col gap-2">
          {filtered.map((s) => (
            <Link
              key={s.id}
              href={`/dashboard/scoring/${s.id}`}
              className="flex flex-col justify-between gap-2 rounded-[10px] bg-[#f6f5f2] px-3.5 py-3 hover:bg-[#efede6] sm:flex-row sm:items-center"
            >
              <div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <Badge variant={s.scoringMode === "group" ? "orange" : "yellow"}>
                    {s.scoringMode === "group" ? "Bersama" : "Individu"}
                  </Badge>
                  <p className="text-[13px] font-bold text-[#1d221e]">
                    {s.sessionTitle || `${s.athleteName} · ${s.discipline}`} ({s.distanceMeters}m)
                  </p>
                </div>
                <p className="mt-0.5 text-[11px] text-[#62675d]">
                  {s.athleteName} · {s.discipline} · {formatDateID(s.sessionDate)} · Rata-rata{" "}
                  {s.averageArrow} / panah
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[15px] font-extrabold text-[#1d221e]">
                  {s.totalScore} poin
                </span>
                <Badge variant={s.accountScope === "guest_trial" ? "default" : "green"}>
                  {s.accountScope === "guest_trial" ? "Skor Masa Tamu" : "Skor Klub"}
                </Badge>
                <Badge variant={s.status === "verified" ? "green" : "yellow"}>
                  {formatStatusLabelID(s.status)}
                </Badge>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
