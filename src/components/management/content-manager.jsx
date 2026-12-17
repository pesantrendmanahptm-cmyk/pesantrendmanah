"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { PERMISSIONS } from "@/lib/permissions/constants";
import { hasPermission } from "@/lib/permissions/matrix";
import { Button } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";

export function ContentManagerClient({ actor, initialContents }) {
  const [contents, setContents] = useState(initialContents);
  const [showCreate, setShowCreate] = useState(false);
  const [feedback, setFeedback] = useState({ type: "", text: "" });
  const [form, setForm] = useState({
    contentType: "news",
    title: "",
    summary: "",
    body: "",
    status: "published",
  });

  const canManageCore = hasPermission(actor.role, PERMISSIONS.CONTENT_MANAGE_CLUB_CORE);

  async function handleSave(e) {
    e.preventDefault();
    setFeedback({ type: "", text: "" });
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
    setContents((prev) => [data.content, ...prev]);
    setShowCreate(false);
    setForm({ contentType: "news", title: "", summary: "", body: "", status: "published" });
    setFeedback({ type: "success", text: `Konten "${data.content.title}" disimpan.` });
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
            Hanya konten berstatus Published yang tampil pada Beranda Publik.
          </p>
        </div>
        <Button onClick={() => setShowCreate((v) => !v)}>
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

      {showCreate && (
        <form
          onSubmit={handleSave}
          className="grid grid-cols-1 gap-3 rounded-[16px] border border-[#e7e6e0] bg-white p-4 sm:grid-cols-2"
        >
          <Select
            value={form.contentType}
            onChange={(e) => setForm({ ...form, contentType: e.target.value })}
          >
            <option value="news">Berita Klub</option>
            <option value="announcement">Pengumuman</option>
            <option value="event">Agenda Kegiatan</option>
            <option value="achievement">Prestasi</option>
            {canManageCore && <option value="club_profile">Profil Klub</option>}
            {canManageCore && <option value="vision_mission">Visi & Misi</option>}
            {canManageCore && <option value="contact">Informasi Kontak</option>}
          </Select>
          <Select
            value={form.status}
            onChange={(e) => setForm({ ...form, status: e.target.value })}
          >
            <option value="published">Published</option>
            <option value="draft">Draft</option>
            <option value="archived">Archived</option>
          </Select>
          <Input
            className="sm:col-span-2"
            placeholder="Judul konten"
            required
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
          />
          <Input
            className="sm:col-span-2"
            placeholder="Ringkasan singkat"
            value={form.summary}
            onChange={(e) => setForm({ ...form, summary: e.target.value })}
          />
          <Textarea
            className="sm:col-span-2"
            placeholder="Isi konten lengkap..."
            required
            value={form.body}
            onChange={(e) => setForm({ ...form, body: e.target.value })}
          />
          <div className="flex gap-2 sm:col-span-2">
            <Button type="submit">Simpan Konten</Button>
            <Button variant="secondary" onClick={() => setShowCreate(false)}>
              Batal
            </Button>
          </div>
        </form>
      )}

      <div className="flex flex-col gap-3">
        {contents.map((item) => (
          <div
            key={item.id}
            className="flex flex-col justify-between gap-3 rounded-[16px] border border-[#e7e6e0] bg-white p-4 sm:flex-row sm:items-center"
          >
            <div>
              <div className="flex items-center gap-2">
                <Badge variant="orange">{item.contentType}</Badge>
                <Badge variant={item.status === "published" ? "green" : "default"}>
                  {item.status}
                </Badge>
              </div>
              <h2 className="mt-1.5 text-[17px] font-extrabold text-[#1d221e]">{item.title}</h2>
              <p className="text-[12px] text-[#62675d]">{item.summary || item.body}</p>
            </div>
            <Button size="sm" variant="secondary" onClick={() => togglePublish(item)}>
              {item.status === "published" ? "Arsipkan" : "Publikasikan"}
            </Button>
          </div>
        ))}
      </div>
    </div>
  );
}
