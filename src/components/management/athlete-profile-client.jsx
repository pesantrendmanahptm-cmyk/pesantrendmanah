"use client";

import { useState } from "react";
import Link from "next/link";
import { ARCHERY_DISCIPLINES, DEFAULT_ARCHERY_DISCIPLINE } from "@/lib/config/club";
import { ROLES } from "@/lib/permissions/constants";
import { formatDateID, formatStatusLabelID } from "@/lib/utils/formatters";
import { Button } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";

export function AthleteProfileClient({ actor, detail, coaches }) {
  const [athlete, setAthlete] = useState(detail.athlete);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState({ type: "", text: "" });

  const [form, setForm] = useState({
    fullName: athlete.fullName || "",
    phone: athlete.phone || "",
    email: athlete.email || "",
    address: athlete.address || "",
    gender: athlete.gender || "male",
    dateOfBirth: athlete.dateOfBirth || "",
    ageYears: athlete.ageYears ?? "",
    schoolOrigin: athlete.schoolOrigin || "",
    primaryDiscipline: athlete.primaryDiscipline || DEFAULT_ARCHERY_DISCIPLINE,
    membershipStatus: athlete.membershipStatus || "active",
    coachId: athlete.coachId || "",
    notes: athlete.notes || "",
  });

  async function handleSave(e) {
    e.preventDefault();
    setSaving(true);
    setFeedback({ type: "", text: "" });

    const payload =
      actor.role === ROLES.MEMBER
        ? {
            fullName: form.fullName,
            phone: form.phone || null,
            address: form.address || null,
            gender: form.gender || null,
            dateOfBirth: form.dateOfBirth || null,
            ageYears: form.ageYears === "" ? null : Number(form.ageYears),
            schoolOrigin: form.schoolOrigin || null,
            primaryDiscipline: form.primaryDiscipline,
          }
        : {
            fullName: form.fullName,
            phone: form.phone || null,
            email: form.email || null,
            address: form.address || null,
            gender: form.gender || null,
            dateOfBirth: form.dateOfBirth || null,
            ageYears: form.ageYears === "" ? null : Number(form.ageYears),
            schoolOrigin: form.schoolOrigin || null,
            primaryDiscipline: form.primaryDiscipline,
            membershipStatus: form.membershipStatus,
            coachId: form.coachId || null,
            notes: form.notes || null,
          };

    try {
      const res = await fetch(`/api/members/${athlete.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: "error", text: data.error || "Gagal memperbarui profil." });
        return;
      }
      setAthlete({ ...athlete, ...data.member });
      setEditing(false);
      setFeedback({ type: "success", text: "Profil atlet berhasil disimpan." });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <p className="text-[11px] font-extrabold uppercase tracking-wide text-[#b54814]">
            PROFIL ATLET · {athlete.memberCode}
          </p>
          <h1 className="text-[28px] font-extrabold text-[#1d221e] sm:text-[34px]">
            {athlete.fullName}
          </h1>
          <p className="text-[13px] font-medium text-[#62675d]">
            {athlete.primaryDiscipline} · Pelatih: {athlete.coachName}
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" onClick={() => setEditing((v) => !v)}>
            {editing ? "Tutup Form" : "Edit Profil"}
          </Button>
          <Link
            href="/dashboard/scoring"
            className="inline-flex h-10 items-center justify-center rounded-[10px] bg-[#ffda42] px-4 text-[13px] font-extrabold text-[#1d221e]"
          >
            Catat Skor
          </Link>
        </div>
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

      {editing && (
        <form
          onSubmit={handleSave}
          className="grid grid-cols-1 gap-3 rounded-[16px] border border-[#e7e6e0] bg-white p-4 sm:grid-cols-2"
        >
          <div>
            <label htmlFor="ath-fullName" className="mb-1 block text-[11px] font-extrabold">
              Nama Lengkap
            </label>
            <Input
              id="ath-fullName"
              value={form.fullName}
              onChange={(e) => setForm({ ...form, fullName: e.target.value })}
              required
            />
          </div>
          <div>
            <label htmlFor="ath-discipline" className="mb-1 block text-[11px] font-extrabold">
              Disiplin Panahan
            </label>
            <Select
              id="ath-discipline"
              value={form.primaryDiscipline}
              onChange={(e) => setForm({ ...form, primaryDiscipline: e.target.value })}
            >
              {ARCHERY_DISCIPLINES.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <label htmlFor="ath-phone" className="mb-1 block text-[11px] font-extrabold">
              Nomor Telepon
            </label>
            <Input
              id="ath-phone"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
            />
          </div>
          <div>
            <label htmlFor="ath-dob" className="mb-1 block text-[11px] font-extrabold">
              Tanggal Lahir
            </label>
            <Input
              id="ath-dob"
              type="date"
              value={form.dateOfBirth}
              onChange={(e) => setForm({ ...form, dateOfBirth: e.target.value })}
            />
          </div>
          <div>
            <label htmlFor="ath-gender" className="mb-1 block text-[11px] font-extrabold">
              Jenis Kelamin
            </label>
            <Select
              id="ath-gender"
              value={form.gender}
              onChange={(e) => setForm({ ...form, gender: e.target.value })}
            >
              <option value="male">Laki-laki</option>
              <option value="female">Perempuan</option>
            </Select>
          </div>
          <div>
            <label htmlFor="ath-address" className="mb-1 block text-[11px] font-extrabold">
              Alamat
            </label>
            <Input
              id="ath-address"
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
            />
          </div>
          <div>
            <label htmlFor="ath-school" className="mb-1 block text-[11px] font-extrabold">
              Asal Sekolah / Instansi
            </label>
            <Input
              id="ath-school"
              value={form.schoolOrigin}
              onChange={(e) => setForm({ ...form, schoolOrigin: e.target.value })}
            />
          </div>
          <div>
            <label htmlFor="ath-age" className="mb-1 block text-[11px] font-extrabold">
              Usia (Tahun)
            </label>
            <Input
              id="ath-age"
              type="number"
              min={4}
              max={100}
              value={form.ageYears}
              onChange={(e) => setForm({ ...form, ageYears: e.target.value })}
            />
          </div>
          {actor.role !== ROLES.MEMBER && (
            <>
              <div>
                <label htmlFor="ath-coach" className="mb-1 block text-[11px] font-extrabold">
                  Pelatih Pendamping
                </label>
                <Select
                  id="ath-coach"
                  value={form.coachId}
                  onChange={(e) => setForm({ ...form, coachId: e.target.value })}
                >
                  <option value="">Belum ditentukan</option>
                  {coaches.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.fullName}
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <label htmlFor="ath-status" className="mb-1 block text-[11px] font-extrabold">
                  Status Anggota
                </label>
                <Select
                  id="ath-status"
                  value={form.membershipStatus}
                  onChange={(e) => setForm({ ...form, membershipStatus: e.target.value })}
                >
                  <option value="active">Aktif</option>
                  <option value="inactive">Nonaktif</option>
                  <option value="suspended">Ditangguhkan</option>
                  <option value="alumni">Alumni</option>
                </Select>
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="ath-notes" className="mb-1 block text-[11px] font-extrabold">
                  Catatan Pelatih
                </label>
                <Textarea
                  id="ath-notes"
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                />
              </div>
            </>
          )}
          <div className="flex gap-2 sm:col-span-2">
            <Button type="submit" disabled={saving}>
              {saving ? "Menyimpan..." : "Simpan Perubahan"}
            </Button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="rounded-[16px] border border-[#e7e6e0] bg-white p-4">
          <h2 className="text-[16px] font-extrabold text-[#1d221e]">Biodata Anggota</h2>
          <dl className="mt-3 flex flex-col gap-2 text-[12px]">
            <div className="flex justify-between">
              <dt className="text-[#62675d]">Member ID</dt>
              <dd className="font-bold">{athlete.memberCode}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-[#62675d]">Tanggal Lahir</dt>
              <dd className="font-bold">{formatDateID(athlete.dateOfBirth)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-[#62675d]">Usia</dt>
              <dd className="font-bold">
                {athlete.ageYears ? `${athlete.ageYears} tahun` : "-"}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-[#62675d]">Asal Sekolah</dt>
              <dd className="text-right font-bold">{athlete.schoolOrigin || "-"}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-[#62675d]">Alamat</dt>
              <dd className="text-right font-bold">{athlete.address || "-"}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-[#62675d]">Bergabung</dt>
              <dd className="font-bold">{formatDateID(athlete.joinDate)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-[#62675d]">Telepon</dt>
              <dd className="font-bold">{athlete.phone || "-"}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-[#62675d]">Status</dt>
              <dd>
                <Badge variant={athlete.membershipStatus === "active" ? "green" : "default"}>
                  {formatStatusLabelID(athlete.membershipStatus)}
                </Badge>
              </dd>
            </div>
          </dl>
          {athlete.notes && (
            <div className="mt-3 rounded-[10px] bg-[#f6f5f2] p-3 text-[12px] text-[#62675d]">
              {athlete.notes}
            </div>
          )}
        </div>

        <div className="rounded-[16px] border border-[#e7e6e0] bg-white p-4 lg:col-span-2">
          <h2 className="text-[16px] font-extrabold text-[#1d221e]">
            Riwayat Scoring & Kompetisi
          </h2>
          {detail.scoringHistory.length === 0 ? (
            <p className="mt-3 text-[12px] text-[#62675d]">Belum ada riwayat scoring.</p>
          ) : (
            <div className="mt-3 flex flex-col gap-2">
              {detail.scoringHistory.map((ses) => (
                <Link
                  key={ses.id}
                  href={`/dashboard/scoring/${ses.id}`}
                  className="flex items-center justify-between rounded-[10px] bg-[#f6f5f2] px-3 py-2.5"
                >
                  <div>
                    <p className="text-[13px] font-bold text-[#1d221e]">
                      {ses.discipline} · {ses.distanceMeters}m
                    </p>
                    <p className="text-[11px] text-[#62675d]">
                      {formatDateID(ses.sessionDate)} · Rata-rata {ses.averageArrow} / panah
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-[14px] font-extrabold text-[#1d221e]">
                      {ses.totalScore} poin
                    </span>
                    <Badge variant={ses.status === "verified" ? "green" : "yellow"}>
                      {formatStatusLabelID(ses.status)}
                    </Badge>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
