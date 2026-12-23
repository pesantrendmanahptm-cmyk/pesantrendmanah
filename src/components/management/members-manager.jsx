"use client";

import { useState } from "react";
import Link from "next/link";
import { Eye, Plus, Search, Trash2 } from "lucide-react";
import { ARCHERY_DISCIPLINES, DEFAULT_ARCHERY_DISCIPLINE } from "@/lib/config/club";
import { PERMISSIONS, ROLES } from "@/lib/permissions/constants";
import { hasPermission } from "@/lib/permissions/matrix";
import { formatDateID, formatStatusLabelID } from "@/lib/utils/formatters";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";

export function MembersManagerClient({ actor, initialMembers, coaches, initialSearch = "" }) {
  const [members, setMembers] = useState(initialMembers);
  const [search, setSearch] = useState(initialSearch);
  const [disciplineFilter, setDisciplineFilter] = useState("");
  const [page, setPage] = useState(1);
  const [showCreate, setShowCreate] = useState(false);
  const [feedback, setFeedback] = useState({ type: "", text: "" });
  const [submitting, setSubmitting] = useState(false);

  const canCreate = hasPermission(actor.role, PERMISSIONS.MEMBERS_CREATE);
  const canDelete = hasPermission(actor.role, PERMISSIONS.MEMBERS_DELETE);

  const [form, setForm] = useState({
    memberCode: `PTM-2026-0${initialMembers.length + 11}`,
    fullName: "",
    gender: "male",
    phone: "",
    email: "",
    primaryDiscipline: DEFAULT_ARCHERY_DISCIPLINE,
    coachId: coaches[0]?.id || "",
    notes: "",
  });

  const filtered = members.filter((m) => {
    const q = search.trim().toLowerCase();
    if (
      q &&
      !m.fullName.toLowerCase().includes(q) &&
      !m.memberCode.toLowerCase().includes(q)
    ) {
      return false;
    }
    if (disciplineFilter && m.primaryDiscipline !== disciplineFilter) return false;
    return true;
  });

  const pageSize = 6;
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const paginated = filtered.slice((page - 1) * pageSize, page * pageSize);

  async function handleCreate(e) {
    e.preventDefault();
    setSubmitting(true);
    setFeedback({ type: "", text: "" });
    try {
      const res = await fetch("/api/members", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          email: form.email || null,
          coachId: form.coachId || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: "error", text: data.error || "Gagal menambahkan anggota." });
        return;
      }
      const coachObj = coaches.find((c) => c.id === data.member.coachId);
      setMembers((prev) => [
        { ...data.member, coachName: coachObj?.fullName || "Belum ditentukan" },
        ...prev,
      ]);
      setShowCreate(false);
      setFeedback({ type: "success", text: `Atlet ${data.member.fullName} ditambahkan.` });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(member) {
    if (!confirm(`Hapus profil atlet "${member.fullName}"?`)) return;
    const res = await fetch(`/api/members/${member.id}`, { method: "DELETE" });
    const data = await res.json();
    if (!res.ok) {
      setFeedback({ type: "error", text: data.error || "Gagal menghapus anggota." });
      return;
    }
    setMembers((prev) => prev.filter((m) => m.id !== member.id));
    setFeedback({ type: "success", text: `Profil ${member.fullName} dihapus.` });
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <p className="text-[11px] font-extrabold uppercase tracking-wide text-[#b54814]">
            DATA ANGGOTA & PROFIL ATLET
          </p>
          <h1 className="text-[28px] font-extrabold tracking-tight text-[#1d221e] sm:text-[34px]">
            {actor.role === ROLES.MEMBER ? "Profil Atlet Saya" : "Manajemen Anggota"}
          </h1>
          <p className="text-[13px] font-medium text-[#62675d]">
            {actor.role === ROLES.COACH
              ? "Menampilkan atlet binaan yang berada dalam kewenangan Anda."
              : actor.role === ROLES.MEMBER
              ? "Lihat dan perbarui informasi profil panahan pribadi Anda."
              : "Kelola profil lengkap atlet, disiplin panahan, dan pelatih pendamping."}
          </p>
        </div>
        {canCreate && (
          <Button onClick={() => setShowCreate((v) => !v)}>
            <Plus className="size-4" />
            Tambah Atlet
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

      {showCreate && canCreate && (
        <form
          onSubmit={handleCreate}
          className="grid grid-cols-1 gap-3 rounded-[16px] border border-[#e7e6e0] bg-white p-4 sm:grid-cols-2 lg:grid-cols-3"
        >
          <Input
            placeholder="Member ID (PTM-2026-...)"
            required
            value={form.memberCode}
            onChange={(e) => setForm({ ...form, memberCode: e.target.value })}
          />
          <Input
            placeholder="Nama lengkap atlet"
            required
            value={form.fullName}
            onChange={(e) => setForm({ ...form, fullName: e.target.value })}
          />
          <Input
            placeholder="No. Telepon"
            value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value })}
          />
          <Select
            value={form.primaryDiscipline}
            onChange={(e) => setForm({ ...form, primaryDiscipline: e.target.value })}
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
            <option value="">Pilih Pelatih</option>
            {coaches.map((c) => (
              <option key={c.id} value={c.id}>
                {c.fullName}
              </option>
            ))}
          </Select>
          <div className="flex gap-2">
            <Button type="submit" disabled={submitting} className="flex-1">
              {submitting ? "Menyimpan..." : "Simpan Atlet"}
            </Button>
            <Button variant="secondary" onClick={() => setShowCreate(false)}>
              Batal
            </Button>
          </div>
        </form>
      )}

      <div className="rounded-[16px] border border-[#e7e6e0] bg-white p-4">
        {actor.role !== ROLES.MEMBER && (
          <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="relative">
              <Search className="absolute left-3 top-3 size-4 text-[#62675d]" />
              <Input
                className="pl-9"
                placeholder="Cari nama atau Member ID..."
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
              />
            </div>
            <Select
              value={disciplineFilter}
              onChange={(e) => {
                setDisciplineFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="">Semua Disiplin Panahan</option>
              {ARCHERY_DISCIPLINES.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </Select>
          </div>
        )}

        {paginated.length === 0 ? (
          <div className="rounded-[12px] bg-[#f6f5f2] p-6 text-center text-[13px] font-semibold text-[#62675d]">
            Tidak ada data anggota yang sesuai filter.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
            {paginated.map((m) => (
              <div
                key={m.id}
                className="flex flex-col justify-between gap-3 rounded-[14px] border border-[#e7e6e0] bg-[#f6f5f2]/60 p-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <span className="rounded-[7px] bg-[#fff4c5] px-2 py-0.5 text-[10px] font-extrabold text-[#6b5111]">
                      {m.memberCode}
                    </span>
                    <Badge variant={m.membershipStatus === "active" ? "green" : "red"}>
                      {formatStatusLabelID(m.membershipStatus)}
                    </Badge>
                  </div>
                  <h3 className="mt-2 text-[17px] font-extrabold text-[#1d221e]">{m.fullName}</h3>
                  <p className="text-[12px] font-semibold text-[#b54814]">{m.primaryDiscipline}</p>
                  <p className="mt-1 text-[11px] font-medium text-[#62675d]">
                    Pelatih: {m.coachName || "-"} · Bergabung {formatDateID(m.joinDate)}
                  </p>
                </div>

                <div className="flex items-center justify-between gap-2 border-t border-[#e7e6e0] pt-3">
                  <Link
                    href={`/dashboard/members/${m.id}`}
                    className="inline-flex h-9 items-center gap-1.5 rounded-[9px] bg-[#ffda42] px-3 text-[12px] font-extrabold text-[#1d221e] hover:bg-[#ffd11a]"
                  >
                    <Eye className="size-3.5" />
                    Detail Atlet
                  </Link>
                  {canDelete && (
                    <Button
                      size="sm"
                      variant="danger"
                      aria-label={`Hapus profil ${m.fullName}`}
                      onClick={() => handleDelete(m)}
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {filtered.length > pageSize && (
          <div className="mt-4 flex items-center justify-between text-[12px] font-semibold text-[#62675d]">
            <span>
              Hal {page} dari {totalPages}
            </span>
            <div className="flex gap-2">
              <Button
                size="sm"
                variant="secondary"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
              >
                Sebelumnya
              </Button>
              <Button
                size="sm"
                variant="secondary"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                Berikutnya
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
