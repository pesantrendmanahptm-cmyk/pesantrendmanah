"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { formatIDR } from "@/lib/utils/formatters";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";

export function ShopManageClient({ initialProducts, categories }) {
  const [products, setProducts] = useState(initialProducts);
  const [showCreate, setShowCreate] = useState(false);
  const [feedback, setFeedback] = useState({ type: "", text: "" });
  const [form, setForm] = useState({
    categoryId: categories[0]?.id || "cat-busur",
    name: "",
    sku: "",
    subtitle: "",
    priceIdr: 250000,
    stockQuantity: 10,
    isFeatured: false,
  });

  async function handleCreate(e) {
    e.preventDefault();
    const slug = `${form.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${Date.now().toString(36)}`;
    const res = await fetch("/api/shop/products", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...form, slug, isActive: true }),
    });
    const data = await res.json();
    if (!res.ok) {
      setFeedback({ type: "error", text: data.error || "Gagal menambah produk." });
      return;
    }
    setProducts((prev) => [data.product, ...prev]);
    setShowCreate(false);
    setFeedback({ type: "success", text: `Produk "${data.product.name}" ditambahkan.` });
  }

  async function updateProduct(productId, patch) {
    const res = await fetch(`/api/shop/products/${productId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    const data = await res.json();
    if (!res.ok) {
      setFeedback({ type: "error", text: data.error || "Gagal memperbarui produk." });
      return;
    }
    setProducts((prev) => prev.map((p) => (p.id === productId ? data.product : p)));
    setFeedback({ type: "success", text: `Produk "${data.product.name}" diperbarui.` });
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
        <Button onClick={() => setShowCreate((v) => !v)}>
          <Plus className="size-4" />
          Tambah Produk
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
          onSubmit={handleCreate}
          className="grid grid-cols-1 gap-3 rounded-[16px] border border-[#e7e6e0] bg-white p-4 sm:grid-cols-2 lg:grid-cols-3"
        >
          <Input
            placeholder="Nama produk"
            required
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
          />
          <Input
            placeholder="SKU (PTM-NEW-001)"
            required
            value={form.sku}
            onChange={(e) => setForm({ ...form, sku: e.target.value })}
          />
          <Select
            value={form.categoryId}
            onChange={(e) => setForm({ ...form, categoryId: e.target.value })}
          >
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
          <Input
            placeholder="Keterangan singkat (mis. Ukuran M / L)"
            value={form.subtitle}
            onChange={(e) => setForm({ ...form, subtitle: e.target.value })}
          />
          <Input
            type="number"
            placeholder="Harga (IDR)"
            required
            value={form.priceIdr}
            onChange={(e) => setForm({ ...form, priceIdr: e.target.value })}
          />
          <Input
            type="number"
            placeholder="Stok awal"
            required
            value={form.stockQuantity}
            onChange={(e) => setForm({ ...form, stockQuantity: e.target.value })}
          />
          <div className="flex gap-2 sm:col-span-2 lg:col-span-3">
            <Button type="submit">Simpan Produk</Button>
            <Button variant="secondary" onClick={() => setShowCreate(false)}>
              Batal
            </Button>
          </div>
        </form>
      )}

      <div className="rounded-[16px] border border-[#e7e6e0] bg-white p-4">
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
                    {p.isActive ? "Aktif" : "Nonaktif"}
                  </Badge>
                </div>
                <p className="mt-1 text-[15px] font-extrabold text-[#1d221e]">{p.name}</p>
                <p className="text-[12px] text-[#62675d]">
                  {p.sku} · {formatIDR(p.priceIdr)} · Stok saat ini:{" "}
                  <span className="font-extrabold text-[#1d221e]">{p.stockQuantity}</span>
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => updateProduct(p.id, { stockQuantity: p.stockQuantity + 5 })}
                >
                  +5 Stok
                </Button>
                <Button
                  size="sm"
                  variant={p.isActive ? "danger" : "primary"}
                  onClick={() => updateProduct(p.id, { isActive: !p.isActive })}
                >
                  {p.isActive ? "Nonaktifkan" : "Aktifkan"}
                </Button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
