"use client";

import { useState } from "react";
import { Edit3, Plus } from "lucide-react";
import { CLUB_INFO } from "@/lib/config/club";
import { PERMISSIONS } from "@/lib/permissions/constants";
import { hasPermission } from "@/lib/permissions/matrix";
import { formatStatusLabelID } from "@/lib/utils/formatters";
import { Button } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";

const CONTENT_TYPE_LABELS = {
  news: "Berita Klub",
  announcement: "Pengumuman",
  event: "Agenda Kegiatan",
  achievement: "Prestasi",
  club_profile: "Profil Klub",
  vision_mission: "Visi & Misi",
  contact: "Informasi Kontak",
};

const EMPTY_FORM = {
  id: null,
  contentType: "news",
  title: "",
  summary: "",
  body: "",
  status: "published",
  metadata: {
    whatsappNumber: CLUB_INFO.whatsappNumber,
    instagramUrl: CLUB_INFO.instagramUrl,
    youtubeUrl: CLUB_INFO.youtubeUrl,
    tiktokUrl: CLUB_INFO.tiktokUrl,
  },
};

export function ContentManagerClient({ actor, initialContents }) {
  const [contents, setContents] = useState(initialContents);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState({ type: "", text: "" });
  const [form, setForm] = useState(EMPTY_FORM);

  const canManageCore = hasPermission(actor.role, PERMISSIONS.CONTENT_MANAGE_CLUB_CORE);

  function openCreate() {
    setForm(EMPTY_FORM);
    setShowForm((prev) => (form.id ? true : !prev));
  }

  function openEdit(item) {
    setForm({
      id: item.id,
      contentType: item.contentType || "news",
      title: item.title || "",
      summary: item.summary || "",
      body: item.body || "",
      status: item.status || "published",
      metadata: {
        whatsappNumber: item.metadata?.whatsappNumber || CLUB_INFO.whatsappNumber,
        instagramUrl: item.metadata?.instagramUrl || CLUB_INFO.instagramUrl,
        youtubeUrl: item.metadata?.youtubeUrl || CLUB_INFO.youtubeUrl,
        tiktokUrl: item.metadata?.tiktokUrl || CLUB_INFO.tiktokUrl,
      },
    });
    setShowForm(true);
  }

  async function handleSave(e) {
    e.preventDefault();
    setSaving(true);
    setFeedback({ type: "", text: "" });
    try {
      const res = await fetch("/api/content", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: "error", text: data.error || "Gagal menyimpan konten." });
        return;
      }
      if (form.id) {
        setContents((prev) => prev.map((c) => (c.id === form.id ? data.content : c)));
        setFeedback({ type: "success", text: `Konten "${data.content.title}" diperbarui.` });
      } else {
        setContents((prev) => [data.content, ...prev]);
        setFeedback({ type: "success", text: `Konten "${data.content.title}" ditambahkan.` });
      }
      setShowForm(false);
      setForm(EMPTY_FORM);
    } finally {
      setSaving(false);
    }
  }

  async function togglePublish(item) {
    const nextStatus = item.status === "published" ? "archived" : "published";
    const res = await fetch("/api/content", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...item, status: nextStatus }),
    });
    const data = await res.json();
    if (!res.ok) {
      setFeedback({ type: "error", text: data.error || "Tidak diizinkan mengubah konten ini." });
      return;
    }
    setContents((prev) => prev.map((c) => (c.id === item.id ? data.content : c)));
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <p className="text-[11px] font-extrabold uppercase tracking-wide text-[#b54814]">
            PUBLIKASI INFORMASI PUBLIK
          </p>
          <h1 className="text-[28px] font-extrabold text-[#1d221e] sm:text-[34px]">
            Manajemen Konten Klub
          </h1>
          <p className="text-[13px] font-medium text-[#62675d]">
            Hanya konten berstatus Terbit yang tampil pada Beranda Publik.
          </p>
        </div>
        <Button onClick={openCreate}>
          <Plus className="size-4" />
          Tambah Konten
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

      {showForm && (
        <form
          onSubmit={handleSave}
          className="grid grid-cols-1 gap-3 rounded-[16px] border border-[#e7e6e0] bg-white p-4 sm:grid-cols-2"
        >
          <p className="text-[14px] font-extrabold text-[#1d221e] sm:col-span-2">
            {form.id ? "Edit Konten Klub" : "Buat Konten Klub Baru"}
          </p>
          <Select
            aria-label="Jenis konten"
            disabled={Boolean(form.id)}
            value={form.contentType}
            onChange={(e) => setForm({ ...form, contentType: e.target.value })}
          >
            <option value="news">Berita Klub</option>
            <option value="announcement">Pengumuman</option>
            <option value="event">Agenda Kegiatan</option>
            <option value="achievement">Prestasi</option>
            {(canManageCore || form.contentType === "club_profile") && (
              <option value="club_profile">Profil Klub</option>
            )}
            {(canManageCore || form.contentType === "vision_mission") && (
              <option value="vision_mission">Visi & Misi</option>
            )}
            {(canManageCore || form.contentType === "contact") && (
              <option value="contact">Informasi Kontak</option>
            )}
          </Select>
          <Select
            aria-label="Status publikasi"
            value={form.status}
            onChange={(e) => setForm({ ...form, status: e.target.value })}
          >
            <option value="published">Terbit</option>
            <option value="draft">Draf</option>
            <option value="archived">Diarsipkan</option>
          </Select>
          <Input
            aria-label="Judul konten"
            className="sm:col-span-2"
            placeholder="Judul konten"
            required
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
          />
          <Input
            aria-label="Ringkasan singkat"
            className="sm:col-span-2"
            placeholder="Ringkasan singkat"
            value={form.summary}
            onChange={(e) => setForm({ ...form, summary: e.target.value })}
          />
          <Textarea
            aria-label="Isi konten lengkap"
            className="sm:col-span-2"
            placeholder="Isi konten lengkap..."
            required
            value={form.body}
            onChange={(e) => setForm({ ...form, body: e.target.value })}
          />
          {form.contentType === "contact" && (
            <div className="grid grid-cols-1 gap-3 rounded-[12px] border border-[#e7e6e0] bg-[#f6f5f2] p-3.5 sm:col-span-2 sm:grid-cols-2">
              <p className="text-[12px] font-extrabold text-[#1d221e] sm:col-span-2">
                Pengaturan WhatsApp & Media Sosial (Tampil di Footer & Pendaftaran)
              </p>
              <div>
                <label className="mb-1 block text-[11px] font-bold text-[#62675d]">
                  Nomor WhatsApp Admin
                </label>
                <Input
                  placeholder="0895632343447"
                  value={form.metadata?.whatsappNumber || ""}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      metadata: { ...(form.metadata || {}), whatsappNumber: e.target.value },
                    })
                  }
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-bold text-[#62675d]">
                  Link Instagram
                </label>
                <Input
                  placeholder="https://www.instagram.com/..."
                  value={form.metadata?.instagramUrl || ""}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      metadata: { ...(form.metadata || {}), instagramUrl: e.target.value },
                    })
                  }
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-bold text-[#62675d]">
                  Link YouTube
                </label>
                <Input
                  placeholder="https://youtube.com/..."
                  value={form.metadata?.youtubeUrl || ""}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      metadata: { ...(form.metadata || {}), youtubeUrl: e.target.value },
                    })
                  }
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-bold text-[#62675d]">
                  Link TikTok
                </label>
                <Input
                  placeholder="https://www.tiktok.com/..."
                  value={form.metadata?.tiktokUrl || ""}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      metadata: { ...(form.metadata || {}), tiktokUrl: e.target.value },
                    })
                  }
                />
              </div>
            </div>
          )}
          <div className="flex gap-2 sm:col-span-2">
            <Button type="submit" disabled={saving}>
              {saving ? "Menyimpan..." : form.id ? "Simpan Perubahan" : "Simpan Konten"}
            </Button>
            <Button
              variant="secondary"
              onClick={() => {
                setShowForm(false);
                setForm(EMPTY_FORM);
              }}
            >
              Batal
            </Button>
          </div>
        </form>
      )}

      <div className="flex flex-col gap-3">
        {contents.map((item) => {
          const isCoreItem = ["club_profile", "vision_mission", "contact"].includes(
            item.contentType
          );
          const canEditThis = !isCoreItem || canManageCore;
          return (
            <div
              key={item.id}
              className="flex flex-col justify-between gap-3 rounded-[16px] border border-[#e7e6e0] bg-white p-4 sm:flex-row sm:items-center"
            >
              <div>
                <div className="flex items-center gap-2">
                  <Badge variant="orange">
                    {CONTENT_TYPE_LABELS[item.contentType] || item.contentType}
                  </Badge>
                  <Badge variant={item.status === "published" ? "green" : "default"}>
                    {formatStatusLabelID(item.status)}
                  </Badge>
                </div>
                <h2 className="mt-1.5 text-[17px] font-extrabold text-[#1d221e]">{item.title}</h2>
                <p className="text-[12px] text-[#62675d]">{item.summary || item.body}</p>
              </div>
              {canEditThis && (
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" variant="subtle" onClick={() => openEdit(item)}>
                    <Edit3 className="size-3.5" />
                    Edit
                  </Button>
                  <Button size="sm" variant="secondary" onClick={() => togglePublish(item)}>
                    {item.status === "published" ? "Arsipkan" : "Terbitkan"}
                  </Button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
