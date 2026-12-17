"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Edit3,
  RotateCcw,
  Save,
  Target,
  Trash2,
  Trophy,
  Users,
} from "lucide-react";
import { PERMISSIONS } from "@/lib/permissions/constants";
import { hasPermission } from "@/lib/permissions/matrix";
import {
  buildEffectiveRule,
  evaluateTargetTap,
  resolveArrowValue,
} from "@/features/scoring/engine";
import { formatDateID } from "@/lib/utils/formatters";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/input";
import { getTargetFaceLabel, InteractiveArcheryTarget } from "./interactive-target";
import { ScoringProgressChart } from "@/components/charts/scoring-progress-chart";

const ALL_KEYPAD_LABELS = ["X", "10", "9", "8", "7", "6", "5", "4", "3", "2", "1", "M"];

function getArrowStyleClass(label, targetFace = "Perpatri_10ring") {
  const isPerpatri =
    targetFace === "Perpatri_10ring" ||
    (!targetFace?.startsWith("WA_") && targetFace !== "Field_Target");

  if (label === "X" || label === "10" || label === "9") {
    return "bg-[#fff200] text-[#111312] border-[#e5d400] hover:bg-[#f2e500]";
  }
  if (label === "8" || label === "7") {
    return isPerpatri
      ? "bg-[#111312] text-white border-[#111312] hover:bg-[#272a28]"
      : "bg-[#e61e2a] text-white border-[#c81822] hover:bg-[#d11924]";
  }
  if (label === "6" || label === "5") {
    return isPerpatri
      ? "bg-[#e61e2a] text-white border-[#c81822] hover:bg-[#d11924]"
      : "bg-[#00a6eb] text-[#0f172a] border-[#008ec9] hover:bg-[#0096d6]";
  }
  if (label === "4" || label === "3") {
    return isPerpatri
      ? "bg-white text-[#171717] border-[#d4d4d4] hover:bg-[#f6f5f2]"
      : "bg-[#111312] text-white border-[#111312] hover:bg-[#272a28]";
  }
  if (label === "2" || label === "1") {
    return isPerpatri
      ? "bg-[#00a6eb] text-[#0f172a] border-[#008ec9] hover:bg-[#0096d6]"
      : "bg-white text-[#171717] border-[#d4d4d4] hover:bg-[#f6f5f2]";
  }
  return "bg-[#f0efe9] text-[#62675d] border-[#dcdbd4] hover:bg-[#e5e4dc]";
}

function computeSavedEndsCount(session) {
  if (!session) return 0;
  if (session.scoringMode === "group" && session.participants?.length) {
    const counts = session.participants.map(
      (p) => (p.ends || []).filter((e) => (e.arrows || []).length > 0).length
    );
    return counts.length > 0 ? Math.min(...counts) : 0;
  }
  return (session.ends || []).filter((e) => (e.arrows || []).length > 0).length;
}

function buildDraftMapForEnd(session, endNumber) {
  const participants = session?.participants || [];
  const rule = buildEffectiveRule(session?.rule || session || {});
  const nextMap = {};

  for (const p of participants) {
    const key = p.id || "primary";
    const existingEnd = (p.ends || []).find((e) => e.endNumber === endNumber);
    nextMap[key] = (existingEnd?.arrows || []).map((a, idx) => {
      const resolved = resolveArrowValue({ label: a.label, rule });
      return {
        arrowNumber: idx + 1,
        label: resolved.label,
        numericValue: resolved.numericValue,
        isX: resolved.isX,
        isMiss: resolved.isMiss,
        inputMethod: a.inputMethod || "button",
        coordX: a.coordX ?? null,
        coordY: a.coordY ?? null,
      };
    });
  }
  return nextMap;
}

export function ScoringWorkspaceClient({ actor, initialSession }) {
  const router = useRouter();
  const [session, setSession] = useState(initialSession);

  const initialSavedEnds = computeSavedEndsCount(initialSession);
  const [viewMode, setViewMode] = useState(
    initialSavedEnds === 0 && initialSession?.status !== "completed" ? "recap" : "progress"
  );
  const [activeEndNumber, setActiveEndNumber] = useState(
    Math.min(initialSession?.plannedEnds || 6, initialSavedEnds + 1)
  );
  const [activeParticipantKey, setActiveParticipantKey] = useState(
    initialSession?.participants?.[0]?.id || "primary"
  );
  const [draftByParticipant, setDraftByParticipant] = useState(() =>
    buildDraftMapForEnd(initialSession, Math.min(initialSession?.plannedEnds || 6, initialSavedEnds + 1))
  );
  const [editingSlotIndex, setEditingSlotIndex] = useState(null);

  const [busy, setBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [statusMessage, setStatusMessage] = useState("");
  const [evaluationText, setEvaluationText] = useState(initialSession?.coachEvaluation || "");

  const effectiveRule = useMemo(
    () => buildEffectiveRule(session?.rule || session || {}),
    [session]
  );

  const isGroup = session?.scoringMode === "group";
  const plannedEnds = Number(session?.plannedEnds || effectiveRule.totalEnds || 6);
  const arrowsPerEnd = Number(session?.arrowsPerEnd || effectiveRule.arrowsPerEnd || 6);
  const targetFace = session?.targetFace || effectiveRule.targetFace || "Perpatri_10ring";
  const isCompleted = session?.status === "completed";
  const canEvaluate = hasPermission(actor?.role, PERMISSIONS.SCORING_SESSION_EVALUATE);

  const participants = useMemo(() => session?.participants || [], [session]);
  const savedEndsCount = useMemo(() => computeSavedEndsCount(session), [session]);
  const allPlannedEndsFilled = savedEndsCount >= plannedEnds;

  const allowedKeypadButtons = useMemo(() => {
    const allowedSet = new Set(effectiveRule.ringValues || ALL_KEYPAD_LABELS);
    return ALL_KEYPAD_LABELS.filter((lbl) => lbl === "M" || allowedSet.has(lbl));
  }, [effectiveRule]);

  const currentParticipant = useMemo(() => {
    return (
      participants.find((p) => (p.id || "primary") === activeParticipantKey) ||
      participants[0] || { id: null, participantName: session?.athleteName || "Peserta" }
    );
  }, [participants, activeParticipantKey, session]);

  const currentParticipantKey = currentParticipant.id || "primary";
  const currentDraftArrows = draftByParticipant[currentParticipantKey] || [];
  const currentDraftTotal = currentDraftArrows.reduce((sum, a) => sum + Number(a.numericValue || 0), 0);

  const rankedParticipants = useMemo(() => {
    return [...participants].sort((a, b) => {
      if (Number(b.totalScore || 0) !== Number(a.totalScore || 0)) {
        return Number(b.totalScore || 0) - Number(a.totalScore || 0);
      }
      if (Number(b.xCount || 0) !== Number(a.xCount || 0)) {
        return Number(b.xCount || 0) - Number(a.xCount || 0);
      }
      return Number(b.tenCount || 0) - Number(a.tenCount || 0);
    });
  }, [participants]);

  function openInputForEnd(targetEndNumber) {
    const clamped = Math.max(1, Math.min(plannedEnds, targetEndNumber));
    setActiveEndNumber(clamped);
    setDraftByParticipant(buildDraftMapForEnd(session, clamped));
    setActiveParticipantKey(participants[0]?.id || "primary");
    setEditingSlotIndex(null);
    setErrorMessage("");
    setStatusMessage("");
    setViewMode("input");
  }

  function handleAddOrReplaceArrow({ inputMethod, label, coordX = null, coordY = null }) {
    if (isCompleted || busy) return;
    setErrorMessage("");

    let resolved;
    if (inputMethod === "target_tap" && coordX !== null && coordY !== null) {
      resolved = evaluateTargetTap({ coordX, coordY, rule: effectiveRule });
    } else {
      resolved = resolveArrowValue({ label, rule: effectiveRule });
    }

    const newArrow = {
      label: resolved.label,
      numericValue: resolved.numericValue,
      isX: resolved.isX,
      isMiss: resolved.isMiss,
      inputMethod: inputMethod || "button",
      coordX,
      coordY,
    };

    setDraftByParticipant((prev) => {
      const existing = [...(prev[currentParticipantKey] || [])];
      if (editingSlotIndex !== null && editingSlotIndex >= 0 && editingSlotIndex < existing.length) {
        existing[editingSlotIndex] = { ...newArrow, arrowNumber: editingSlotIndex + 1 };
      } else {
        if (existing.length >= arrowsPerEnd) return prev;
        existing.push({ ...newArrow, arrowNumber: existing.length + 1 });
      }
      return {
        ...prev,
        [currentParticipantKey]: existing,
      };
    });

    if (editingSlotIndex !== null) {
      setEditingSlotIndex(null);
    }
  }

  function handleUndoArrow() {
    if (isCompleted || busy) return;
    setEditingSlotIndex(null);
    setDraftByParticipant((prev) => {
      const existing = [...(prev[currentParticipantKey] || [])];
      if (existing.length === 0) return prev;
      existing.pop();
      return { ...prev, [currentParticipantKey]: existing };
    });
  }

  function handleClearCurrentEnd() {
    if (isCompleted || busy) return;
    setEditingSlotIndex(null);
    setDraftByParticipant((prev) => ({
      ...prev,
      [currentParticipantKey]: [],
    }));
  }

  async function handleSaveCurrentEnd() {
    if (!session || isCompleted || busy) return;
    setErrorMessage("");
    setStatusMessage("");

    if (isGroup) {
      for (const p of participants) {
        const key = p.id || "primary";
        const arrows = draftByParticipant[key] || [];
        if (arrows.length < arrowsPerEnd) {
          setActiveParticipantKey(key);
          setErrorMessage(
            `Skor ${p.participantName} untuk Rambahan ke-${activeEndNumber} baru ${arrows.length}/${arrowsPerEnd} panah. Lengkapi semua peserta terlebih dahulu.`
          );
          return;
        }
      }
    } else if (currentDraftArrows.length < arrowsPerEnd) {
      setErrorMessage(
        `Masukkan ${arrowsPerEnd} panah terlebih dahulu sebelum menyimpan Rambahan ke-${activeEndNumber}.`
      );
      return;
    }

    setBusy(true);
    try {
      const bodyPayload = isGroup
        ? {
            action: "save_end",
            endNumber: activeEndNumber,
            participantsEnds: participants.map((p) => {
              const key = p.id || "primary";
              return {
                participantId: p.id,
                arrows: (draftByParticipant[key] || []).map((a) => ({
                  inputMethod: a.inputMethod,
                  label: a.label,
                  coordX: a.coordX,
                  coordY: a.coordY,
                })),
              };
            }),
          }
        : {
            action: "save_end",
            endNumber: activeEndNumber,
            participantId: currentParticipant.id || undefined,
            arrows: currentDraftArrows.map((a) => ({
              inputMethod: a.inputMethod,
              label: a.label,
              coordX: a.coordX,
              coordY: a.coordY,
            })),
          };

      const res = await fetch(`/api/scoring/sessions/${session.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(bodyPayload),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMessage(data.error || "Gagal menyimpan skor rambahan.");
        return;
      }

      setSession(data.session);
      setStatusMessage(`✓ Rambahan ke-${activeEndNumber} berhasil disimpan.`);
      setViewMode("progress");
      router.refresh();
    } catch {
      setErrorMessage("Terjadi kesalahan jaringan saat menyimpan rambahan.");
    } finally {
      setBusy(false);
    }
  }

  async function handleCompleteSession() {
    if (!session || isCompleted || busy) return;
    setBusy(true);
    setErrorMessage("");
    setStatusMessage("");
    try {
      const res = await fetch(`/api/scoring/sessions/${session.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "complete" }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMessage(data.error || "Gagal menyelesaikan sesi skoring.");
        return;
      }
      setSession(data.session);
      setStatusMessage("✓ Sesi skoring telah diselesaikan dan disimpan permanen.");
      setViewMode("progress");
      router.refresh();
    } catch {
      setErrorMessage("Terjadi kesalahan jaringan saat menyelesaikan sesi.");
    } finally {
      setBusy(false);
    }
  }

  async function handleEvaluateSession(verify = false) {
    if (!session || busy) return;
    setBusy(true);
    setErrorMessage("");
    setStatusMessage("");
    try {
      const res = await fetch(`/api/scoring/sessions/${session.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "evaluate",
          coachEvaluation: evaluationText,
          verify,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMessage(data.error || "Gagal menyimpan evaluasi.");
        return;
      }
      setSession(data.session);
      setStatusMessage(verify ? "✓ Sesi diverifikasi" : "✓ Evaluasi disimpan");
    } finally {
      setBusy(false);
    }
  }

  if (!session) {
    return (
      <Card>
        <CardContent className="py-10 text-center">
          <p className="text-[14px] font-bold text-[#1d221e]">Sesi skoring tidak ditemukan.</p>
          <Link
            href="/dashboard/scoring"
            className="mt-4 inline-flex h-10 items-center rounded-[10px] bg-[#ffda42] px-4 text-[13px] font-extrabold text-[#1d221e]"
          >
            Kembali ke Menu Skoring
          </Link>
        </CardContent>
      </Card>
    );
  }

  const nextPendingEnd = Math.min(plannedEnds, savedEndsCount + 1);
  const allParticipantsReady = isGroup
    ? participants.every((p) => (draftByParticipant[p.id || "primary"] || []).length === arrowsPerEnd)
    : currentDraftArrows.length === arrowsPerEnd;

  return (
    <div className="space-y-5">
      {/* Navigasi Atas & Info Sesi Singkat */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/dashboard/scoring"
          className="inline-flex items-center gap-2 text-[13px] font-bold text-[#62675d] hover:text-[#1d221e]"
        >
          <ArrowLeft className="h-4 w-4" />
          Menu Skoring
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={isGroup ? "orange" : "yellow"}>
            {isGroup ? "Skoring Bersama" : "Scoring Individu"}
          </Badge>
          <Badge variant={isCompleted ? "green" : "default"}>
            {isCompleted ? "Selesai & Tersimpan" : `Berjalan (${savedEndsCount}/${plannedEnds} Rambahan)`}
          </Badge>
          <Badge variant="dark">{getTargetFaceLabel(targetFace)}</Badge>
        </div>
      </div>

      {/* Pesan Error / Sukses */}
      {errorMessage ? (
        <div className="rounded-[12px] border border-[#f5ccc9] bg-[#fbe9e8] px-4 py-3 text-[13px] font-bold text-[#a83332]">
          {errorMessage}
        </div>
      ) : null}
      {statusMessage ? (
        <div className="rounded-[12px] border border-[#c4e2c9] bg-[#e7f3e9] px-4 py-3 text-[13px] font-bold text-[#226247]">
          {statusMessage}
        </div>
      ) : null}

      {/* ===================================================================== */}
      {/* STEP 1: RECAP KONFIGURASI SESI + TOMBOL INPUT SKOR                    */}
      {/* ===================================================================== */}
      {viewMode === "recap" ? (
        <Card className="mx-auto max-w-[780px]">
          <CardHeader className="border-b border-[#f0efe9]">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-[12px] border border-[#f4df89] bg-[#fff4c5] text-[#1d221e]">
                {isGroup ? <Users className="h-5 w-5" /> : <Target className="h-5 w-5" />}
              </div>
              <div>
                <CardTitle>Rekap Konfigurasi Sesi</CardTitle>
                <CardDescription>
                  Periksa kembali pilihan sesi Anda sebelum memulai input skor rambahan ke-1.
                </CardDescription>
              </div>
            </div>
          </CardHeader>

          <CardContent className="space-y-5 pt-5">
            <div className="rounded-[14px] border border-[#e7e6e0] bg-[#fafaf8] p-4">
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#62675d]">
                Judul Sesi
              </p>
              <p className="mt-1 text-[20px] font-extrabold text-[#1d221e]">
                {session.sessionTitle}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <div className="rounded-[12px] border border-[#e7e6e0] bg-white p-3.5">
                <p className="text-[11px] font-bold text-[#62675d]">Jarak Tembakan</p>
                <p className="mt-1 text-[16px] font-extrabold text-[#1d221e]">
                  {session.distanceMeters} Meter
                </p>
              </div>
              <div className="rounded-[12px] border border-[#e7e6e0] bg-white p-3.5">
                <p className="text-[11px] font-bold text-[#62675d]">Arrow per Rambahan</p>
                <p className="mt-1 text-[16px] font-extrabold text-[#1d221e]">
                  {arrowsPerEnd} Arrow
                </p>
              </div>
              <div className="rounded-[12px] border border-[#e7e6e0] bg-white p-3.5">
                <p className="text-[11px] font-bold text-[#62675d]">Total Rambahan</p>
                <p className="mt-1 text-[16px] font-extrabold text-[#1d221e]">
                  {plannedEnds} Rambahan
                </p>
              </div>
              <div className="rounded-[12px] border border-[#e7e6e0] bg-white p-3.5">
                <p className="text-[11px] font-bold text-[#62675d]">Total Arrow</p>
                <p className="mt-1 text-[16px] font-extrabold text-[#1d221e]">
                  {arrowsPerEnd * plannedEnds} Panah
                </p>
              </div>
              <div className="rounded-[12px] border border-[#e7e6e0] bg-white p-3.5">
                <p className="text-[11px] font-bold text-[#62675d]">Kategori Busur</p>
                <p className="mt-1 text-[16px] font-extrabold text-[#1d221e]">
                  {session.discipline}
                </p>
              </div>
              <div className="rounded-[12px] border border-[#e7e6e0] bg-white p-3.5">
                <p className="text-[11px] font-bold text-[#62675d]">Tanggal Sesi</p>
                <p className="mt-1 text-[16px] font-extrabold text-[#1d221e]">
                  {formatDateID(session.sessionDate)}
                </p>
              </div>
            </div>

            {isGroup && participants.length > 0 ? (
              <div className="rounded-[14px] border border-[#f5cbb0] bg-[#fffaf5] p-4">
                <p className="text-[12px] font-extrabold text-[#b54814]">
                  Peserta Skoring Bersama ({participants.length} Orang)
                </p>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {participants.map((p, idx) => (
                    <span
                      key={p.id || idx}
                      className="inline-flex items-center gap-1.5 rounded-[9px] border border-[#f5cbb0] bg-white px-3 py-1.5 text-[13px] font-bold text-[#1d221e]"
                    >
                      <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#1d221e] text-[10px] font-extrabold text-[#ffda42]">
                        {idx + 1}
                      </span>
                      {p.participantName}
                    </span>
                  ))}
                </div>
              </div>
            ) : null}

            <div className="pt-2">
              <Button
                type="button"
                size="lg"
                onClick={() => openInputForEnd(1)}
                className="w-full text-[15px]"
              >
                Input Skor
                <ArrowRight className="h-4 w-4" />
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {/* ===================================================================== */}
      {/* STEP 2: INPUT SKOR RAMBAHAN KE-N (TARGET 10 RING PERPATRI + KEYPAD)    */}
      {/* ===================================================================== */}
      {viewMode === "input" ? (
        <div className="space-y-4">
          {/* Bar Judul Rambahan */}
          <Card className="bg-[#222923] text-white border-[#222923]">
            <CardContent className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#ffda42]">
                  {session.sessionTitle} · {session.discipline} · {session.distanceMeters}m
                </p>
                <h2 className="mt-0.5 text-[21px] font-extrabold text-white">
                  Input Skor — Rambahan ke-{activeEndNumber} dari {plannedEnds}
                </h2>
              </div>

              {savedEndsCount > 0 ? (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => setViewMode("progress")}
                >
                  Lihat Total & Grafik
                </Button>
              ) : (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => setViewMode("recap")}
                >
                  Kembali ke Rekap
                </Button>
              )}
            </CardContent>
          </Card>

          {/* Switcher Peserta (Khusus Skoring Bersama) */}
          {isGroup && participants.length > 0 ? (
            <Card>
              <CardContent className="py-3.5">
                <p className="mb-2 text-[12px] font-extrabold text-[#62675d]">
                  Pilih Peserta untuk Memasukkan Skor Rambahan ke-{activeEndNumber}:
                </p>
                <div className="flex flex-wrap gap-2">
                  {participants.map((p) => {
                    const key = p.id || "primary";
                    const pArrows = draftByParticipant[key] || [];
                    const pDone = pArrows.length === arrowsPerEnd;
                    const isActive = key === currentParticipantKey;
                    const pEndSum = pArrows.reduce((s, a) => s + Number(a.numericValue || 0), 0);

                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => {
                          setActiveParticipantKey(key);
                          setEditingSlotIndex(null);
                        }}
                        className={`flex items-center gap-2 rounded-[10px] border px-3.5 py-2 text-[13px] font-bold transition-colors cursor-pointer ${
                          isActive
                            ? "border-[#1d221e] bg-[#1d221e] text-[#ffda42]"
                            : pDone
                            ? "border-[#c4e2c9] bg-[#e7f3e9] text-[#226247]"
                            : "border-[#e7e6e0] bg-[#f6f5f2] text-[#1d221e] hover:bg-[#eceae3]"
                        }`}
                      >
                        <span>{p.participantName}</span>
                        <span
                          className={`rounded-[6px] px-1.5 py-0.5 text-[11px] font-extrabold ${
                            isActive
                              ? "bg-[#ffda42] text-[#1d221e]"
                              : "bg-white/80 text-[#1d221e]"
                          }`}
                        >
                          {pArrows.length}/{arrowsPerEnd} · {pEndSum}p
                        </span>
                      </button>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          ) : null}

          {/* Grid Utama: Target Face + Keypad */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            {/* Target Face 10 Ring PERPATRI */}
            <Card className="lg:col-span-6">
              <CardHeader className="pb-2">
                <CardTitle className="text-[16px]">
                  Target Face {getTargetFaceLabel(targetFace)}
                </CardTitle>
                <CardDescription>
                  Ketuk langsung lingkaran target atau gunakan tombol nilai di samping.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <InteractiveArcheryTarget
                  targetFace={targetFace}
                  allowTargetTap={effectiveRule.allowTargetTap ?? true}
                  arrows={currentDraftArrows}
                  disabled={
                    isCompleted ||
                    busy ||
                    (editingSlotIndex === null && currentDraftArrows.length >= arrowsPerEnd)
                  }
                  onTargetTap={({ coordX, coordY }) =>
                    handleAddOrReplaceArrow({ inputMethod: "target_tap", coordX, coordY })
                  }
                />
              </CardContent>
            </Card>

            {/* Panel Input Nilai + Slot Panah + Tombol Simpan Rambahan */}
            <Card className="flex flex-col justify-between lg:col-span-6">
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <CardTitle className="text-[16px]">
                      {isGroup
                        ? `Skor ${currentParticipant.participantName}`
                        : `Anak Panah Rambahan ke-${activeEndNumber}`}
                    </CardTitle>
                    <CardDescription>
                      {editingSlotIndex !== null
                        ? `Mengedit panah ke-${editingSlotIndex + 1} — pilih nilai pengganti.`
                        : `Terisi ${currentDraftArrows.length} dari ${arrowsPerEnd} anak panah.`}
                    </CardDescription>
                  </div>
                  <div className="rounded-[10px] bg-[#222923] px-3 py-1.5 text-right">
                    <p className="text-[10px] font-bold uppercase text-[#d6ddd4]">Total Rambahan</p>
                    <p className="text-[18px] font-extrabold leading-tight text-[#ffda42]">
                      {currentDraftTotal} poin
                    </p>
                  </div>
                </div>
              </CardHeader>

              <CardContent className="space-y-5">
                {/* Slot Anak Panah Rambahan Ini */}
                <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
                  {Array.from({ length: arrowsPerEnd }, (_, idx) => {
                    const arrow = currentDraftArrows[idx];
                    const isEditing = editingSlotIndex === idx;
                    return (
                      <button
                        key={idx}
                        type="button"
                        disabled={!arrow}
                        onClick={() => setEditingSlotIndex(isEditing ? null : idx)}
                        className={`flex h-14 flex-col items-center justify-center rounded-[10px] border-2 text-center transition-all ${
                          arrow
                            ? `${getArrowStyleClass(arrow.label, targetFace)} cursor-pointer`
                            : "border-dashed border-[#dcdbd4] bg-[#fafaf8] text-[#999]"
                        } ${isEditing ? "ring-2 ring-[#ff9b24] ring-offset-2" : ""}`}
                      >
                        <span className="text-[9.5px] font-bold opacity-75">#{idx + 1}</span>
                        <span className="text-[16px] font-extrabold leading-tight">
                          {arrow ? arrow.label : "—"}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Keypad Nilai Warna 10 Ring PERPATRI */}
                <div>
                  <p className="mb-2 text-[12px] font-extrabold text-[#62675d]">
                    Pilih Nilai Skor:
                  </p>
                  <div className="grid grid-cols-4 gap-2 sm:grid-cols-6">
                    {allowedKeypadButtons.map((lbl) => (
                      <button
                        key={lbl}
                        type="button"
                        disabled={
                          isCompleted ||
                          busy ||
                          (editingSlotIndex === null && currentDraftArrows.length >= arrowsPerEnd)
                        }
                        onClick={() => handleAddOrReplaceArrow({ inputMethod: "button", label: lbl })}
                        className={`flex h-12 items-center justify-center rounded-[10px] border text-[16px] font-extrabold transition-transform active:scale-95 disabled:opacity-40 cursor-pointer ${getArrowStyleClass(
                          lbl,
                          targetFace
                        )}`}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Kontrol Undo / Clear */}
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    disabled={currentDraftArrows.length === 0 || busy}
                    onClick={handleUndoArrow}
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Undo Panah Terakhir
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={currentDraftArrows.length === 0 || busy}
                    onClick={handleClearCurrentEnd}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Kosongkan
                  </Button>

                  {/* Helper Pindah Peserta Berikutnya di Skoring Bersama */}
                  {isGroup &&
                  currentDraftArrows.length === arrowsPerEnd &&
                  participants.some(
                    (p) => (draftByParticipant[p.id || "primary"] || []).length < arrowsPerEnd
                  ) ? (
                    <Button
                      type="button"
                      variant="dark"
                      size="sm"
                      onClick={() => {
                        const nextP = participants.find(
                          (p) =>
                            (draftByParticipant[p.id || "primary"] || []).length < arrowsPerEnd
                        );
                        if (nextP) {
                          setActiveParticipantKey(nextP.id || "primary");
                          setEditingSlotIndex(null);
                        }
                      }}
                    >
                      Peserta Berikutnya
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Button>
                  ) : null}
                </div>

                {/* Tombol Simpan Rambahan ke-N */}
                <div className="border-t border-[#f0efe9] pt-4">
                  <Button
                    type="button"
                    variant="primary"
                    size="lg"
                    disabled={busy || !allParticipantsReady}
                    onClick={handleSaveCurrentEnd}
                    className="w-full text-[14.5px]"
                  >
                    <Save className="h-4 w-4" />
                    {busy
                      ? "Menyimpan..."
                      : `Simpan Rambahan ke-${activeEndNumber}`}
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      ) : null}

      {/* ===================================================================== */}
      {/* STEP 3: TOTAL SKOR & GRAFIK + LANJUT / SELESAIKAN SESI               */}
      {/* ===================================================================== */}
      {viewMode === "progress" ? (
        <div className="space-y-5">
          {/* Header Sesi & Ringkasan */}
          <Card className="bg-[#222923] text-white border-[#222923]">
            <CardContent className="flex flex-col gap-4 py-5 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#ffda42]">
                  {isGroup ? "Hasil Skoring Bersama" : "Hasil Scoring Individu"}
                </p>
                <h2 className="mt-1 text-[22px] font-extrabold text-white">
                  {session.sessionTitle}
                </h2>
                <p className="mt-1 text-[12.5px] font-medium text-[#d6ddd4]">
                  {session.discipline} · Jarak {session.distanceMeters}m · {arrowsPerEnd} Arrow ×{" "}
                  {plannedEnds} Rambahan · {formatDateID(session.sessionDate)}
                </p>
              </div>

              <div className="rounded-[12px] bg-white/10 px-4 py-3 text-left sm:text-right">
                <p className="text-[11px] font-bold uppercase text-[#d6ddd4]">
                  {isGroup ? "Skor Tertinggi" : "Total Skor"}
                </p>
                <p className="text-[32px] font-extrabold leading-tight text-[#ffda42]">
                  {session.totalScore || 0}{" "}
                  <span className="text-[13px] font-bold text-white">poin</span>
                </p>
              </div>
            </CardContent>
          </Card>

          {/* KPI Ringkas */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Card>
              <CardContent className="p-4">
                <p className="text-[11px] font-bold text-[#62675d]">Rambahan Tersimpan</p>
                <p className="mt-1 text-[20px] font-extrabold text-[#1d221e]">
                  {savedEndsCount} / {plannedEnds}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-[11px] font-bold text-[#62675d]">Total Skor</p>
                <p className="mt-1 text-[20px] font-extrabold text-[#1d221e]">
                  {session.totalScore || 0}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-[11px] font-bold text-[#62675d]">Nilai X / 10</p>
                <p className="mt-1 text-[20px] font-extrabold text-[#1d221e]">
                  {session.xCount || 0} X · {session.tenCount || 0}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-[11px] font-bold text-[#62675d]">Rata-rata / Arrow</p>
                <p className="mt-1 text-[20px] font-extrabold text-[#1d221e]">
                  {session.averageArrow || 0}
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Grafik Skor */}
          <Card>
            <CardHeader>
              <CardTitle className="text-[17px]">
                {isGroup
                  ? "Grafik Perbandingan Skor Antar Peserta"
                  : "Grafik Perkembangan Skor per Rambahan"}
              </CardTitle>
              <CardDescription>
                {isGroup
                  ? "Menampilkan skor setiap peserta pada masing-masing rambahan yang sudah disimpan."
                  : "Visualisasi perolehan poin di setiap rambahan."}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ScoringProgressChart
                scoringMode={session.scoringMode}
                ends={session.ends || []}
                participants={participants}
                arrowsPerEnd={arrowsPerEnd}
                height={260}
              />
            </CardContent>
          </Card>

          {/* Klasemen / Peringkat Peserta (Khusus Skoring Bersama) */}
          {isGroup && participants.length > 0 ? (
            <Card>
              <CardHeader>
                <CardTitle className="text-[17px]">Klasemen Sementara Skoring Bersama</CardTitle>
                <CardDescription>
                  Diurutkan berdasarkan Total Skor tertinggi, diikuti jumlah X dan 10.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-2.5">
                  {rankedParticipants.map((p, rankIdx) => (
                    <div
                      key={p.id || rankIdx}
                      className="flex flex-col gap-2 rounded-[12px] border border-[#e7e6e0] bg-[#fafaf8] px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="flex items-center gap-3">
                        <span
                          className={`flex h-8 w-8 items-center justify-center rounded-[9px] text-[13px] font-extrabold ${
                            rankIdx === 0
                              ? "bg-[#ffda42] text-[#1d221e]"
                              : "bg-[#e7e6e0] text-[#1d221e]"
                          }`}
                        >
                          {rankIdx + 1}
                        </span>
                        <div>
                          <p className="text-[14px] font-extrabold text-[#1d221e]">
                            {p.participantName}
                          </p>
                          <p className="text-[11.5px] font-semibold text-[#62675d]">
                            {(p.ends || []).length}/{plannedEnds} rambahan · {p.xCount || 0} X ·{" "}
                            {p.tenCount || 0} (10) · Rata: {p.averageArrow || 0}
                          </p>
                        </div>
                      </div>
                      <p className="inline-flex items-center gap-1.5 text-[18px] font-extrabold text-[#1d221e] self-end sm:self-center">
                        {rankIdx === 0 ? <Trophy className="h-4 w-4 text-[#e6a800]" /> : null}
                        {p.totalScore || 0} poin
                      </p>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          ) : null}

          {/* Tabel Rincian per Rambahan */}
          <Card>
            <CardHeader>
              <CardTitle className="text-[17px]">Rincian Nilai per Rambahan</CardTitle>
              <CardDescription>
                {isCompleted
                  ? "Catatan lengkap skor setiap rambahan pada sesi ini."
                  : "Klik Ubah pada baris rambahan jika ingin mengoreksi nilai arrow sebelum menyelesaikan sesi."}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {participants.map((p, pIndex) => (
                <div key={p.id || pIndex} className="space-y-2">
                  {isGroup ? (
                    <p className="text-[13px] font-extrabold text-[#1d221e]">
                      Peserta {pIndex + 1}: {p.participantName} (Total: {p.totalScore || 0} poin)
                    </p>
                  ) : null}
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[480px] border-separate border-spacing-y-1.5 text-left text-[12.5px]">
                      <thead>
                        <tr className="text-[11px] font-extrabold uppercase text-[#62675d]">
                          <th className="px-2.5 py-1">Rambahan</th>
                          <th className="px-2.5 py-1">Nilai Panah</th>
                          <th className="px-2.5 py-1">Skor</th>
                          <th className="px-2.5 py-1">Akumulasi</th>
                          {!isCompleted ? <th className="px-2.5 py-1 text-right">Aksi</th> : null}
                        </tr>
                      </thead>
                      <tbody>
                        {Array.from({ length: savedEndsCount }, (_, idx) => {
                          const endNumber = idx + 1;
                          const endObj = (p.ends || []).find((e) => e.endNumber === endNumber);
                          return (
                            <tr key={endNumber} className="rounded-[10px] bg-[#f7f7f5]">
                              <td className="rounded-l-[10px] px-2.5 py-2.5 font-extrabold text-[#1d221e]">
                                R{endNumber}
                              </td>
                              <td className="px-2.5 py-2.5">
                                <div className="flex flex-wrap gap-1.5">
                                  {(endObj?.arrows || []).map((arrow) => (
                                    <span
                                      key={arrow.arrowNumber}
                                      className={`inline-flex h-7 min-w-[28px] items-center justify-center rounded-[7px] border px-1.5 text-[11.5px] font-extrabold ${getArrowStyleClass(
                                        arrow.label,
                                        targetFace
                                      )}`}
                                    >
                                      {arrow.label}
                                    </span>
                                  ))}
                                </div>
                              </td>
                              <td className="px-2.5 py-2.5 font-extrabold text-[#1d221e]">
                                {endObj?.endTotal ?? 0}
                              </td>
                              <td className="px-2.5 py-2.5 font-bold text-[#62675d]">
                                {endObj?.runningTotal ?? 0}
                              </td>
                              {!isCompleted ? (
                                <td className="rounded-r-[10px] px-2.5 py-2.5 text-right">
                                  <button
                                    type="button"
                                    onClick={() => openInputForEnd(endNumber)}
                                    className="inline-flex items-center gap-1 rounded-[8px] border border-[#e7e6e0] bg-white px-2.5 py-1 text-[11.5px] font-bold text-[#1d221e] hover:bg-[#ffda42] cursor-pointer"
                                  >
                                    <Edit3 className="h-3 w-3" />
                                    Ubah
                                  </button>
                                </td>
                              ) : null}
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>

          {/* CTA Aksi Lanjutan Sesuai Status Rambahan */}
          <Card
            className={
              isCompleted
                ? "border-[#c4e2c9] bg-[#f4fbf5]"
                : allPlannedEndsFilled
                ? "border-[#ffda42] bg-[#fffdf3]"
                : "border-[#e7e6e0] bg-white"
            }
          >
            <CardContent className="flex flex-col gap-3 py-5 sm:flex-row sm:items-center sm:justify-between">
              {!isCompleted && !allPlannedEndsFilled ? (
                <>
                  <div>
                    <p className="text-[15px] font-extrabold text-[#1d221e]">
                      Siap Melanjutkan ke Rambahan ke-{nextPendingEnd}?
                    </p>
                    <p className="text-[12.5px] text-[#62675d]">
                      Masih tersisa {plannedEnds - savedEndsCount} rambahan lagi untuk menyelesaikan
                      sesi ini.
                    </p>
                  </div>
                  <Button
                    type="button"
                    size="lg"
                    onClick={() => openInputForEnd(nextPendingEnd)}
                    className="sm:min-w-[200px]"
                  >
                    Input Skor
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </>
              ) : null}

              {!isCompleted && allPlannedEndsFilled ? (
                <>
                  <div>
                    <p className="text-[15px] font-extrabold text-[#1d221e]">
                      Seluruh {plannedEnds} Rambahan Sudah Terisi!
                    </p>
                    <p className="text-[12.5px] text-[#62675d]">
                      Tinjau hasil dan grafik di atas, lalu tekan tombol di samping untuk menyimpan
                      finalisasi sesi.
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="primary"
                    size="lg"
                    disabled={busy}
                    onClick={handleCompleteSession}
                    className="sm:min-w-[260px]"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    {busy ? "Menyimpan..." : "Selesaikan Sesi Ini & Simpan"}
                  </Button>
                </>
              ) : null}

              {isCompleted ? (
                <>
                  <div>
                    <p className="text-[15px] font-extrabold text-[#226247]">
                      Sesi Skoring Telah Diselesaikan
                    </p>
                    <p className="text-[12.5px] text-[#456856]">
                      Skor sudah tersimpan permanen di riwayat dan statistik performa Anda.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Link
                      href="/dashboard/scoring/history"
                      className="inline-flex h-11 items-center rounded-[10px] border border-[#e7e6e0] bg-white px-4 text-[13px] font-bold text-[#1d221e] hover:bg-[#f6f5f2]"
                    >
                      Lihat Riwayat & Statistik
                    </Link>
                    <Link
                      href="/dashboard/scoring"
                      className="inline-flex h-11 items-center rounded-[10px] bg-[#ffda42] px-4 text-[13px] font-extrabold text-[#1d221e] hover:bg-[#ffd11a]"
                    >
                      Kembali ke Menu Skoring
                    </Link>
                  </div>
                </>
              ) : null}
            </CardContent>
          </Card>

          {/* Evaluasi Pelatih / Super Admin */}
          {canEvaluate ? (
            <Card>
              <CardHeader>
                <CardTitle className="text-[15px]">Evaluasi & Verifikasi Pelatih / Admin</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <Textarea
                  placeholder="Tambahkan catatan evaluasi teknik, grouping, atau verifikasi skor..."
                  value={evaluationText}
                  onChange={(e) => setEvaluationText(e.target.value)}
                />
                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={busy}
                    onClick={() => handleEvaluateSession(false)}
                  >
                    Simpan Evaluasi
                  </Button>
                  <Button size="sm" disabled={busy} onClick={() => handleEvaluateSession(true)}>
                    Verifikasi Skor Resmi
                  </Button>
                </div>
              </CardContent>
            </Card>
          ) : session.coachEvaluation ? (
            <Card className="bg-[#f6f5f2]">
              <CardContent className="py-3.5 text-[12.5px] font-bold text-[#1d221e]">
                Evaluasi Pelatih: {session.coachEvaluation}
              </CardContent>
            </Card>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
