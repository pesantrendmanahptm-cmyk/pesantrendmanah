"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { ARCHERY_DISCIPLINES, CLUB_INFO } from "@/lib/config/club";
import { PERMISSIONS } from "@/lib/permissions/constants";
import { hasPermission } from "@/lib/permissions/matrix";
import { formatDateID } from "@/lib/utils/formatters";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";

export function LatberManagerClient({ actor, initialEvents }) {
  const [events, setEvents] = useState(initialEvents);
  const [showCreate, setShowCreate] = useState(false);
  const [feedback, setFeedback] = useState({ type: "", text: "" });
  const [form, setForm] = useState({
    title: "",
    eventDate: "2026-12-26",
    startTime: "08:00",
    endTime: "11:00",
    location: `Lapangan ${CLUB_INFO.name}, ${CLUB_INFO.cityShort}`,
    discipline: "Semua Kategori",
    distanceMeters: 30,
  });

  const canManage = hasPermission(actor.role, PERMISSIONS.LATBER_MANAGE);

  async function handleCreate(e) {
    e.preventDefault();
    const res = await fetch("/api/latber", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    const data = await res.json();
    if (!res.ok) {
      setFeedback({ type: "error", text: data.error || "Gagal menambah kegiatan Latber." });
      return;
    }
    setEvents((prev) => [{ ...data.event, organizerName: actor.fullName, participants: [] }, ...prev]);
    setShowCreate(false);
    setFeedback({ type: "success", text: `Latber "${data.event.title}" berhasil dibuat.` });
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <p className="text-[11px] font-extrabold uppercase tracking-wide text-[#b54814]">
            LATIHAN BERSAMA KLUB
          </p>
          <h1 className="text-[28px] font-extrabold text-[#1d221e] sm:text-[34px]">
            Kegiatan Latber
          </h1>
          <p className="text-[13px] font-medium text-[#62675d]">
            Jadwal Latber lintas kategori serta rekaman hasil skor antaranggota.
          </p>
        </div>
        {canManage && (
          <Button onClick={() => setShowCreate((v) => !v)}>
            <Plus className="size-4" />
            Tambah Latber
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
            placeholder="Judul kegiatan Latber"
            required
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
          />
          <Input
            type="date"
            required
            value={form.eventDate}
            onChange={(e) => setForm({ ...form, eventDate: e.target.value })}
          />
          <div className="grid grid-cols-2 gap-2">
            <Input
              type="time"
              required
              value={form.startTime}
              onChange={(e) => setForm({ ...form, startTime: e.target.value })}
            />
            <Input
              type="time"
              required
              value={form.endTime}
              onChange={(e) => setForm({ ...form, endTime: e.target.value })}
            />
          </div>
          <Input
            placeholder="Lokasi"
            required
            value={form.location}
            onChange={(e) => setForm({ ...form, location: e.target.value })}
          />
          <Select
            aria-label="Kategori busur Latber"
            value={form.discipline}
            onChange={(e) => setForm({ ...form, discipline: e.target.value })}
          >
            <option value="Semua Kategori">Semua Kategori</option>
            {ARCHERY_DISCIPLINES.map((disc) => (
              <option key={disc} value={disc}>
                {disc}
              </option>
            ))}
          </Select>
          <Input
            type="number"
            placeholder="Jarak (m)"
            value={form.distanceMeters}
            onChange={(e) => setForm({ ...form, distanceMeters: e.target.value })}
          />
          <div className="flex gap-2">
            <Button type="submit" className="flex-1">
              Simpan Latber
            </Button>
            <Button variant="secondary" onClick={() => setShowCreate(false)}>
              Batal
            </Button>
          </div>
        </form>
      )}

      <div className="flex flex-col gap-4">
        {events.map((ev) => (
          <div
            key={ev.id}
            className="rounded-[16px] border border-[#e7e6e0] bg-white p-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <Badge variant="yellow">JARAK {ev.distanceMeters || 30}M</Badge>
                <h2 className="mt-2 text-[20px] font-extrabold text-[#1d221e]">{ev.title}</h2>
                <p className="text-[12px] font-medium text-[#62675d]">
                  {formatDateID(ev.eventDate)} · {ev.startTime}–{ev.endTime} WIB · {ev.location}
                </p>
              </div>
              <Badge variant="green">{ev.status}</Badge>
            </div>
            {ev.participants.length > 0 && (
              <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-3">
                {ev.participants.map((p) => (
                  <div
                    key={p.athleteId}
                    className="flex items-center justify-between rounded-[10px] bg-[#f6f5f2] px-3 py-2"
                  >
                    <div>
                      <p className="text-[12px] font-bold text-[#1d221e]">
                        #{p.rank} {p.athleteName}
                      </p>
                      <p className="text-[10px] text-[#62675d]">{p.discipline}</p>
                    </div>
                    <span className="text-[13px] font-extrabold text-[#1d221e]">
                      {p.totalScore} poin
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
