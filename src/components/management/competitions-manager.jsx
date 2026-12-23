"use client";

import { useState } from "react";
import Link from "next/link";
import { Plus, Trophy } from "lucide-react";
import { ARCHERY_DISCIPLINES, CLUB_INFO, DEFAULT_ARCHERY_DISCIPLINE } from "@/lib/config/club";
import { PERMISSIONS } from "@/lib/permissions/constants";
import { hasPermission } from "@/lib/permissions/matrix";
import { formatDateID } from "@/lib/utils/formatters";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";

export function CompetitionsManagerClient({ actor, initialCompetitions }) {
  const [competitions, setCompetitions] = useState(initialCompetitions);
  const [showCreate, setShowCreate] = useState(false);
  const [feedback, setFeedback] = useState({ type: "", text: "" });
  const [form, setForm] = useState({
    title: "",
    slug: "",
    level: "internal",
    discipline: DEFAULT_ARCHERY_DISCIPLINE,
    startDate: "2026-12-28",
    endDate: "2026-12-29",
    location: `Lapangan ${CLUB_INFO.name}, Kota Pasuruan`,
  });

  const canManage = hasPermission(actor.role, PERMISSIONS.COMPETITIONS_MANAGE);

  async function handleCreate(e) {
    e.preventDefault();
    const slug =
      form.slug ||
      `${form.title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${Date.now().toString(36)}`;
    const res = await fetch("/api/competitions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...form, slug }),
    });
    const data = await res.json();
    if (!res.ok) {
      setFeedback({ type: "error", text: data.error || "Gagal membuat kompetisi." });
      return;
    }
    setCompetitions((prev) => [{ ...data.competition, participants: [] }, ...prev]);
    setShowCreate(false);
    setFeedback({ type: "success", text: `Kompetisi "${data.competition.title}" dibuat.` });
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <p className="text-[11px] font-extrabold uppercase tracking-wide text-[#b54814]">
            TURNAMEN & KEJUARAAN
          </p>
          <h1 className="text-[28px] font-extrabold text-[#1d221e] sm:text-[34px]">
            Manajemen Kompetisi
          </h1>
          <p className="text-[13px] font-medium text-[#62675d]">
            Informasi turnamen, kategori pertandingan, peserta terdaftar, dan leaderboard resmi.
          </p>
        </div>
        {canManage && (
          <Button onClick={() => setShowCreate((v) => !v)}>
            <Plus className="size-4" />
            Buat Kompetisi
          </Button>
        )}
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

      {showCreate && canManage && (
        <form
          onSubmit={handleCreate}
          className="grid grid-cols-1 gap-3 rounded-[16px] border border-[#e7e6e0] bg-white p-4 sm:grid-cols-2 lg:grid-cols-3"
        >
          <Input
            placeholder="Nama kejuaraan"
            required
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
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
            value={form.level}
            onChange={(e) => setForm({ ...form, level: e.target.value })}
          >
            <option value="internal">Internal Klub</option>
            <option value="regional">Regional</option>
            <option value="national">Nasional</option>
            <option value="open">Terbuka</option>
          </Select>
          <Input
            type="date"
            required
            value={form.startDate}
            onChange={(e) => setForm({ ...form, startDate: e.target.value })}
          />
          <Input
            type="date"
            required
            value={form.endDate}
            onChange={(e) => setForm({ ...form, endDate: e.target.value })}
          />
          <Input
            placeholder="Lokasi pertandingan"
            required
            value={form.location}
            onChange={(e) => setForm({ ...form, location: e.target.value })}
          />
          <div className="flex gap-2 sm:col-span-2 lg:col-span-3">
            <Button type="submit">Simpan Kompetisi</Button>
            <Button variant="secondary" onClick={() => setShowCreate(false)}>
              Batal
            </Button>
          </div>
        </form>
      )}

      <div className="flex flex-col gap-4">
        {competitions.map((comp) => (
          <div
            key={comp.id}
            className="rounded-[16px] border border-[#e7e6e0] bg-white p-5"
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <Badge variant="yellow">{comp.level.toUpperCase()}</Badge>
                  <Badge variant="orange">{comp.discipline}</Badge>
                </div>
                <h2 className="mt-2 text-[20px] font-extrabold text-[#1d221e]">{comp.title}</h2>
                <p className="text-[12px] text-[#62675d]">
                  {formatDateID(comp.startDate)} – {formatDateID(comp.endDate)} · {comp.location}
                </p>
              </div>
              <Link
                href={`/dashboard/competitions/${comp.id}`}
                className="inline-flex h-9 items-center gap-1.5 rounded-[9px] bg-[#ffda42] px-3 text-[12px] font-extrabold text-[#1d221e]"
              >
                <Trophy className="size-3.5" />
                Leaderboard & Detail
              </Link>
            </div>

            {comp.participants.length > 0 && (
              <div className="mt-4 flex flex-col gap-2">
                {comp.participants.map((p, idx) => (
                  <div
                    key={`${comp.id}-${p.athleteId}`}
                    className={`flex items-center justify-between rounded-[10px] px-3 py-2.5 ${
                      idx === 0 ? "bg-[#fff8d9]" : "bg-[#f6f5f2]"
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <span className="text-[15px] font-extrabold text-[#825500]">
                        {String(p.rank).padStart(2, "0")}
                      </span>
                      <div>
                        <p className="text-[13px] font-bold text-[#1d221e]">{p.athleteName}</p>
                        <p className="text-[11px] text-[#62675d]">{p.categoryName}</p>
                      </div>
                    </div>
                    <span className="text-[14px] font-extrabold text-[#1d221e]">
                      {p.finalScore} poin
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
