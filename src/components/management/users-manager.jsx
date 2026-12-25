"use client";

import { useState } from "react";
import Link from "next/link";
import { Plus, Search, UserCheck, UserCog } from "lucide-react";
import { ROLE_LABELS, ROLES } from "@/lib/permissions/constants";
import { formatDateID, formatStatusLabelID } from "@/lib/utils/formatters";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";

export function UsersManagerClient({ initialUsers }) {
  const [users, setUsers] = useState(initialUsers);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);
  const [showCreate, setShowCreate] = useState(false);
  const [feedback, setFeedback] = useState({ type: "", text: "" });
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    fullName: "",
    email: "",
    phone: "",
    primaryRole: ROLES.MEMBER,
    status: "active",
    password: "",
  });

  const pageSize = 6;
  const filtered = users.filter((u) => {
    const q = search.trim().toLowerCase();
    if (q && !u.fullName.toLowerCase().includes(q) && !u.email.toLowerCase().includes(q)) {
      return false;
    }
    if (roleFilter && u.primaryRole !== roleFilter) return false;
    if (statusFilter && u.status !== statusFilter) return false;
    return true;
  });

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const paginated = filtered.slice((page - 1) * pageSize, page * pageSize);
  const superAdminCount = users.filter((u) => u.primaryRole === ROLES.SUPER_ADMIN).length;
  const coachCount = users.filter((u) => u.primaryRole === ROLES.COACH).length;
  const memberCount = users.filter((u) => u.primaryRole === ROLES.MEMBER).length;
  const guestCount = users.filter((u) => u.primaryRole === ROLES.GUEST).length;

  async function handleCreateUser(e) {
    e.preventDefault();
    setSubmitting(true);
    setFeedback({ type: "", text: "" });
    try {
      const res = await fetch("/api/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: "error", text: data.error || "Gagal menambah pengguna." });
        return;
      }
      setUsers((prev) => [data.user, ...prev]);
      setForm({
        fullName: "",
        email: "",
        phone: "",
        primaryRole: ROLES.MEMBER,
        status: "active",
        password: "",
      });
      setShowCreate(false);
      setFeedback({ type: "success", text: `Pengguna ${data.user.fullName} berhasil dibuat.` });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleUpdateUser(userId, patch) {
    setFeedback({ type: "", text: "" });
    const res = await fetch(`/api/users/${userId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    const data = await res.json();
    if (!res.ok) {
      setFeedback({ type: "error", text: data.error || "Gagal memperbarui pengguna." });
      return;
    }
    setUsers((prev) => prev.map((u) => (u.id === userId ? data.user : u)));
    setFeedback({ type: "success", text: `Data ${data.user.fullName} diperbarui.` });
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <p className="text-[11px] font-extrabold uppercase tracking-wide text-[#b54814]">
            ADMINISTRASI AKUN · SUPER ADMIN
          </p>
          <h1 className="text-[28px] font-extrabold tracking-tight text-[#1d221e] sm:text-[34px]">
            Manajemen Pengguna
          </h1>
          <p className="text-[13px] font-medium text-[#62675d]">
            Kelola akun, assign role, serta aktivasi atau penangguhan akses anggota & pelatih.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/dashboard/membership"
            className="inline-flex h-10 items-center justify-center gap-2 rounded-[10px] border border-[#e7e6e0] bg-white px-3.5 text-[12px] font-extrabold text-[#1d221e] hover:bg-[#fff4c5]"
          >
            <UserCheck className="size-4 text-[#b54814]" />
            Verifikasi & Paket Klub
          </Link>
          <Button onClick={() => setShowCreate((v) => !v)}>
            <Plus className="size-4" />
            Tambah Pengguna
          </Button>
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

      {showCreate && (
        <form
          onSubmit={handleCreateUser}
          className="grid grid-cols-1 gap-3 rounded-[16px] border border-[#e7e6e0] bg-white p-4 sm:grid-cols-2 lg:grid-cols-6"
        >
          <Input
            aria-label="Nama lengkap"
            placeholder="Nama lengkap"
            required
            value={form.fullName}
            onChange={(e) => setForm({ ...form, fullName: e.target.value })}
          />
          <Input
            aria-label="Email pengguna"
            type="email"
            placeholder="Email"
            required
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
          />
          <Input
            aria-label="Nomor telepon"
            placeholder="No. Telepon"
            value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value })}
          />
          <Select
            aria-label="Role pengguna baru"
            value={form.primaryRole}
            onChange={(e) => setForm({ ...form, primaryRole: e.target.value })}
          >
            <option value={ROLES.MEMBER}>Anggota</option>
            <option value={ROLES.COACH}>Pelatih</option>
            <option value={ROLES.GUEST}>Tamu</option>
            <option value={ROLES.SUPER_ADMIN}>Super Admin</option>
          </Select>
          <Input
            aria-label="Password awal opsional"
            type="password"
            placeholder="Password (default: PesanTrend2026!)"
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
          />
          <div className="flex gap-2">
            <Button type="submit" disabled={submitting} className="flex-1">
              {submitting ? "Menyimpan..." : "Simpan"}
            </Button>
            <Button variant="secondary" onClick={() => setShowCreate(false)}>
              Batal
            </Button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-[14px] border border-[#e7e6e0] bg-white px-4 py-3">
          <p className="text-[11px] font-extrabold uppercase tracking-wide text-[#b54814]">
            TABEL: super_admin_profiles
          </p>
          <p className="mt-1 text-[22px] font-extrabold text-[#1d221e]">{superAdminCount} Akun</p>
          <p className="text-[11px] font-medium text-[#62675d]">Super Admin terdaftar</p>
        </div>
        <div className="rounded-[14px] border border-[#e7e6e0] bg-white px-4 py-3">
          <p className="text-[11px] font-extrabold uppercase tracking-wide text-[#b54814]">
            TABEL: coach_profiles
          </p>
          <p className="mt-1 text-[22px] font-extrabold text-[#1d221e]">{coachCount} Akun</p>
          <p className="text-[11px] font-medium text-[#62675d]">Pelatih terdaftar</p>
        </div>
        <div className="rounded-[14px] border border-[#e7e6e0] bg-white px-4 py-3">
          <p className="text-[11px] font-extrabold uppercase tracking-wide text-[#b54814]">
            TABEL: athlete_profiles
          </p>
          <p className="mt-1 text-[22px] font-extrabold text-[#1d221e]">{memberCount} Akun</p>
          <p className="text-[11px] font-medium text-[#62675d]">Anggota resmi</p>
        </div>
        <div className="rounded-[14px] border border-[#e7e6e0] bg-white px-4 py-3">
          <p className="text-[11px] font-extrabold uppercase tracking-wide text-[#6b5111]">
            AKUN TAMU (BELUM ANGGOTA)
          </p>
          <p className="mt-1 text-[22px] font-extrabold text-[#1d221e]">{guestCount} Akun</p>
          <p className="text-[11px] font-medium text-[#62675d]">Tamu terdaftar di portal</p>
        </div>
      </div>

      <div className="rounded-[16px] border border-[#e7e6e0] bg-white p-4">
        <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="relative">
            <Search className="absolute left-3 top-3 size-4 text-[#62675d]" />
            <Input
              className="pl-9"
              placeholder="Cari nama atau email..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
          </div>
          <Select
            value={roleFilter}
            onChange={(e) => {
              setRoleFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="">Semua Role</option>
            <option value={ROLES.SUPER_ADMIN}>Super Admin</option>
            <option value={ROLES.COACH}>Pelatih</option>
            <option value={ROLES.MEMBER}>Anggota</option>
            <option value={ROLES.GUEST}>Tamu</option>
          </Select>
          <Select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="">Semua Status</option>
            <option value="active">Aktif</option>
            <option value="inactive">Nonaktif</option>
            <option value="suspended">Ditangguhkan</option>
          </Select>
        </div>

        <div className="hidden overflow-x-auto md:block">
          <table className="w-full text-left">
            <thead>
              <tr className="bg-[#f6f5f2] text-[11px] font-extrabold text-[#62675d]">
                <th className="rounded-l-[8px] px-3 py-2.5">PENGGUNA</th>
                <th className="px-3 py-2.5">ROLE</th>
                <th className="px-3 py-2.5">STATUS</th>
                <th className="px-3 py-2.5">TERDAFTAR</th>
                <th className="rounded-r-[8px] px-3 py-2.5 text-right">AKSI</th>
              </tr>
            </thead>
            <tbody className="text-[12px]">
              {paginated.map((u, idx) => (
                <tr key={u.id} className={idx % 2 === 1 ? "bg-[#f6f5f2]" : "bg-white"}>
                  <td className="rounded-l-[8px] px-3 py-3">
                    <p className="font-bold text-[#1d221e]">{u.fullName}</p>
                    <p className="text-[11px] text-[#62675d]">{u.email}</p>
                    {u.roleTable && (
                      <p className="mt-0.5 text-[10px] font-bold text-[#825500]">
                        {u.roleCode ? `${u.roleCode} · ` : ""}
                        {u.roleTable}
                      </p>
                    )}
                  </td>
                  <td className="px-3 py-3">
                    <Select
                      aria-label={`Ubah role untuk ${u.fullName}`}
                      className="h-8 w-[140px] text-[11px]"
                      value={u.primaryRole}
                      onChange={(e) => handleUpdateUser(u.id, { primaryRole: e.target.value })}
                    >
                      <option value={ROLES.SUPER_ADMIN}>{ROLE_LABELS[ROLES.SUPER_ADMIN]}</option>
                      <option value={ROLES.COACH}>{ROLE_LABELS[ROLES.COACH]}</option>
                      <option value={ROLES.MEMBER}>{ROLE_LABELS[ROLES.MEMBER]}</option>
                      <option value={ROLES.GUEST}>{ROLE_LABELS[ROLES.GUEST]}</option>
                    </Select>
                  </td>
                  <td className="px-3 py-3">
                    <Badge variant={u.status === "active" ? "green" : "red"}>
                      {formatStatusLabelID(u.status)}
                    </Badge>
                  </td>
                  <td className="px-3 py-3 font-medium text-[#62675d]">
                    {formatDateID(u.createdAt)}
                  </td>
                  <td className="rounded-r-[8px] px-3 py-3 text-right">
                    <Button
                      size="sm"
                      variant={u.status === "active" ? "danger" : "primary"}
                      onClick={() =>
                        handleUpdateUser(u.id, {
                          status: u.status === "active" ? "inactive" : "active",
                        })
                      }
                    >
                      <UserCog className="size-3.5" />
                      {u.status === "active" ? "Nonaktifkan" : "Aktifkan"}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Mobile Cards */}
        <div className="flex flex-col gap-2.5 md:hidden">
          {paginated.map((u) => (
            <div key={u.id} className="rounded-[12px] bg-[#f6f5f2] p-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-[13px] font-bold text-[#1d221e]">{u.fullName}</p>
                  <p className="text-[11px] text-[#62675d]">{u.email}</p>
                  {u.roleTable && (
                    <p className="mt-0.5 text-[10px] font-bold text-[#825500]">
                      {u.roleCode ? `${u.roleCode} · ` : ""}
                      {u.roleTable}
                    </p>
                  )}
                </div>
                <Badge variant={u.status === "active" ? "green" : "red"}>
                  {formatStatusLabelID(u.status)}
                </Badge>
              </div>
              <div className="mt-2.5 flex items-center gap-2">
                <Select
                  aria-label={`Ubah role ${u.fullName}`}
                  className="h-9 text-[12px]"
                  value={u.primaryRole}
                  onChange={(e) => handleUpdateUser(u.id, { primaryRole: e.target.value })}
                >
                  <option value={ROLES.SUPER_ADMIN}>Super Admin</option>
                  <option value={ROLES.COACH}>Pelatih</option>
                  <option value={ROLES.MEMBER}>Anggota</option>
                  <option value={ROLES.GUEST}>Tamu</option>
                </Select>
                <Button
                  size="sm"
                  variant={u.status === "active" ? "danger" : "primary"}
                  onClick={() =>
                    handleUpdateUser(u.id, {
                      status: u.status === "active" ? "inactive" : "active",
                    })
                  }
                >
                  {u.status === "active" ? "Nonaktifkan" : "Aktifkan"}
                </Button>
              </div>
            </div>
          ))}
        </div>

        <div className="mt-4 flex items-center justify-between text-[12px] font-semibold text-[#62675d]">
          <span>
            Menampilkan {paginated.length} dari {filtered.length} pengguna
          </span>
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="secondary"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
            >
              Sebelumnya
            </Button>
            <span>
              Hal {page} / {totalPages}
            </span>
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
      </div>
    </div>
  );
}
