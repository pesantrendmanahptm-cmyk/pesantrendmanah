"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Plus, Target, Trash2, Users } from "lucide-react";
import { ARCHERY_DISCIPLINES, DEFAULT_ARCHERY_DISCIPLINE } from "@/lib/config/club";
import { ROLES } from "@/lib/permissions/constants";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";

const DISTANCE_PRESETS = [10, 15, 18, 20, 30, 40, 50, 70];
const ARROW_PRESETS = [3, 6, 8];
const END_PRESETS = [5, 6, 10, 12];

export function ScoringSessionSetupForm({ mode = "individual", actor, athletes = [] }) {
  const router = useRouter();
  const isGroup = mode === "group";
  const canPickAthlete = actor?.role === ROLES.SUPER_ADMIN || actor?.role === ROLES.COACH;

  const [sessionTitle, setSessionTitle] = useState("");
  const [distanceMeters, setDistanceMeters] = useState("18");
  const [arrowsPerEnd, setArrowsPerEnd] = useState("6");
  const [totalEnds, setTotalEnds] = useState("6");
  const [discipline, setDiscipline] = useState(DEFAULT_ARCHERY_DISCIPLINE);
  const [athleteId, setAthleteId] = useState("");
  const [participantNames, setParticipantNames] = useState([
    actor?.fullName || "Peserta 1",
    "",
  ]);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const numericArrowsPerEnd = Math.max(0, Number(arrowsPerEnd) || 0);
  const numericTotalEnds = Math.max(0, Number(totalEnds) || 0);
  const totalArrows = numericArrowsPerEnd * numericTotalEnds;

  function handleParticipantChange(index, value) {
    setParticipantNames((prev) => prev.map((item, idx) => (idx === index ? value : item)));
  }

  function addParticipantField() {
    if (participantNames.length >= 20) return;
    setParticipantNames((prev) => [...prev, ""]);
  }

  function removeParticipantField(index) {
    if (participantNames.length <= 2) return;
    setParticipantNames((prev) => prev.filter((_, idx) => idx !== index));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setErrorMsg("");

    const trimmedTitle = sessionTitle.trim();
    const trimmedDiscipline = discipline.trim();
    const dist = Number(distanceMeters);
    const ape = Number(arrowsPerEnd);
    const ends = Number(totalEnds);

    if (trimmedTitle.length < 2) {
      setErrorMsg("Mohon tulis Judul Sesi terlebih dahulu (minimal 2 karakter).");
      return;
    }
    if (!Number.isInteger(dist) || dist < 5 || dist > 120) {
      setErrorMsg("Jarak tembakan harus antara 5 sampai 120 meter.");
      return;
    }
    if (!Number.isInteger(ape) || ape < 1 || ape > 12) {
      setErrorMsg("Jumlah arrow per rambahan harus antara 1 sampai 12 anak panah.");
      return;
    }
    if (!Number.isInteger(ends) || ends < 1 || ends > 24) {
      setErrorMsg("Total rambahan harus antara 1 sampai 24 rambahan.");
      return;
    }
    if (trimmedDiscipline.length < 2) {
      setErrorMsg("Kategori busur wajib diisi.");
      return;
    }

    const cleanParticipants = participantNames.map((n) => n.trim()).filter(Boolean);
    if (isGroup && cleanParticipants.length < 2) {
      setErrorMsg("Skoring Bersama minimal diikuti oleh 2 nama pemanah.");
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch("/api/scoring/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          scoringMode: isGroup ? "group" : "individual",
          sessionTitle: trimmedTitle,
          distanceMeters: dist,
          arrowsPerEnd: ape,
          totalEnds: ends,
          discipline: trimmedDiscipline,
          targetFace: "Perpatri_10ring",
          athleteId: canPickAthlete && athleteId ? athleteId : undefined,
          participantNames: isGroup ? cleanParticipants : undefined,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        setErrorMsg(data.error || "Gagal membuat sesi skoring baru.");
        setSubmitting(false);
        return;
      }

      router.push(`/dashboard/scoring/${data.session.id}`);
      router.refresh();
    } catch {
      setErrorMsg("Terjadi kesalahan jaringan saat membuat sesi.");
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-[780px] space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/dashboard/scoring"
          className="inline-flex items-center gap-2 text-[13px] font-bold text-[#62675d] hover:text-[#1d221e]"
        >
          <ArrowLeft className="h-4 w-4" />
          Kembali ke Menu Skoring
        </Link>

        <Badge variant="yellow">Target Face: 10 Ring PERPATRI</Badge>
      </div>

      <Card>
        <CardHeader className="border-b border-[#f0efe9]">
          <div className="flex items-center gap-3">
            <div
              className={`flex h-11 w-11 items-center justify-center rounded-[12px] border ${
                isGroup
                  ? "border-[#f5cbb0] bg-[#fce8db] text-[#b54814]"
                  : "border-[#f4df89] bg-[#fff4c5] text-[#1d221e]"
              }`}
            >
              {isGroup ? <Users className="h-5 w-5" /> : <Target className="h-5 w-5" />}
            </div>
            <div>
              <CardTitle>
                Tambah Sesi Baru — {isGroup ? "Skoring Bersama" : "Scoring Individu"}
              </CardTitle>
              <CardDescription>
                {isGroup
                  ? "Atur detail sesi latihan dan masukkan nama peserta yang ikut skoring bersama."
                  : "Isi detail sesi latihan pribadi sebelum masuk ke rekap dan input skor."}
              </CardDescription>
            </div>
          </div>
        </CardHeader>

        <CardContent className="pt-5">
          <form onSubmit={handleSubmit} className="space-y-5">
            {errorMsg ? (
              <div className="rounded-[10px] border border-[#f5ccc9] bg-[#fbe9e8] px-4 py-3 text-[13px] font-bold text-[#a83332]">
                {errorMsg}
              </div>
            ) : null}

            {/* 1. Judul Sesi */}
            <div>
              <label
                htmlFor="sessionTitle"
                className="mb-1.5 block text-[13px] font-extrabold text-[#1d221e]"
              >
                Judul Sesi
              </label>
              <Input
                id="sessionTitle"
                value={sessionTitle}
                onChange={(e) => setSessionTitle(e.target.value)}
                placeholder={
                  isGroup
                    ? "Misal: Latber Akhir Pekan Kelompok 1"
                    : "Misal: Latihan Rutin Pagi Jarak 18m"
                }
                required
              />
            </div>

            {/* 2. Jarak Tembakan */}
            <div>
              <label
                htmlFor="distanceMeters"
                className="mb-1.5 block text-[13px] font-extrabold text-[#1d221e]"
              >
                Jarak Tembakan (Meter)
              </label>
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <Input
                  id="distanceMeters"
                  type="number"
                  min={5}
                  max={120}
                  value={distanceMeters}
                  onChange={(e) => setDistanceMeters(e.target.value)}
                  className="sm:max-w-[160px]"
                  required
                />
                <div className="flex flex-wrap gap-1.5">
                  {DISTANCE_PRESETS.map((dist) => (
                    <button
                      key={dist}
                      type="button"
                      onClick={() => setDistanceMeters(String(dist))}
                      className={`rounded-[8px] border px-2.5 py-1.5 text-[12px] font-bold transition-colors cursor-pointer ${
                        Number(distanceMeters) === dist
                          ? "border-[#ffda42] bg-[#ffda42] text-[#1d221e]"
                          : "border-[#e7e6e0] bg-[#f6f5f2] text-[#62675d] hover:text-[#1d221e]"
                      }`}
                    >
                      {dist}m
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* 3 & 4. Arrow per Rambahan & Total Rambahan + Kalkulasi Total Arrow */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="arrowsPerEnd"
                  className="mb-1.5 block text-[13px] font-extrabold text-[#1d221e]"
                >
                  Arrow per Rambahan
                </label>
                <Input
                  id="arrowsPerEnd"
                  type="number"
                  min={1}
                  max={12}
                  value={arrowsPerEnd}
                  onChange={(e) => setArrowsPerEnd(e.target.value)}
                  required
                />
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {ARROW_PRESETS.map((cnt) => (
                    <button
                      key={cnt}
                      type="button"
                      onClick={() => setArrowsPerEnd(String(cnt))}
                      className={`rounded-[8px] border px-2.5 py-1 text-[11.5px] font-bold transition-colors cursor-pointer ${
                        Number(arrowsPerEnd) === cnt
                          ? "border-[#ffda42] bg-[#ffda42] text-[#1d221e]"
                          : "border-[#e7e6e0] bg-[#f6f5f2] text-[#62675d]"
                      }`}
                    >
                      {cnt} Arrow
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label
                  htmlFor="totalEnds"
                  className="mb-1.5 block text-[13px] font-extrabold text-[#1d221e]"
                >
                  Total Rambahan
                </label>
                <Input
                  id="totalEnds"
                  type="number"
                  min={1}
                  max={24}
                  value={totalEnds}
                  onChange={(e) => setTotalEnds(e.target.value)}
                  required
                />
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {END_PRESETS.map((ends) => (
                    <button
                      key={ends}
                      type="button"
                      onClick={() => setTotalEnds(String(ends))}
                      className={`rounded-[8px] border px-2.5 py-1 text-[11.5px] font-bold transition-colors cursor-pointer ${
                        Number(totalEnds) === ends
                          ? "border-[#ffda42] bg-[#ffda42] text-[#1d221e]"
                          : "border-[#e7e6e0] bg-[#f6f5f2] text-[#62675d]"
                      }`}
                    >
                      {ends} Rambahan
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Info Total Arrow Otomatis */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-[12px] border border-[#f2e29d] bg-[#fffdf3] px-4 py-3">
              <span className="text-[12.5px] font-bold text-[#6b5111]">
                Total Arrow Keseluruhan (Otomatis)
              </span>
              <span className="text-[15px] font-extrabold text-[#1d221e]">
                {totalArrows} Anak Panah ({numericArrowsPerEnd} × {numericTotalEnds} Rambahan)
              </span>
            </div>

            {/* 5. Kategori Busur */}
            <div>
              <label
                htmlFor="discipline"
                className="mb-1.5 block text-[13px] font-extrabold text-[#1d221e]"
              >
                Kategori Busur
              </label>
              <Select
                id="discipline"
                value={discipline}
                onChange={(e) => setDiscipline(e.target.value)}
                required
              >
                {ARCHERY_DISCIPLINES.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </Select>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {ARCHERY_DISCIPLINES.map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => setDiscipline(item)}
                    className={`rounded-[8px] border px-2.5 py-1 text-[12px] font-bold transition-colors cursor-pointer ${
                      discipline.toLowerCase() === item.toLowerCase()
                        ? "border-[#1d221e] bg-[#1d221e] text-[#ffda42]"
                        : "border-[#e7e6e0] bg-[#f6f5f2] text-[#62675d] hover:text-[#1d221e]"
                    }`}
                  >
                    {item}
                  </button>
                ))}
              </div>
            </div>

            {/* Opsional: Pilih Atlet (Khusus Super Admin / Pelatih) */}
            {canPickAthlete && athletes.length > 0 && !isGroup ? (
              <div>
                <label
                  htmlFor="athleteId"
                  className="mb-1.5 block text-[13px] font-extrabold text-[#1d221e]"
                >
                  Atlet Binaan (Opsional untuk Pelatih / Admin)
                </label>
                <Select
                  id="athleteId"
                  value={athleteId}
                  onChange={(e) => setAthleteId(e.target.value)}
                >
                  <option value="">Sesi Pribadi / Catat Atas Nama Sendiri</option>
                  {athletes.map((ath) => (
                    <option key={ath.id} value={ath.id}>
                      {ath.fullName} ({ath.primaryDiscipline})
                    </option>
                  ))}
                </Select>
              </div>
            ) : null}

            {/* 6. Daftar Peserta (Khusus Skoring Bersama) */}
            {isGroup ? (
              <div className="space-y-3 rounded-[14px] border border-[#e7e6e0] bg-[#fafaf8] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-[13px] font-extrabold text-[#1d221e]">
                      Daftar Peserta Skoring Bersama
                    </p>
                    <p className="text-[11.5px] text-[#62675d]">
                      Masukkan minimal 2 nama pemanah yang ikut menembak pada sesi ini.
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={addParticipantField}
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Tambah Peserta
                  </Button>
                </div>

                <div className="space-y-2.5">
                  {participantNames.map((name, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[9px] bg-[#1d221e] text-[12px] font-extrabold text-[#ffda42]">
                        {idx + 1}
                      </span>
                      <Input
                        value={name}
                        onChange={(e) => handleParticipantChange(idx, e.target.value)}
                        placeholder={`Nama pemanah ke-${idx + 1}`}
                        required={idx < 2}
                      />
                      {participantNames.length > 2 ? (
                        <button
                          type="button"
                          onClick={() => removeParticipantField(idx)}
                          aria-label={`Hapus peserta ke-${idx + 1}`}
                          className="flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-[9px] border border-[#f5ccc9] bg-[#fbe9e8] text-[#a83332] hover:bg-[#f7d8d6] cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      ) : null}
                    </div>
                  ))}
                </div>
              </div>
            ) : null}

            {/* Tombol Masuk */}
            <div className="flex items-center justify-end gap-3 border-t border-[#f0efe9] pt-4">
              <Link
                href="/dashboard/scoring"
                className="inline-flex h-11 items-center rounded-[10px] border border-[#e7e6e0] bg-white px-4 text-[13px] font-bold text-[#62675d] hover:text-[#1d221e]"
              >
                Batal
              </Link>
              <Button type="submit" size="lg" disabled={submitting} className="min-w-[150px]">
                {submitting ? "Membuat Sesi..." : "Masuk"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
