"use client";

import { useState } from "react";
import { CheckCircle2, Clock3, MessageCircle, ShieldCheck, Sparkles, UserPlus, XCircle } from "lucide-react";
import {
  ARCHERY_DISCIPLINES,
  CLUB_INFO,
  DEFAULT_ARCHERY_DISCIPLINE,
  buildWhatsAppUrl,
} from "@/lib/config/club";
import { formatDateTimeID } from "@/lib/utils/formatters";
import { Button } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";

function computeAgeFromDob(dobStr) {
  if (!dobStr || !/^\d{4}-\d{2}-\d{2}$/.test(dobStr)) return "";
  const [y, m, d] = dobStr.split("-").map(Number);
  const now = new Date();
  let age = now.getFullYear() - y;
  const monthDiff = now.getMonth() + 1 - m;
  if (monthDiff < 0 || (monthDiff === 0 && now.getDate() < d)) {
    age -= 1;
  }
  return age >= 4 && age <= 100 ? String(age) : "";
}

export function MembershipPortalClient({
  actor,
  packages = [],
  initialApplications = [],
  contactSocial,
}) {
  const [applications, setApplications] = useState(initialApplications);
  const latestApp = applications[0] || null;
  const hasPending = applications.some((a) => a.status === "pending");

  const [selectedPackageId, setSelectedPackageId] = useState(packages[0]?.id || "");
  const [showForm, setShowForm] = useState(!hasPending && packages.length > 0);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState({ type: "", text: "" });

  const [form, setForm] = useState({
    fullName: actor?.fullName || "",
    phone: actor?.phone || "",
    address: "",
    dateOfBirth: "",
    ageYears: "",
    schoolOrigin: "",
    gender: "male",
    preferredDiscipline: DEFAULT_ARCHERY_DISCIPLINE,
    notes: "",
  });

  const waNumber = contactSocial?.whatsappNumber || CLUB_INFO.whatsappNumber;
  const selectedPkg = packages.find((p) => p.id === selectedPackageId) || packages[0] || null;

  function choosePackageAndOpenForm(pkg) {
    setSelectedPackageId(pkg.id);
    setShowForm(true);
    setFeedback({ type: "", text: "" });
    const el = document.getElementById("form-pengajuan-anggota");
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  async function handleSubmitApplication(e) {
    e.preventDefault();
    setSubmitting(true);
    setFeedback({ type: "", text: "" });
    try {
      const res = await fetch("/api/membership/applications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          packageId: selectedPackageId || packages[0]?.id,
          fullName: form.fullName,
          phone: form.phone,
          address: form.address,
          ageYears: Number(form.ageYears),
          dateOfBirth: form.dateOfBirth || null,
          schoolOrigin: form.schoolOrigin,
          gender: form.gender,
          preferredDiscipline: form.preferredDiscipline,
          notes: form.notes || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: "error", text: data.error || "Gagal mengirim pengajuan." });
        return;
      }
      setApplications((prev) => [data.application, ...prev]);
      setShowForm(false);
      setFeedback({
        type: "success",
        text: "Pengajuan anggota berhasil dikirim! Silakan konfirmasi biaya dan jadwal dengan Admin via WhatsApp agar segera diverifikasi.",
      });
    } catch {
      setFeedback({ type: "error", text: "Gagal terhubung ke server pengajuan." });
    } finally {
      setSubmitting(false);
    }
  }

  const pendingWaUrl = latestApp
    ? buildWhatsAppUrl(
        waNumber,
        `Assalamu'alaikum Admin ${CLUB_INFO.name}, saya *${latestApp.fullName}* (${latestApp.email}) telah mengajukan pendaftaran anggota klub dengan *${latestApp.packageName}* (Asal: ${latestApp.schoolOrigin}, Usia: ${latestApp.ageYears} thn, Minat: ${latestApp.preferredDiscipline}). Mohon info biaya pendaftaran & konfirmasi verifikasinya.`
      )
    : buildWhatsAppUrl(
        waNumber,
        `Assalamu'alaikum Admin ${CLUB_INFO.name}, saya *${actor?.fullName || "Calon Anggota"}* ingin bertanya mengenai paket pendaftaran anggota klub.`
      );

  return (
    <div className="flex flex-col gap-5">
      <div>
        <p className="text-[11px] font-extrabold uppercase tracking-wide text-[#b54814]">
          KEANGGOTAAN RESMI KLUB
        </p>
        <h1 className="text-[28px] font-extrabold tracking-tight text-[#1d221e] sm:text-[34px]">
          Paket Pendaftaran & Gabung Anggota
        </h1>
        <p className="mt-1 text-[13px] font-medium text-[#62675d]">
          Pilih paket yang sesuai kebutuhan Anda, ajukan data diri, lalu konsultasikan biaya dan
          jadwal langsung dengan Admin lewat WhatsApp untuk proses verifikasi.
        </p>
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

      {/* Status Pengajuan Terbaru */}
      {latestApp && (
        <div
          className={`rounded-[18px] border p-5 ${
            latestApp.status === "pending"
              ? "border-[#ffda42] bg-[#fffdf2]"
              : latestApp.status === "approved"
              ? "border-[#c4e2c9] bg-[#e7f3e9]"
              : "border-[#f4c7c7] bg-[#fbe9e8]"
          }`}
        >
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                {latestApp.status === "pending" ? (
                  <Badge variant="yellow">
                    <Clock3 className="mr-1 size-3" />
                    Menunggu Verifikasi Super Admin
                  </Badge>
                ) : latestApp.status === "approved" ? (
                  <Badge variant="green">
                    <CheckCircle2 className="mr-1 size-3" />
                    Disetujui Menjadi Anggota
                  </Badge>
                ) : (
                  <Badge variant="red">
                    <XCircle className="mr-1 size-3" />
                    Pengajuan Ditolak / Perlu Perbaikan
                  </Badge>
                )}
                <span className="text-[11px] font-semibold text-[#62675d]">
                  Dikirim: {formatDateTimeID(latestApp.createdAt)}
                </span>
              </div>

              <h2 className="text-[18px] font-extrabold text-[#1d221e]">
                {latestApp.packageName} · {latestApp.fullName}
              </h2>
              <p className="text-[12.5px] font-medium text-[#62675d]">
                Usia {latestApp.ageYears} tahun · Asal {latestApp.schoolOrigin} · Minat Busur:{" "}
                <strong className="text-[#1d221e]">{latestApp.preferredDiscipline}</strong>
              </p>
              <p className="text-[12px] text-[#62675d]">Alamat: {latestApp.address}</p>
              {latestApp.adminNotes && (
                <p className="mt-1 rounded-[8px] bg-white/80 px-3 py-2 text-[12px] font-semibold text-[#1d221e]">
                  Catatan Admin: {latestApp.adminNotes}
                </p>
              )}
            </div>

            <div className="flex shrink-0 flex-col gap-2">
              <a
                href={pendingWaUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-10 items-center justify-center gap-2 rounded-[10px] bg-[#226247] px-4 text-[12.5px] font-extrabold text-white hover:bg-[#194c36]"
              >
                <MessageCircle className="size-4" />
                Hubungi Admin via WhatsApp
              </a>
              {latestApp.status === "rejected" && !hasPending && (
                <Button size="sm" onClick={() => setShowForm(true)}>
                  Ajukan Ulang Pendaftaran
                </Button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Daftar Pilihan Paket Klub */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {packages.map((pkg, idx) => {
          const isSelected = selectedPackageId === pkg.id;
          const askPkgWa = buildWhatsAppUrl(
            waNumber,
            `Assalamu'alaikum Admin ${CLUB_INFO.name}, saya *${actor?.fullName || "Calon Anggota"}* ingin bertanya tentang biaya pendaftaran dan jadwal untuk *${pkg.name}*.`
          );

          return (
            <div
              key={pkg.id}
              className={`flex flex-col justify-between rounded-[18px] border bg-white p-5 transition-all ${
                isSelected ? "border-[#ffda42] shadow-[0_8px_24px_rgba(29,34,30,0.06)]" : "border-[#e7e6e0]"
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <Badge variant={idx === 0 ? "yellow" : "orange"}>{pkg.code}</Badge>
                  <span className="text-[11px] font-bold text-[#226247]">Paket Aktif</span>
                </div>
                <h2 className="mt-3 text-[20px] font-extrabold text-[#1d221e]">{pkg.name}</h2>
                {pkg.tagline && (
                  <p className="mt-1 text-[12.5px] font-medium leading-relaxed text-[#62675d]">
                    {pkg.tagline}
                  </p>
                )}

                <div className="mt-3 rounded-[10px] bg-[#f6f5f2] px-3.5 py-2.5">
                  <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#b54814]">
                    BIAYA PENDAFTARAN & KONSULTASI
                  </p>
                  <p className="mt-0.5 text-[13px] font-extrabold text-[#1d221e]">
                    {pkg.priceLabel}
                  </p>
                </div>

                {Array.isArray(pkg.benefits) && pkg.benefits.length > 0 && (
                  <ul className="mt-3.5 space-y-2">
                    {pkg.benefits.map((b, bIdx) => (
                      <li key={bIdx} className="flex items-start gap-2 text-[12.5px] text-[#1d221e]">
                        <Sparkles className="mt-0.5 size-3.5 shrink-0 text-[#b54814]" />
                        <span>{b}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="mt-5 flex flex-col gap-2 border-t border-[#f0efe9] pt-4 sm:flex-row">
                {!hasPending && (
                  <Button
                    className="flex-1"
                    onClick={() => choosePackageAndOpenForm(pkg)}
                  >
                    <UserPlus className="size-4" />
                    Pilih & Daftar Anggota
                  </Button>
                )}
                <a
                  href={askPkgWa}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-[10px] border border-[#226247]/30 bg-[#e7f3e9] px-3 text-[12px] font-extrabold text-[#226247] hover:bg-[#d5ebd8]"
                >
                  <MessageCircle className="size-4" />
                  Tanya Biaya via WA
                </a>
              </div>
            </div>
          );
        })}
      </div>

      {/* Form Rinci Pengajuan Keanggotaan */}
      {!hasPending && showForm && packages.length > 0 && (
        <div
          id="form-pengajuan-anggota"
          className="rounded-[18px] border border-[#e7e6e0] bg-white p-5 sm:p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#f0efe9] pb-4">
            <div>
              <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#b54814]">
                FORMULIR PENGAJUAN ANGGOTA RESMI
              </p>
              <h2 className="text-[20px] font-extrabold text-[#1d221e]">
                Lengkapi Biodata Calon Anggota
              </h2>
              <p className="text-[12px] font-medium text-[#62675d]">
                Data ini akan diverifikasi Super Admin dan masuk ke kartu profil atlet Anda setelah
                kesepakatan di WhatsApp selesai.
              </p>
            </div>
            {selectedPkg && <Badge variant="yellow">Paket: {selectedPkg.name}</Badge>}
          </div>

          <form onSubmit={handleSubmitApplication} className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="app-package" className="mb-1 block text-[12px] font-extrabold text-[#1d221e]">
                Paket Pendaftaran Dipilih
              </label>
              <Select
                id="app-package"
                value={selectedPackageId}
                onChange={(e) => setSelectedPackageId(e.target.value)}
                required
              >
                {packages.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </Select>
            </div>

            <div>
              <label htmlFor="app-discipline" className="mb-1 block text-[12px] font-extrabold text-[#1d221e]">
                Kategori Busur yang Diminati
              </label>
              <Select
                id="app-discipline"
                value={form.preferredDiscipline}
                onChange={(e) => setForm({ ...form, preferredDiscipline: e.target.value })}
                required
              >
                {ARCHERY_DISCIPLINES.map((disc) => (
                  <option key={disc} value={disc}>
                    {disc}
                  </option>
                ))}
              </Select>
            </div>

            <div>
              <label htmlFor="app-fullName" className="mb-1 block text-[12px] font-extrabold text-[#1d221e]">
                Nama Lengkap Calon Anggota
              </label>
              <Input
                id="app-fullName"
                required
                placeholder="Nama lengkap sesuai identitas"
                value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
              />
            </div>

            <div>
              <label htmlFor="app-phone" className="mb-1 block text-[12px] font-extrabold text-[#1d221e]">
                Nomor WhatsApp Aktif
              </label>
              <Input
                id="app-phone"
                required
                placeholder="08xxxxxxxxxx"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
              />
            </div>

            <div>
              <label htmlFor="app-school" className="mb-1 block text-[12px] font-extrabold text-[#1d221e]">
                Asal Sekolah / Pesantren / Instansi
              </label>
              <Input
                id="app-school"
                required
                placeholder="Contoh: MAN Kota Pasuruan / Pondok ... / Umum"
                value={form.schoolOrigin}
                onChange={(e) => setForm({ ...form, schoolOrigin: e.target.value })}
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label htmlFor="app-age" className="mb-1 block text-[12px] font-extrabold text-[#1d221e]">
                  Usia (Tahun)
                </label>
                <Input
                  id="app-age"
                  type="number"
                  min={4}
                  max={100}
                  required
                  placeholder="Contoh: 15"
                  value={form.ageYears}
                  onChange={(e) => setForm({ ...form, ageYears: e.target.value })}
                />
              </div>
              <div>
                <label htmlFor="app-gender" className="mb-1 block text-[12px] font-extrabold text-[#1d221e]">
                  Jenis Kelamin
                </label>
                <Select
                  id="app-gender"
                  value={form.gender}
                  onChange={(e) => setForm({ ...form, gender: e.target.value })}
                  required
                >
                  <option value="male">Laki-laki</option>
                  <option value="female">Perempuan</option>
                </Select>
              </div>
            </div>

            <div>
              <label htmlFor="app-dob" className="mb-1 block text-[12px] font-extrabold text-[#1d221e]">
                Tanggal Lahir (Opsional — hitung usia otomatis)
              </label>
              <Input
                id="app-dob"
                type="date"
                value={form.dateOfBirth}
                onChange={(e) => {
                  const dob = e.target.value;
                  const calculatedAge = computeAgeFromDob(dob);
                  setForm((prev) => ({
                    ...prev,
                    dateOfBirth: dob,
                    ageYears: calculatedAge || prev.ageYears,
                  }));
                }}
              />
            </div>

            <div>
              <label htmlFor="app-address" className="mb-1 block text-[12px] font-extrabold text-[#1d221e]">
                Alamat Lengkap Tempat Tinggal
              </label>
              <Input
                id="app-address"
                required
                placeholder="Jl. ..., Kelurahan ..., Kecamatan ..., Kota ..."
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="app-notes" className="mb-1 block text-[12px] font-extrabold text-[#1d221e]">
                Catatan Tambahan / Pengalaman Memanah (Opsional)
              </label>
              <Textarea
                id="app-notes"
                placeholder="Mis. sudah punya busur sendiri atau baru pemula, ingin latihan hari Sabtu pagi..."
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
              />
            </div>

            <div className="rounded-[12px] border border-[#f4df89] bg-[#fffdf2] p-3.5 sm:col-span-2">
              <div className="flex items-start gap-2.5">
                <ShieldCheck className="mt-0.5 size-4 shrink-0 text-[#825500]" />
                <p className="text-[12px] font-medium text-[#62675d]">
                  <strong className="text-[#1d221e]">Alur Pembayaran & Verifikasi:</strong> Setelah
                  mengirim formulir ini, tidak ada tagihan otomatis di website. Silakan langsung
                  hubungi Admin via <strong>WhatsApp ({waNumber})</strong> untuk tanya jawab biaya
                  pendaftaran. Begitu disepakati, Super Admin akan langsung memverifikasi akun Anda
                  menjadi Anggota resmi PesanTrendManah.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2 sm:col-span-2">
              <Button type="submit" size="lg" disabled={submitting}>
                {submitting ? "Mengirim Pengajuan..." : "Kirim Pengajuan Jadi Anggota"}
              </Button>
              <a
                href={buildWhatsAppUrl(
                  waNumber,
                  `Assalamu'alaikum Admin ${CLUB_INFO.name}, saya *${form.fullName || actor?.fullName || "Calon Anggota"}* ingin berkonsultasi sebelum mengajukan paket *${selectedPkg?.name || ""}*.`
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-[48px] items-center justify-center gap-2 rounded-[10px] border border-[#226247]/30 bg-[#e7f3e9] px-4 text-[13px] font-extrabold text-[#226247] hover:bg-[#d5ebd8]"
              >
                <MessageCircle className="size-4" />
                Tanya Admin via WhatsApp ({waNumber})
              </a>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
