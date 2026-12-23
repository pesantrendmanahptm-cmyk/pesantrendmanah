"use client";

import { useState } from "react";
import Link from "next/link";
import { CalendarDays, MapPin, Plus, Trash2 } from "lucide-react";
import { ARCHERY_DISCIPLINES, CLUB_INFO, DEFAULT_ARCHERY_DISCIPLINE } from "@/lib/config/club";
import { PERMISSIONS } from "@/lib/permissions/constants";
import { hasPermission } from "@/lib/permissions/matrix";
import { formatDateID, formatStatusLabelID } from "@/lib/utils/formatters";
import { Button } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";

export function TrainingManagerClient({ actor, initialSessions, coaches, athletes }) {
  const [sessions, setSessions] = useState(initialSessions);
  const [showCreate, setShowCreate] = useState(false);
  const [feedback, setFeedback] = useState({ type: "", text: "" });
  const [form, setForm] = useState({
    title: "",
    sessionType: "regular",
    discipline: DEFAULT_ARCHERY_DISCIPLINE,
    sessionDate: "2026-12-23",
    startTime: "08:00",
    endTime: "10:30",
    location: `Lapangan ${CLUB_INFO.name}`,
    coachId: coaches[0]?.id || "",
    notes: "",
    participantIds: athletes.slice(0, 3).map((a) => a.id),
  });

  const canManage = hasPermission(actor.role, PERMISSIONS.TRAINING_MANAGE);
  const canDelete = hasPermission(actor.role, PERMISSIONS.TRAINING_DELETE);

  async function handleCreate(e) {
    e.preventDefault();
    setFeedback({ type: "", text: "" });
    const res = await fetch("/api/training", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    const data = await res.json();
    if (!res.ok) {
      setFeedback({ type: "error", text: data.error || "Gagal membuat jadwal latihan." });
      return;
    }
    const coach = coaches.find((c) => c.id === data.session.coachId);
    setSessions((prev) => [
      { ...data.session, coachName: coach?.fullName || "Pelatih", participants: [] },
      ...prev,
    ]);
    setShowCreate(false);
    setFeedback({ type: "success", text: `Jadwal "${data.session.title}" berhasil dibuat.` });
  }

  async function handleStatusChange(sessionId, status) {
    const res = await fetch(`/api/training/${sessionId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    const data = await res.json();
    if (!res.ok) {
      setFeedback({ type: "error", text: data.error || "Gagal memperbarui status." });
      return;
    }
    setSessions((prev) =>
      prev.map((s) => (s.id === sessionId ? { ...s, status: data.session.status } : s))
    );
  }

  async function handleDelete(session) {
    if (!confirm(`Hapus jadwal "${session.title}"?`)) return;
    const res = await fetch(`/api/training/${session.id}`, { method: "DELETE" });
    if (!res.ok) {
      const data = await res.json();
      setFeedback({ type: "error", text: data.error || "Gagal menghapus jadwal." });
      return;
    }
    setSessions((prev) => prev.filter((s) => s.id !== session.id));
    setFeedback({ type: "success", text: `Jadwal "${session.title}" dihapus.` });
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <p className="text-[11px] font-extrabold uppercase tracking-wide text-[#b54814]">
            OPERASIONAL LATIHAN KLUB
          </p>
          <h1 className="text-[28px] font-extrabold text-[#1d221e] sm:text-[34px]">
            Jadwal Latihan
          </h1>
          <p className="text-[13px] font-medium text-[#62675d]">
            Atur sesi latihan reguler, pemilihan pelatih, peserta, dan pemantauan kehadiran.
          </p>
        </div>
        {canManage && (
          <Button onClick={() => setShowCreate((v) => !v)}>
            <Plus className="size-4" />
            Buat Jadwal Latihan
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
            placeholder="Judul sesi latihan"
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
            value={form.coachId}
            onChange={(e) => setForm({ ...form, coachId: e.target.value })}
          >
            {coaches.map((c) => (
              <option key={c.id} value={c.id}>
                {c.fullName}
              </option>
            ))}
          </Select>
          <Input
            type="date"
            required
            value={form.sessionDate}
            onChange={(e) => setForm({ ...form, sessionDate: e.target.value })}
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
            placeholder="Lokasi latihan"
            required
            value={form.location}
            onChange={(e) => setForm({ ...form, location: e.target.value })}
          />
          <div className="sm:col-span-2">
            <Textarea
              placeholder="Catatan latihan untuk atlet..."
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
            />
          </div>
          <div className="flex items-end gap-2">
            <Button type="submit" className="flex-1">
              Simpan Jadwal
            </Button>
            <Button variant="secondary" onClick={() => setShowCreate(false)}>
              Batal
            </Button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {sessions.map((ses) => (
          <div
            key={ses.id}
            className="flex flex-col justify-between gap-3 rounded-[16px] border border-[#e7e6e0] bg-white p-4"
          >
            <div>
              <div className="flex items-center justify-between gap-2">
                <Badge variant="yellow">{ses.discipline}</Badge>
                <Badge
                  variant={
                    ses.status === "completed"
                      ? "green"
                      : ses.status === "cancelled"
                      ? "red"
                      : "orange"
                  }
                >
                  {formatStatusLabelID(ses.status)}
                </Badge>
              </div>
              <h2 className="mt-2 text-[18px] font-extrabold text-[#1d221e]">{ses.title}</h2>
              <p className="mt-1 flex items-center gap-1.5 text-[12px] font-semibold text-[#62675d]">
                <CalendarDays className="size-3.5" />
                {formatDateID(ses.sessionDate)} · {ses.startTime}–{ses.endTime} WIB
              </p>
              <p className="mt-0.5 flex items-center gap-1.5 text-[12px] font-medium text-[#62675d]">
                <MapPin className="size-3.5" />
                {ses.location} · Pelatih: {ses.coachName}
              </p>
              {ses.notes && (
                <p className="mt-2 rounded-[9px] bg-[#f6f5f2] px-3 py-2 text-[11px] text-[#62675d]">
                  {ses.notes}
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#e7e6e0] pt-3">
              <Link
                href={`/dashboard/training/${ses.id}`}
                className="text-[12px] font-extrabold text-[#1d221e] hover:underline"
              >
                Peserta ({ses.participants.length}) & Detail →
              </Link>
              <div className="flex items-center gap-2">
                {canManage && (
                  <Select
                    aria-label={`Ubah status jadwal ${ses.title}`}
                    className="h-8 w-[128px] text-[11px]"
                    value={ses.status}
                    onChange={(e) => handleStatusChange(ses.id, e.target.value)}
                  >
                    <option value="scheduled">Terjadwal</option>
                    <option value="ongoing">Berlangsung</option>
                    <option value="completed">Selesai</option>
                    <option value="cancelled">Dibatalkan</option>
                  </Select>
                )}
                {canDelete && (
                  <Button
                    size="sm"
                    variant="danger"
                    aria-label={`Hapus jadwal ${ses.title}`}
                    onClick={() => handleDelete(ses)}
                  >
                    <Trash2 className="size-3.5" />
                  </Button>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
