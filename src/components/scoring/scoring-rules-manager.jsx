"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { ARCHERY_DISCIPLINES, DEFAULT_ARCHERY_DISCIPLINE } from "@/lib/config/club";
import { TARGET_FACE_TYPES } from "@/schemas/scoring";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";

export function ScoringRulesManagerClient({ initialRules }) {
  const [rules, setRules] = useState(initialRules);
  const [showCreate, setShowCreate] = useState(false);
  const [feedback, setFeedback] = useState({ type: "", text: "" });
  const [form, setForm] = useState({
    code: "",
    name: "",
    discipline: DEFAULT_ARCHERY_DISCIPLINE,
    targetFace: "Perpatri_10ring",
    distanceMeters: 30,
    arrowsPerEnd: 6,
    totalEnds: 5,
    scoreFormat: "x_10_to_1_m",
    xValue: 10,
    allowTargetTap: true,
    competitionRuleNotes: "",
  });

  async function handleCreate(e) {
    e.preventDefault();
    const ringValues =
      form.scoreFormat === "10_to_5_m"
        ? ["X", "10", "9", "8", "7", "6", "5", "M"]
        : form.scoreFormat === "10_to_1_m"
        ? ["10", "9", "8", "7", "6", "5", "4", "3", "2", "1", "M"]
        : ["X", "10", "9", "8", "7", "6", "5", "4", "3", "2", "1", "M"];

    const res = await fetch("/api/scoring/rules", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...form, ringValues, isActive: true }),
    });
    const data = await res.json();
    if (!res.ok) {
      setFeedback({ type: "error", text: data.error || "Gagal menambah aturan scoring." });
      return;
    }
    setRules((prev) => [...prev, data.rule]);
    setShowCreate(false);
    setFeedback({ type: "success", text: `Aturan "${data.rule.name}" berhasil ditambahkan.` });
  }

  async function toggleActive(rule) {
    const res = await fetch("/api/scoring/rules", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: rule.id, isActive: !rule.isActive }),
    });
    const data = await res.json();
    if (res.ok) {
      setRules((prev) => prev.map((r) => (r.id === rule.id ? data.rule : r)));
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <p className="text-[11px] font-extrabold uppercase tracking-wide text-[#b54814]">
            KONFIGURASI SCORING · SUPER ADMIN
          </p>
          <h1 className="text-[28px] font-extrabold text-[#1d221e] sm:text-[34px]">
            Aturan Scoring Panahan
          </h1>
          <p className="text-[13px] font-medium text-[#62675d]">
            Konfigurasikan disiplin, target face, jarak, jumlah anak panah per rambahan, dan format
            nilai.
          </p>
        </div>
        <Button onClick={() => setShowCreate((v) => !v)}>
          <Plus className="size-4" />
          Tambah Aturan Baru
        </Button>
      </div>

      {feedback.text && (
        <div
          className={`rounded-[10px] px-4 py-2.5 text-[12px] font-bold ${
            feedback.type === "error"
              ? "bg-[#fbe9e8] text-[#a83332]"
              : "bg-[#e7f3e9] text-[#226247]"
          }`}
        >
          {feedback.text}
        </div>
      )}

      {showCreate && (
        <form
          onSubmit={handleCreate}
          className="grid grid-cols-1 gap-3 rounded-[16px] border border-[#e7e6e0] bg-white p-4 sm:grid-cols-2 lg:grid-cols-4"
        >
          <Input
            placeholder="Kode (PTM-BB-30M)"
            required
            value={form.code}
            onChange={(e) => setForm({ ...form, code: e.target.value })}
          />
          <Input
            placeholder="Nama aturan scoring"
            required
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
          />
          <Select
            value={form.discipline}
            onChange={(e) => setForm({ ...form, discipline: e.target.value })}
          >
            {ARCHERY_DISCIPLINES.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </Select>
          <Select
            value={form.targetFace}
            onChange={(e) => setForm({ ...form, targetFace: e.target.value })}
          >
            {TARGET_FACE_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </Select>
          <Input
            type="number"
            placeholder="Jarak (meter)"
            required
            value={form.distanceMeters}
            onChange={(e) => setForm({ ...form, distanceMeters: e.target.value })}
          />
          <Input
            type="number"
            placeholder="Panah per end"
            required
            value={form.arrowsPerEnd}
            onChange={(e) => setForm({ ...form, arrowsPerEnd: e.target.value })}
          />
          <Input
            type="number"
            placeholder="Jumlah end"
            required
            value={form.totalEnds}
            onChange={(e) => setForm({ ...form, totalEnds: e.target.value })}
          />
          <Select
            value={form.scoreFormat}
            onChange={(e) => setForm({ ...form, scoreFormat: e.target.value })}
          >
            <option value="x_10_to_1_m">X, 10–1, M</option>
            <option value="10_to_1_m">10–1, M (Tanpa X)</option>
            <option value="10_to_5_m">X, 10–5, M (6-Ring)</option>
          </Select>
          <div className="flex gap-2 sm:col-span-2 lg:col-span-4">
            <Button type="submit">Simpan Aturan</Button>
            <Button variant="secondary" onClick={() => setShowCreate(false)}>
              Batal
            </Button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {rules.map((r) => (
          <div
            key={r.id}
            className="flex flex-col justify-between gap-3 rounded-[16px] border border-[#e7e6e0] bg-white p-4"
          >
            <div>
              <div className="flex items-center justify-between gap-2">
                <Badge variant="yellow">{r.code}</Badge>
                <Badge variant={r.isActive ? "green" : "red"}>
                  {r.isActive ? "Aktif" : "Nonaktif"}
                </Badge>
              </div>
              <h2 className="mt-2 text-[17px] font-extrabold text-[#1d221e]">{r.name}</h2>
              <p className="mt-1 text-[12px] font-semibold text-[#b54814]">
                {r.discipline} · {r.distanceMeters}m · {r.targetFace.replace(/_/g, " ")}
              </p>
              <p className="mt-1 text-[12px] text-[#62675d]">
                {r.totalEnds} rambahan × {r.arrowsPerEnd} panah · Nilai:{" "}
                {(r.ringValues || []).join(", ")}
              </p>
              {r.competitionRuleNotes && (
                <p className="mt-2 rounded-[9px] bg-[#f6f5f2] px-3 py-2 text-[11px] text-[#62675d]">
                  {r.competitionRuleNotes}
                </p>
              )}
            </div>
            <div className="flex justify-end">
              <Button
                size="sm"
                variant={r.isActive ? "danger" : "primary"}
                onClick={() => toggleActive(r)}
              >
                {r.isActive ? "Nonaktifkan" : "Aktifkan"}
              </Button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
