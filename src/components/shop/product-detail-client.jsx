"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ShoppingCart } from "lucide-react";
import { formatIDR } from "@/lib/utils/formatters";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

export function ProductDetailClient({ product }) {
  const router = useRouter();
  const [qty, setQty] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function handleAddToCart() {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/shop/cart", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId: product.id, quantity: qty, mode: "increment" }),
      });
      let data = {};
      try {
        data = await res.json();
      } catch {
        data = {};
      }
      if (!res.ok) {
        setError(data.error || "Gagal menambahkan ke keranjang.");
        return;
      }
      router.push("/dashboard/shop?cart=1");
      router.refresh();
    } catch {
      setError("Tidak dapat terhubung ke server keranjang.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <Link
        href="/dashboard/shop"
        className="inline-flex items-center gap-1.5 text-[12px] font-bold text-[#62675d] hover:text-[#1d221e]"
      >
        <ArrowLeft className="size-4" />
        Kembali ke Katalog Toko
      </Link>

      <div className="grid grid-cols-1 gap-6 rounded-[18px] border border-[#e7e6e0] bg-white p-5 lg:grid-cols-12">
        <div className="relative min-h-[280px] overflow-hidden rounded-[14px] bg-[#f7f6f3] lg:col-span-6">
          <Image
            src={product.imageUrl}
            alt={product.name}
            fill
            sizes="(max-width: 1024px) 100vw, 50vw"
            className="object-cover"
          />
        </div>

        <div className="flex flex-col justify-between gap-4 lg:col-span-6">
          <div>
            <div className="flex items-center gap-2">
              <Badge variant="orange">{product.categoryLabel}</Badge>
              <Badge variant={product.stockQuantity > 0 ? "green" : "red"}>
                {product.stockQuantity > 0
                  ? `Tersedia (${product.stockQuantity} stok)`
                  : "Stok Habis"}
              </Badge>
            </div>
            <h1 className="mt-3 text-[28px] font-extrabold text-[#1d221e]">{product.name}</h1>
            <p className="text-[12px] font-semibold text-[#62675d]">
              SKU: {product.sku} · {product.subtitle}
            </p>
            <p className="mt-4 text-[26px] font-extrabold text-[#1d221e]">
              {formatIDR(product.priceIdr)}
            </p>
            <p className="mt-3 text-[13px] leading-relaxed text-[#62675d]">
              {product.description || "Perlengkapan panahan resmi PesanTrendManah."}
            </p>
          </div>

          {error && (
            <div className="rounded-[10px] bg-[#fbe9e8] px-3 py-2 text-[12px] font-bold text-[#a83332]">
              {error}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3 border-t border-[#e7e6e0] pt-4">
            <div className="flex items-center gap-2 rounded-[10px] border border-[#e7e6e0] bg-[#f6f5f2] px-2 py-1">
              <button
                type="button"
                aria-label="Kurangi jumlah"
                onClick={() => setQty((q) => Math.max(1, q - 1))}
                className="flex size-8 cursor-pointer items-center justify-center rounded-[7px] bg-white font-extrabold"
              >
                −
              </button>
              <span className="min-w-[24px] text-center text-[13px] font-extrabold">{qty}</span>
              <button
                type="button"
                aria-label="Tambah jumlah"
                onClick={() => setQty((q) => Math.min(product.stockQuantity, q + 1))}
                className="flex size-8 cursor-pointer items-center justify-center rounded-[7px] bg-white font-extrabold"
              >
                +
              </button>
            </div>

            <Button
              size="lg"
              className="flex-1"
              disabled={busy || product.stockQuantity < 1}
              onClick={handleAddToCart}
            >
              <ShoppingCart className="size-4" />
              {busy ? "Menambahkan..." : "Tambah ke Keranjang"}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
