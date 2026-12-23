"use client";

import { useState } from "react";
import Link from "next/link";
import { Plus } from "lucide-react";
import { ARCHERY_DISCIPLINES, DEFAULT_ARCHERY_DISCIPLINE } from "@/lib/config/club";
import { ROLES } from "@/lib/permissions/constants";
import { formatDateID, formatStatusLabelID } from "@/lib/utils/formatters";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";

export function CoachesManagerClient({ actor, initialCoaches }) {
  const [coaches, setCoaches] = useState(initialCoaches);
  const [showCreate, setShowCreate] = useState(false);
  const [feedback, setFeedback] = useState({ type: "", text: "" });
  const [form, setForm] = useState({
    coachCode: `PLT-00${initialCoaches.length + 1}`,
    fullName: "",
    email: "",
    phone: "",
    specialization: DEFAULT_ARCHERY_DISCIPLINE,
    certificationLevel: "Pelatih Klub",
    experienceYears: 2,
    password: "",
  });

  const isSuperAdmin = actor.role === ROLES.SUPER_ADMIN;

  async function handleCreate(e) {
    e.preventDefault();
    setFeedback({ type: "", text: "" });
    const res = await fetch("/api/coaches", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    const data = await res.json();
    if (!res.ok) {
      setFeedback({ type: "error", text: data.error || "Gagal menambahkan pelatih." });
      return;
    }
    setCoaches((prev) => [{ ...data.coach, athleteCount: 0, athletes: [], sessionsCount: 0 }, ...prev]);
    setShowCreate(false);
    setFeedback({ type: "success", text: `Pelatih ${data.coach.fullName} ditambahkan.` });
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <p className="text-[11px] font-extrabold uppercase tracking-wide text-[#b54814]">
            TIM KEPELATIHAN KLUB
          </p>
          <h1 className="text-[28px] font-extrabold text-[#1d221e] sm:text-[34px]">
            Manajemen Pelatih
          </h1>
          <p className="text-[13px] font-medium text-[#62675d]">
            Daftar pelatih aktif, spesialisasi busur, serta jumlah atlet binaan yang ditangani.
          </p>
        </div>
        {isSuperAdmin && (
          <Button onClick={() => setShowCreate((v) => !v)}>
            <Plus className="size-4" />
            Tambah Pelatih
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

      {showCreate && isSuperAdmin && (
        <form
          onSubmit={handleCreate}
          className="grid grid-cols-1 gap-3 rounded-[16px] border border-[#e7e6e0] bg-white p-4 sm:grid-cols-2 lg:grid-cols-3"
        >
          <Input
            placeholder="Kode Pelatih (PLT-003)"
            required
            value={form.coachCode}
            onChange={(e) => setForm({ ...form, coachCode: e.target.value })}
          />
          <Input
            placeholder="Nama lengkap pelatih"
            required
            value={form.fullName}
            onChange={(e) => setForm({ ...form, fullName: e.target.value })}
          />
          <Input
            type="email"
            placeholder="Email"
            required
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
          />
          <Select
            aria-label="Spesialisasi kategori busur"
            value={form.specialization}
            onChange={(e) => setForm({ ...form, specialization: e.target.value })}
          >
            {ARCHERY_DISCIPLINES.map((disc) => (
              <option key={disc} value={disc}>
                {disc}
              </option>
            ))}
          </Select>
          <Input
            aria-label="Sertifikasi pelatih"
            placeholder="Sertifikasi"
            value={form.certificationLevel}
            onChange={(e) => setForm({ ...form, certificationLevel: e.target.value })}
          />
          <Input
            aria-label="Nomor WhatsApp pelatih"
            placeholder="No. Telepon (opsional)"
            value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value })}
          />
          <Input
            aria-label="Password akun pelatih"
            type="password"
            placeholder="Password awal (default: PesanTrend2026!)"
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
          />
          <div className="flex gap-2">
            <Button type="submit" className="flex-1">
              Simpan Pelatih
            </Button>
            <Button variant="secondary" onClick={() => setShowCreate(false)}>
              Batal
            </Button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {coaches.map((coach) => (
          <div
            key={coach.id}
            className="flex flex-col justify-between gap-3 rounded-[16px] border border-[#e7e6e0] bg-white p-5"
          >
            <div>
              <div className="flex items-center justify-between">
                <Badge variant="yellow">{coach.coachCode}</Badge>
                <Badge variant={coach.status === "active" ? "green" : "default"}>
                  {formatStatusLabelID(coach.status)}
                </Badge>
              </div>
              <h2 className="mt-2 text-[20px] font-extrabold text-[#1d221e]">{coach.fullName}</h2>
              <p className="text-[12px] font-bold text-[#b54814]">
                Spesialisasi {coach.specialization} · {coach.certificationLevel}
              </p>
              <p className="mt-2 text-[12px] text-[#62675d]">{coach.bio || "Pelatih aktif klub."}</p>
            </div>

            <div className="grid grid-cols-3 gap-2 rounded-[10px] bg-[#f6f5f2] p-3 text-center">
              <div>
                <p className="text-[16px] font-extrabold text-[#1d221e]">{coach.athleteCount}</p>
                <p className="text-[10px] font-bold text-[#62675d]">Atlet Binaan</p>
              </div>
              <div>
                <p className="text-[16px] font-extrabold text-[#1d221e]">{coach.sessionsCount}</p>
                <p className="text-[10px] font-bold text-[#62675d]">Sesi Latihan</p>
              </div>
              <div>
                <p className="text-[16px] font-extrabold text-[#1d221e]">
                  {coach.experienceYears} th
                </p>
                <p className="text-[10px] font-bold text-[#62675d]">Pengalaman</p>
              </div>
            </div>

            <div className="flex items-center justify-between text-[11px] text-[#62675d]">
              <span>Bergabung {formatDateID(coach.joinedAt)}</span>
              <Link
                href={`/dashboard/coaches/${coach.id}`}
                className="font-extrabold text-[#1d221e] hover:underline"
              >
                Lihat Detail Pelatih →
              </Link>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
