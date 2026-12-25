"use client";

import { useState } from "react";
import { Check, Edit3, MessageCircle, Plus, Trash2, UserCheck, X } from "lucide-react";
import { CLUB_INFO, buildWhatsAppUrl } from "@/lib/config/club";
import { formatDateTimeID } from "@/lib/utils/formatters";
import { Button } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";

const EMPTY_PKG_FORM = {
  id: null,
  code: "",
  name: "",
  tagline: "",
  priceLabel: "Konsultasi biaya via WhatsApp Admin",
  benefitsText: "",
  sortOrder: 1,
  isActive: true,
};

export function MembershipAdminClient({
  initialPackages = [],
  initialApplications = [],
  coaches = [],
}) {
  const [packages, setPackages] = useState(initialPackages);
  const [applications, setApplications] = useState(initialApplications);
  const [appFilter, setAppFilter] = useState("pending");
  const [coachMap, setCoachMap] = useState({});
  const [notesMap, setNotesMap] = useState({});
  const [reviewingId, setReviewingId] = useState(null);

  const [showPkgForm, setShowPkgForm] = useState(false);
  const [pkgForm, setPkgForm] = useState(EMPTY_PKG_FORM);
  const [savingPkg, setSavingPkg] = useState(false);
  const [feedback, setFeedback] = useState({ type: "", text: "" });

  const filteredApps = applications.filter((a) => (!appFilter ? true : a.status === appFilter));
  const pendingCount = applications.filter((a) => a.status === "pending").length;

  function openCreatePackage() {
    setPkgForm({ ...EMPTY_PKG_FORM, sortOrder: packages.length + 1 });
    setShowPkgForm(true);
    setFeedback({ type: "", text: "" });
  }

  function openEditPackage(pkg) {
    setPkgForm({
      id: pkg.id,
      code: pkg.code || "",
      name: pkg.name || "",
      tagline: pkg.tagline || "",
      priceLabel: pkg.priceLabel || "",
      benefitsText: Array.isArray(pkg.benefits) ? pkg.benefits.join("\n") : "",
      sortOrder: Number(pkg.sortOrder ?? 1),
      isActive: Boolean(pkg.isActive),
    });
    setShowPkgForm(true);
    setFeedback({ type: "", text: "" });
  }

  async function handleSavePackage(e) {
    e.preventDefault();
    setSavingPkg(true);
    setFeedback({ type: "", text: "" });
    try {
      const url = pkgForm.id
        ? `/api/membership/packages/${pkgForm.id}`
        : "/api/membership/packages";
      const method = pkgForm.id ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: pkgForm.code || undefined,
          name: pkgForm.name,
          tagline: pkgForm.tagline,
          priceLabel: pkgForm.priceLabel,
          benefits: pkgForm.benefitsText,
          sortOrder: Number(pkgForm.sortOrder || 1),
          isActive: Boolean(pkgForm.isActive),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: "error", text: data.error || "Gagal menyimpan paket." });
        return;
      }
      if (pkgForm.id) {
        setPackages((prev) => prev.map((p) => (p.id === pkgForm.id ? data.package : p)));
        setFeedback({ type: "success", text: `Paket "${data.package.name}" diperbarui.` });
      } else {
        setPackages((prev) => [...prev, data.package]);
        setFeedback({ type: "success", text: `Paket "${data.package.name}" berhasil ditambahkan.` });
      }
      setShowPkgForm(false);
      setPkgForm(EMPTY_PKG_FORM);
    } finally {
      setSavingPkg(false);
    }
  }

  async function handleDeletePackage(pkg) {
    if (!confirm(`Hapus paket "${pkg.name}"?`)) return;
    setFeedback({ type: "", text: "" });
    const res = await fetch(`/api/membership/packages/${pkg.id}`, { method: "DELETE" });
    const data = await res.json();
    if (!res.ok) {
      setFeedback({ type: "error", text: data.error || "Gagal menghapus paket." });
      return;
    }
    setPackages((prev) => prev.filter((p) => p.id !== pkg.id));
    setFeedback({ type: "success", text: `Paket "${pkg.name}" dihapus.` });
  }

  async function handleReview(app, decision) {
    setReviewingId(app.id);
    setFeedback({ type: "", text: "" });
    try {
      const res = await fetch(`/api/membership/applications/${app.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          decision,
          coachId: coachMap[app.id] || null,
          adminNotes: notesMap[app.id] || "",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: "error", text: data.error || "Gagal memproses verifikasi." });
        return;
      }
      setApplications((prev) => prev.map((a) => (a.id === app.id ? data.application : a)));
      setFeedback({
        type: "success",
        text:
          decision === "approved"
            ? `${app.fullName} resmi diverifikasi menjadi Anggota klub dan profil atletnya telah dibuat.`
            : `Pengajuan ${app.fullName} ditolak.`,
      });
    } finally {
      setReviewingId(null);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <p className="text-[11px] font-extrabold uppercase tracking-wide text-[#b54814]">
            PENDAFTARAN & PAKET KLUB · SUPER ADMIN
          </p>
          <h1 className="text-[28px] font-extrabold tracking-tight text-[#1d221e] sm:text-[34px]">
            Verifikasi Anggota & Paket Klub
          </h1>
          <p className="text-[13px] font-medium text-[#62675d]">
            Setujui pengajuan Tamu menjadi Anggota resmi setelah konfirmasi WhatsApp, dan kelola
            paket pendaftaran klub.
          </p>
        </div>

        <Button onClick={openCreatePackage}>
          <Plus className="size-4" />
          Tambah Paket Baru
        </Button>
      </div>

      {feedback.text && (
        <div
          className={`rounded-[12px] px-4 py-3 text-[12.5px] font-bold ${
            feedback.type === "error"
              ? "bg-[#fbe9e8] text-[#a83332]"
              : "bg-[#e7f3e9] text-[#226247]"
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Bagian 1: Antrean Verifikasi Pengajuan Anggota */}
      <section className="rounded-[18px] border border-[#e7e6e0] bg-white p-5">
        <div className="mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2.5">
            <UserCheck className="size-5 text-[#b54814]" />
            <div>
              <h2 className="text-[18px] font-extrabold text-[#1d221e]">
                Pengajuan Calon Anggota ({pendingCount} Menunggu)
              </h2>
              <p className="text-[12px] font-medium text-[#62675d]">
                Periksa data diri lengkap (alamat, usia, asal sekolah, minat busur) sebelum aktivasi.
              </p>
            </div>
          </div>

          <Select
            aria-label="Filter status pengajuan"
            className="w-full sm:w-[210px]"
            value={appFilter}
            onChange={(e) => setAppFilter(e.target.value)}
          >
            <option value="pending">Menunggu Verifikasi ({pendingCount})</option>
            <option value="">Semua Pengajuan ({applications.length})</option>
            <option value="approved">Disetujui</option>
            <option value="rejected">Ditolak</option>
          </Select>
        </div>

        {filteredApps.length === 0 ? (
          <div className="rounded-[12px] bg-[#f6f5f2] px-4 py-8 text-center text-[13px] font-semibold text-[#62675d]">
            Belum ada pengajuan pada kategori ini.
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {filteredApps.map((app) => {
              const chatApplicantUrl = buildWhatsAppUrl(
                app.phone,
                `Assalamu'alaikum ${app.fullName}, saya Admin ${CLUB_INFO.name} menindaklanjuti pengajuan pendaftaran Anda untuk ${app.packageName}.`
              );

              return (
                <div
                  key={app.id}
                  className="rounded-[14px] border border-[#e7e6e0] bg-[#f6f5f2] p-4"
                >
                  <div className="flex flex-col justify-between gap-3 lg:flex-row lg:items-start">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge
                          variant={
                            app.status === "approved"
                              ? "green"
                              : app.status === "rejected"
                              ? "red"
                              : "yellow"
                          }
                        >
                          {app.status === "approved"
                            ? "Disetujui"
                            : app.status === "rejected"
                            ? "Ditolak"
                            : "Menunggu Verifikasi"}
                        </Badge>
                        <Badge variant="orange">{app.packageName}</Badge>
                        <span className="text-[11px] font-semibold text-[#62675d]">
                          {formatDateTimeID(app.createdAt)}
                        </span>
                      </div>

                      <h3 className="text-[17px] font-extrabold text-[#1d221e]">
                        {app.fullName}{" "}
                        <span className="text-[12px] font-semibold text-[#62675d]">
                          ({app.email})
                        </span>
                      </h3>

                      <div className="grid grid-cols-1 gap-x-6 gap-y-1 text-[12px] text-[#1d221e] sm:grid-cols-2">
                        <p>
                          <span className="font-bold text-[#62675d]">No. WA:</span> {app.phone}
                        </p>
                        <p>
                          <span className="font-bold text-[#62675d]">Usia:</span> {app.ageYears} tahun
                        </p>
                        <p>
                          <span className="font-bold text-[#62675d]">Asal Sekolah/Instansi:</span>{" "}
                          {app.schoolOrigin}
                        </p>
                        <p>
                          <span className="font-bold text-[#62675d]">Minat Busur:</span>{" "}
                          {app.preferredDiscipline}
                        </p>
                        <p className="sm:col-span-2">
                          <span className="font-bold text-[#62675d]">Alamat:</span> {app.address}
                        </p>
                        {app.notes && (
                          <p className="sm:col-span-2">
                            <span className="font-bold text-[#62675d]">Catatan:</span> {app.notes}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex w-full shrink-0 flex-col gap-2 lg:w-[290px]">
                      <a
                        href={chatApplicantUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex h-9 items-center justify-center gap-1.5 rounded-[9px] border border-[#226247]/30 bg-[#e7f3e9] px-3 text-[12px] font-extrabold text-[#226247] hover:bg-[#d5ebd8]"
                      >
                        <MessageCircle className="size-3.5" />
                        Chat Pendaftar di WhatsApp
                      </a>

                      {app.status === "pending" && (
                        <>
                          <Select
                            aria-label={`Pilih pelatih untuk ${app.fullName}`}
                            className="h-9 bg-white text-[12px]"
                            value={coachMap[app.id] || ""}
                            onChange={(e) =>
                              setCoachMap((prev) => ({ ...prev, [app.id]: e.target.value }))
                            }
                          >
                            <option value="">Pelatih Pendamping (Opsional)</option>
                            {coaches.map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.fullName}
                              </option>
                            ))}
                          </Select>
                          <Input
                            className="h-9 bg-white text-[12px]"
                            placeholder="Catatan verifikasi (opsional)"
                            value={notesMap[app.id] || ""}
                            onChange={(e) =>
                              setNotesMap((prev) => ({ ...prev, [app.id]: e.target.value }))
                            }
                          />
                          <div className="flex gap-2">
                            <Button
                              size="sm"
                              className="flex-1"
                              disabled={reviewingId === app.id}
                              onClick={() => handleReview(app, "approved")}
                            >
                              <Check className="size-3.5" />
                              {reviewingId === app.id ? "Memproses..." : "Setujui Jadi Anggota"}
                            </Button>
                            <Button
                              size="sm"
                              variant="danger"
                              disabled={reviewingId === app.id}
                              onClick={() => handleReview(app, "rejected")}
                            >
                              <X className="size-3.5" />
                              Tolak
                            </Button>
                          </div>
                        </>
                      )}

                      {app.status !== "pending" && app.adminNotes && (
                        <p className="rounded-[8px] bg-white px-2.5 py-1.5 text-[11px] font-medium text-[#62675d]">
                          Catatan: {app.adminNotes}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Bagian 2: Kelola Paket Pendaftaran Klub */}
      <section className="rounded-[18px] border border-[#e7e6e0] bg-white p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-[18px] font-extrabold text-[#1d221e]">
              Paket Pendaftaran Klub ({packages.length})
            </h2>
            <p className="text-[12px] font-medium text-[#62675d]">
              Ubah nama paket, keterangan biaya, dan rincian fasilitas yang tampil di akun Tamu.
            </p>
          </div>
          <Button size="sm" variant="secondary" onClick={openCreatePackage}>
            <Plus className="size-3.5" />
            Paket Baru
          </Button>
        </div>

        {showPkgForm && (
          <form
            onSubmit={handleSavePackage}
            className="mb-5 grid grid-cols-1 gap-3 rounded-[14px] border border-[#ffda42] bg-[#fffdf4] p-4 sm:grid-cols-2"
          >
            <p className="text-[14px] font-extrabold text-[#1d221e] sm:col-span-2">
              {pkgForm.id ? "Edit Paket Pendaftaran" : "Tambah Paket Pendaftaran Baru"}
            </p>
            <div>
              <label className="mb-1 block text-[11px] font-extrabold text-[#1d221e]">
                Nama Paket
              </label>
              <Input
                required
                placeholder="Mis. Paket Pelajar / Pemula"
                value={pkgForm.name}
                onChange={(e) => setPkgForm({ ...pkgForm, name: e.target.value })}
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-extrabold text-[#1d221e]">
                Kode Paket
              </label>
              <Input
                placeholder="Mis. PKG-PELAJAR"
                value={pkgForm.code}
                onChange={(e) => setPkgForm({ ...pkgForm, code: e.target.value })}
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-extrabold text-[#1d221e]">
                Keterangan Biaya / Harga
              </label>
              <Input
                required
                placeholder="Mis. Konsultasi biaya via WhatsApp Admin"
                value={pkgForm.priceLabel}
                onChange={(e) => setPkgForm({ ...pkgForm, priceLabel: e.target.value })}
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-[11px] font-extrabold text-[#1d221e]">
                  Urutan
                </label>
                <Input
                  type="number"
                  min={0}
                  value={pkgForm.sortOrder}
                  onChange={(e) => setPkgForm({ ...pkgForm, sortOrder: e.target.value })}
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-extrabold text-[#1d221e]">
                  Status Paket
                </label>
                <Select
                  value={pkgForm.isActive ? "active" : "inactive"}
                  onChange={(e) =>
                    setPkgForm({ ...pkgForm, isActive: e.target.value === "active" })
                  }
                >
                  <option value="active">Aktif</option>
                  <option value="inactive">Nonaktif</option>
                </Select>
              </div>
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-[11px] font-extrabold text-[#1d221e]">
                Deskripsi Singkat
              </label>
              <Input
                placeholder="Penjelasan singkat siapa yang cocok memakai paket ini"
                value={pkgForm.tagline}
                onChange={(e) => setPkgForm({ ...pkgForm, tagline: e.target.value })}
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-[11px] font-extrabold text-[#1d221e]">
                Daftar Fasilitas (tulis 1 poin per baris)
              </label>
              <Textarea
                required
                rows={4}
                placeholder={"Latihan rutin mingguan\nAkses skoring 10 Ring PERPATRI"}
                value={pkgForm.benefitsText}
                onChange={(e) => setPkgForm({ ...pkgForm, benefitsText: e.target.value })}
              />
            </div>
            <div className="flex gap-2 sm:col-span-2">
              <Button type="submit" disabled={savingPkg}>
                {savingPkg ? "Menyimpan..." : pkgForm.id ? "Simpan Perubahan Paket" : "Simpan Paket"}
              </Button>
              <Button
                variant="secondary"
                onClick={() => {
                  setShowPkgForm(false);
                  setPkgForm(EMPTY_PKG_FORM);
                }}
              >
                Batal
              </Button>
            </div>
          </form>
        )}

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {packages.map((pkg) => (
            <div
              key={pkg.id}
              className="flex flex-col justify-between rounded-[14px] border border-[#e7e6e0] bg-[#f6f5f2] p-4"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <Badge variant="yellow">{pkg.code}</Badge>
                  <Badge variant={pkg.isActive ? "green" : "default"}>
                    {pkg.isActive ? "Aktif" : "Nonaktif"}
                  </Badge>
                </div>
                <h3 className="mt-2 text-[17px] font-extrabold text-[#1d221e]">{pkg.name}</h3>
                <p className="mt-0.5 text-[12px] font-medium text-[#62675d]">{pkg.tagline}</p>
                <p className="mt-2 text-[12.5px] font-extrabold text-[#b54814]">{pkg.priceLabel}</p>
                <ul className="mt-2 space-y-1 text-[12px] text-[#1d221e]">
                  {(pkg.benefits || []).map((b, i) => (
                    <li key={i}>• {b}</li>
                  ))}
                </ul>
              </div>
              <div className="mt-4 flex gap-2 border-t border-[#e7e6e0] pt-3">
                <Button size="sm" variant="subtle" onClick={() => openEditPackage(pkg)}>
                  <Edit3 className="size-3.5" />
                  Edit Paket
                </Button>
                <Button size="sm" variant="danger" onClick={() => handleDeletePackage(pkg)}>
                  <Trash2 className="size-3.5" />
                  Hapus
                </Button>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
