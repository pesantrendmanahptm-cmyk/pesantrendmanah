"use client";

import { useState } from "react";
import { Edit3, Plus, Tag, Trash2, Upload } from "lucide-react";
import { formatIDR, formatStatusLabelID } from "@/lib/utils/formatters";
import { Button } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";

const IMAGE_PRESETS = [
  { label: "Foto Ilustrasi Busur 1", value: "/images/figma/product-barebow-core-25.png" },
  { label: "Foto Ilustrasi Busur 2", value: "/images/figma/product-recurve-start-24.png" },
  { label: "Foto Ilustrasi Anak Panah 1", value: "/images/figma/product-arrow-carbon-600.png" },
  { label: "Foto Ilustrasi Anak Panah 2", value: "/images/figma/product-arrow-practice-800.png" },
  { label: "Foto Ilustrasi Quiver", value: "/images/figma/product-quiver-field-pro.png" },
  { label: "Foto Ilustrasi Arm Guard", value: "/images/figma/product-arm-guard-flex.png" },
];

export function ShopManageClient({ initialProducts, categories: initialCategories }) {
  const [products, setProducts] = useState(initialProducts);
  const [categories, setCategories] = useState(initialCategories);
  const [showCreate, setShowCreate] = useState(false);
  const [showCategories, setShowCategories] = useState(initialCategories.length === 0);
  const [editingId, setEditingId] = useState(null);
  const [feedback, setFeedback] = useState({ type: "", text: "" });
  const [saving, setSaving] = useState(false);
  const [uploadingTarget, setUploadingTarget] = useState("");
  const [newCategoryName, setNewCategoryName] = useState("");
  const [newCategoryDesc, setNewCategoryDesc] = useState("");

  const [form, setForm] = useState({
    categoryId: initialCategories[0]?.id || "",
    name: "",
    sku: "",
    subtitle: "",
    description: "",
    priceIdr: 250000,
    stockQuantity: 10,
    imageUrl: IMAGE_PRESETS[0].value,
    isFeatured: false,
  });

  const [editForm, setEditForm] = useState({
    categoryId: initialCategories[0]?.id || "",
    name: "",
    subtitle: "",
    description: "",
    priceIdr: 0,
    stockQuantity: 0,
    imageUrl: IMAGE_PRESETS[0].value,
    isFeatured: false,
  });

  async function handleUploadImage(event, target) {
    const file = event.target.files?.[0];
    if (!file) return;
    setUploadingTarget(target);
    setFeedback({ type: "", text: "" });
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/shop/upload", { method: "POST", body: fd });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback({ type: "error", text: data.error || "Gagal mengunggah foto produk." });
        return;
      }
      if (target === "create") {
        setForm((prev) => ({ ...prev, imageUrl: data.url }));
      } else {
        setEditForm((prev) => ({ ...prev, imageUrl: data.url }));
      }
      setFeedback({ type: "success", text: "Foto produk berhasil diunggah." });
    } catch {
      setFeedback({ type: "error", text: "Gagal terhubung saat mengunggah foto." });
    } finally {
      setUploadingTarget("");
      event.target.value = "";
    }
  }

  async function handleCreateCategory(e) {
    e.preventDefault();
    if (!newCategoryName.trim()) return;
    setSaving(true);
    setFeedback({ type: "", text: "" });
    try {
      const res = await fetch("/api/shop/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: newCategoryName, description: newCategoryDesc }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback({ type: "error", text: data.error || "Gagal menambah kategori produk." });
        return;
      }
      setCategories((prev) => [...prev, data.category]);
      if (!form.categoryId) {
        setForm((prev) => ({ ...prev, categoryId: data.category.id }));
      }
      setNewCategoryName("");
      setNewCategoryDesc("");
      setFeedback({ type: "success", text: `Kategori "${data.category.name}" ditambahkan.` });
    } catch {
      setFeedback({ type: "error", text: "Gagal terhubung ke server kategori." });
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteCategory(cat) {
    if (!confirm(`Hapus kategori "${cat.name}"?`)) return;
    setSaving(true);
    setFeedback({ type: "", text: "" });
    try {
      const res = await fetch(`/api/shop/categories/${cat.id}`, { method: "DELETE" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback({ type: "error", text: data.error || "Gagal menghapus kategori." });
        return;
      }
      setCategories((prev) => prev.filter((c) => c.id !== cat.id));
      setFeedback({ type: "success", text: `Kategori "${cat.name}" dihapus.` });
    } catch {
      setFeedback({ type: "error", text: "Gagal terhubung ke server kategori." });
    } finally {
      setSaving(false);
    }
  }

  async function handleCreate(e) {
    e.preventDefault();
    setSaving(true);
    setFeedback({ type: "", text: "" });
    try {
      const slug = `${form.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${Date.now().toString(36)}`;
      const res = await fetch("/api/shop/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          categoryId: form.categoryId || null,
          slug,
          isActive: true,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback({ type: "error", text: data.error || "Gagal menambah produk." });
        return;
      }
      setProducts((prev) => [data.product, ...prev]);
      setShowCreate(false);
      setForm({
        categoryId: categories[0]?.id || "",
        name: "",
        sku: "",
        subtitle: "",
        description: "",
        priceIdr: 250000,
        stockQuantity: 10,
        imageUrl: "/images/figma/product-quiver-field-pro.png",
        isFeatured: false,
      });
      setFeedback({ type: "success", text: `Produk "${data.product.name}" ditambahkan.` });
    } catch {
      setFeedback({ type: "error", text: "Gagal terhubung ke server produk." });
    } finally {
      setSaving(false);
    }
  }

  function startEdit(p) {
    setEditingId(p.id);
    setEditForm({
      categoryId: p.categoryId || categories[0]?.id || "",
      name: p.name || "",
      subtitle: p.subtitle || "",
      description: p.description || "",
      priceIdr: Number(p.priceIdr || 0),
      stockQuantity: Number(p.stockQuantity || 0),
      imageUrl: p.imageUrl || "/images/figma/product-quiver-field-pro.png",
      isFeatured: Boolean(p.isFeatured),
    });
  }

  async function handleSaveEdit(e) {
    e.preventDefault();
    if (!editingId) return;
    const ok = await updateProduct(editingId, {
      ...editForm,
      categoryId: editForm.categoryId || null,
    });
    if (ok) setEditingId(null);
  }

  async function updateProduct(productId, patch) {
    setSaving(true);
    setFeedback({ type: "", text: "" });
    try {
      const res = await fetch(`/api/shop/products/${productId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback({ type: "error", text: data.error || "Gagal memperbarui produk." });
        return false;
      }
      setProducts((prev) => prev.map((p) => (p.id === productId ? data.product : p)));
      setFeedback({ type: "success", text: `Produk "${data.product.name}" diperbarui.` });
      return true;
    } catch {
      setFeedback({ type: "error", text: "Gagal terhubung ke server produk." });
      return false;
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <p className="text-[11px] font-extrabold uppercase tracking-wide text-[#b54814]">
            INVENTARIS TOKO · SUPER ADMIN
          </p>
          <h1 className="text-[28px] font-extrabold text-[#1d221e] sm:text-[34px]">
            Kelola Produk & Stok
          </h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={() => setShowCategories((v) => !v)}>
            <Tag className="size-4" />
            Kategori ({categories.length})
          </Button>
          <Button onClick={() => setShowCreate((v) => !v)}>
            <Plus className="size-4" />
            Tambah Produk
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

      {showCategories && (
        <div className="rounded-[16px] border border-[#e7e6e0] bg-white p-4">
          <h2 className="text-[15px] font-extrabold text-[#1d221e]">
            Kategori Produk Toko
          </h2>
          <p className="mt-0.5 text-[12px] text-[#62675d]">
            Buat kategori barang (misal: Busur, Anak Panah, Aksesori, Merchandise) sebelum menambahkan produk.
          </p>
          <form onSubmit={handleCreateCategory} className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            <Input
              aria-label="Nama kategori baru"
              placeholder="Nama kategori (contoh: Busur)"
              required
              value={newCategoryName}
              onChange={(e) => setNewCategoryName(e.target.value)}
            />
            <Input
              aria-label="Deskripsi kategori baru"
              placeholder="Deskripsi singkat (opsional)"
              value={newCategoryDesc}
              onChange={(e) => setNewCategoryDesc(e.target.value)}
            />
            <Button type="submit" disabled={saving}>
              <Plus className="size-4" />
              Tambah Kategori
            </Button>
          </form>
          {categories.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-2">
              {categories.map((c) => (
                <span
                  key={c.id}
                  className="inline-flex items-center gap-1.5 rounded-[9px] border border-[#e7e6e0] bg-[#f6f5f2] px-3 py-1.5 text-[12px] font-bold text-[#1d221e]"
                >
                  {c.name}
                  <button
                    type="button"
                    aria-label={`Hapus kategori ${c.name}`}
                    onClick={() => handleDeleteCategory(c)}
                    className="cursor-pointer text-[#a83332] hover:opacity-75"
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      {showCreate && (
        <form
          onSubmit={handleCreate}
          className="grid grid-cols-1 gap-3 rounded-[16px] border border-[#e7e6e0] bg-white p-4 sm:grid-cols-2 lg:grid-cols-3"
        >
          <Input
            aria-label="Nama produk"
            placeholder="Nama produk"
            required
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
          />
          <Input
            aria-label="SKU produk"
            placeholder="SKU (PTM-NEW-001)"
            required
            value={form.sku}
            onChange={(e) => setForm({ ...form, sku: e.target.value })}
          />
          <Select
            aria-label="Kategori produk"
            value={form.categoryId}
            onChange={(e) => setForm({ ...form, categoryId: e.target.value })}
          >
            <option value="">Tanpa Kategori / Perlengkapan Umum</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
          <Input
            aria-label="Keterangan singkat produk"
            placeholder="Keterangan singkat (mis. Ukuran M / L)"
            value={form.subtitle}
            onChange={(e) => setForm({ ...form, subtitle: e.target.value })}
          />
          <Input
            aria-label="Harga produk IDR"
            type="number"
            min={0}
            placeholder="Harga (IDR)"
            required
            value={form.priceIdr}
            onChange={(e) => setForm({ ...form, priceIdr: e.target.value })}
          />
          <Input
            aria-label="Stok awal"
            type="number"
            min={0}
            placeholder="Stok awal"
            required
            value={form.stockQuantity}
            onChange={(e) => setForm({ ...form, stockQuantity: e.target.value })}
          />
          <Textarea
            aria-label="Deskripsi produk"
            className="sm:col-span-2 lg:col-span-3"
            placeholder="Deskripsi lengkap produk..."
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
          />
          <div className="flex flex-col gap-2 sm:col-span-2 lg:col-span-3">
            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-[9px] border border-[#e7e6e0] bg-[#f6f5f2] px-3 text-[12px] font-bold text-[#1d221e] hover:bg-[#efede6]">
                <Upload className="size-3.5" />
                {uploadingTarget === "create" ? "Mengunggah..." : "Upload Foto Produk (JPG/PNG/WEBP)"}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => handleUploadImage(e, "create")}
                />
              </label>
              <Select
                aria-label="Pilih foto produk"
                className="flex-1 min-w-[210px]"
                value={IMAGE_PRESETS.some((p) => p.value === form.imageUrl) ? form.imageUrl : ""}
                onChange={(e) => {
                  if (e.target.value) setForm({ ...form, imageUrl: e.target.value });
                }}
              >
                <option value="">Foto custom / hasil upload</option>
                {IMAGE_PRESETS.map((p) => (
                  <option key={p.value} value={p.value}>
                    {p.label}
                  </option>
                ))}
              </Select>
            </div>
            <Input
              aria-label="URL foto produk"
              placeholder="URL foto produk (terisi otomatis saat upload)"
              value={form.imageUrl}
              onChange={(e) => setForm({ ...form, imageUrl: e.target.value })}
            />
          </div>
          <label className="inline-flex items-center gap-2 text-[12px] font-bold text-[#1d221e]">
            <input
              type="checkbox"
              checked={form.isFeatured}
              onChange={(e) => setForm({ ...form, isFeatured: e.target.checked })}
            />
            Produk Unggulan di Beranda
          </label>
          <div className="flex gap-2 sm:col-span-2 lg:col-span-3">
            <Button type="submit" disabled={saving}>
              {saving ? "Menyimpan..." : "Simpan Produk"}
            </Button>
            <Button variant="secondary" onClick={() => setShowCreate(false)}>
              Batal
            </Button>
          </div>
        </form>
      )}

      {editingId && (
        <form
          onSubmit={handleSaveEdit}
          className="grid grid-cols-1 gap-3 rounded-[16px] border border-[#ffda42] bg-[#fffdf3] p-4 sm:grid-cols-2 lg:grid-cols-4"
        >
          <p className="text-[14px] font-extrabold text-[#1d221e] sm:col-span-2 lg:col-span-4">
            Edit Produk
          </p>
          <Input
            aria-label="Edit nama produk"
            placeholder="Nama produk"
            required
            value={editForm.name}
            onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
          />
          <Input
            aria-label="Edit keterangan singkat"
            placeholder="Keterangan singkat"
            value={editForm.subtitle}
            onChange={(e) => setEditForm({ ...editForm, subtitle: e.target.value })}
          />
          <Input
            aria-label="Edit harga produk"
            type="number"
            min={0}
            placeholder="Harga (IDR)"
            required
            value={editForm.priceIdr}
            onChange={(e) => setEditForm({ ...editForm, priceIdr: e.target.value })}
          />
          <Input
            aria-label="Edit stok produk"
            type="number"
            min={0}
            placeholder="Stok"
            required
            value={editForm.stockQuantity}
            onChange={(e) => setEditForm({ ...editForm, stockQuantity: e.target.value })}
          />
          <Select
            aria-label="Edit kategori produk"
            value={editForm.categoryId}
            onChange={(e) => setEditForm({ ...editForm, categoryId: e.target.value })}
          >
            <option value="">Tanpa Kategori / Perlengkapan Umum</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
          <div className="flex flex-wrap items-center gap-2 sm:col-span-2 lg:col-span-3">
            <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-[9px] border border-[#e7e6e0] bg-[#f6f5f2] px-3 text-[12px] font-bold text-[#1d221e] hover:bg-[#efede6]">
              <Upload className="size-3.5" />
              {uploadingTarget === "edit" ? "Mengunggah..." : "Upload Foto Baru"}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => handleUploadImage(e, "edit")}
              />
            </label>
            <Input
              aria-label="Edit URL foto produk"
              className="flex-1 min-w-[200px]"
              placeholder="URL foto produk"
              value={editForm.imageUrl}
              onChange={(e) => setEditForm({ ...editForm, imageUrl: e.target.value })}
            />
          </div>
          <Textarea
            aria-label="Edit deskripsi produk"
            className="sm:col-span-2 lg:col-span-4"
            placeholder="Deskripsi produk..."
            value={editForm.description}
            onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
          />
          <div className="flex flex-wrap items-center gap-3 sm:col-span-2 lg:col-span-4">
            <label className="inline-flex items-center gap-2 text-[12px] font-bold text-[#1d221e]">
              <input
                type="checkbox"
                checked={editForm.isFeatured}
                onChange={(e) => setEditForm({ ...editForm, isFeatured: e.target.checked })}
              />
              Tampilkan sebagai Produk Unggulan di Beranda
            </label>
            <div className="flex gap-2">
              <Button type="submit" disabled={saving}>
                {saving ? "Menyimpan..." : "Simpan Perubahan"}
              </Button>
              <Button variant="secondary" onClick={() => setEditingId(null)}>
                Batal
              </Button>
            </div>
          </div>
        </form>
      )}

      <div className="rounded-[16px] border border-[#e7e6e0] bg-white p-4">
        {products.length === 0 ? (
          <div className="py-8 text-center text-[13px] font-semibold text-[#62675d]">
            Belum ada barang yang dijual. Klik <strong>Tambah Produk</strong> di atas untuk memposting barang pertama Anda.
          </div>
        ) : (
        <div className="flex flex-col gap-2.5">
          {products.map((p) => (
            <div
              key={p.id}
              className="flex flex-col justify-between gap-3 rounded-[12px] bg-[#f6f5f2] p-3.5 sm:flex-row sm:items-center"
            >
              <div>
                <div className="flex items-center gap-2">
                  <Badge variant="orange">{p.categoryLabel}</Badge>
                  <Badge variant={p.isActive ? "green" : "red"}>
                    {formatStatusLabelID(p.isActive ? "active" : "inactive")}
                  </Badge>
                  {p.isFeatured && <Badge variant="yellow">Unggulan</Badge>}
                </div>
                <p className="mt-1 text-[15px] font-extrabold text-[#1d221e]">{p.name}</p>
                <p className="text-[12px] text-[#62675d]">
                  {p.sku} · {formatIDR(p.priceIdr)} · Stok saat ini:{" "}
                  <span className="font-extrabold text-[#1d221e]">{p.stockQuantity}</span>
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button size="sm" variant="subtle" onClick={() => startEdit(p)}>
                  <Edit3 className="size-3.5" />
                  Edit
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={saving}
                  onClick={() => updateProduct(p.id, { stockQuantity: p.stockQuantity + 5 })}
                >
                  +5 Stok
                </Button>
                <Button
                  size="sm"
                  variant={p.isActive ? "danger" : "primary"}
                  disabled={saving}
                  onClick={() => updateProduct(p.id, { isActive: !p.isActive })}
                >
                  {p.isActive ? "Nonaktifkan" : "Aktifkan"}
                </Button>
              </div>
            </div>
          ))}
        </div>
        )}
      </div>
    </div>
  );
}
