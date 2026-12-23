"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Package, Search, X } from "lucide-react";
import { calculateCartSummary } from "@/features/shop/cart-calculator";
import { formatIDR } from "@/lib/utils/formatters";
import { PERMISSIONS } from "@/lib/permissions/constants";
import { hasPermission } from "@/lib/permissions/matrix";
import { WorkspaceShell } from "@/components/layout/workspace-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function ShopCatalogClient({ actor, initialCategories, initialProducts, initialCart, openCartInitially = false }) {
  const router = useRouter();
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [search, setSearch] = useState("");
  const [cart, setCart] = useState(initialCart);
  const [cartOpen, setCartOpen] = useState(openCartInitially);
  const [syncingCount, setSyncingCount] = useState(0);
  const [toast, setToast] = useState({ type: "", text: "" });
  const latestCartRef = useRef(initialCart);
  const syncQueueRef = useRef(Promise.resolve());

  const canManageProducts = hasPermission(actor.role, PERMISSIONS.SHOP_PRODUCTS_MANAGE);

  useEffect(() => {
    if (!cartOpen) return undefined;
    function onKeyDown(e) {
      if (e.key === "Escape") setCartOpen(false);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [cartOpen]);

  const visibleProducts = initialProducts.filter((p) => {
    if (selectedCategory !== "all" && p.categoryId !== selectedCategory) return false;
    const q = search.trim().toLowerCase();
    if (
      q &&
      !p.name.toLowerCase().includes(q) &&
      !(p.subtitle || "").toLowerCase().includes(q)
    ) {
      return false;
    }
    return true;
  });

  function mutateCart(productId, quantity, mode = "increment") {
    const product = initialProducts.find((p) => p.id === productId);
    const prevCart = latestCartRef.current || cart;
    const prevItems = prevCart?.items || [];
    const existingItem = prevItems.find((i) => i.productId === productId);

    const targetQty =
      mode === "set"
        ? Number(quantity)
        : (existingItem ? Number(existingItem.quantity) : 0) + Number(quantity);

    const availStock = existingItem?.availableStock ?? product?.stockQuantity ?? 0;
    if (targetQty > availStock) {
      setToast({
        type: "error",
        text: `Stok "${existingItem?.productName || product?.name || "produk"}" tersisa ${availStock}.`,
      });
      if (!cartOpen && typeof window !== "undefined") {
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
      return;
    }

    let nextRawItems;
    if (targetQty <= 0) {
      nextRawItems = prevItems.filter((i) => i.productId !== productId);
    } else if (existingItem) {
      nextRawItems = prevItems.map((i) =>
        i.productId === productId ? { ...i, quantity: targetQty } : i
      );
    } else if (product) {
      nextRawItems = [
        ...prevItems,
        {
          productId: product.id,
          variantId: null,
          quantity: targetQty,
          productName: product.name,
          variantName: product.subtitle || null,
          imageUrl: product.imageUrl || "/images/figma/product-barebow-core-25.png",
          unitPriceIdr: product.priceIdr,
          availableStock: product.stockQuantity,
          isActive: product.isActive,
        },
      ];
    } else {
      nextRawItems = prevItems;
    }

    const optimisticCart = calculateCartSummary(nextRawItems);
    latestCartRef.current = optimisticCart;
    setCart(optimisticCart);
    setToast({ type: "", text: "" });
    if (mode === "increment" && quantity > 0) {
      setCartOpen(true);
    }

    setSyncingCount((c) => c + 1);
    syncQueueRef.current = syncQueueRef.current.then(async () => {
      try {
        const res = await fetch("/api/shop/cart", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            productId,
            quantity: Math.max(0, targetQty),
            mode: "set",
          }),
        });
        let data = {};
        try {
          data = await res.json();
        } catch {
          data = {};
        }
        if (!res.ok) {
          latestCartRef.current = prevCart;
          setCart(prevCart);
          setToast({ type: "error", text: data.error || "Gagal memperbarui keranjang." });
          return;
        }
        latestCartRef.current = data.cart;
        setCart(data.cart);
      } catch {
        latestCartRef.current = prevCart;
        setCart(prevCart);
        setToast({
          type: "error",
          text: "Tidak dapat terhubung ke server keranjang. Periksa koneksi Anda.",
        });
      } finally {
        setSyncingCount((c) => Math.max(0, c - 1));
      }
    });
  }

  return (
    <WorkspaceShell
      actor={actor}
      pageTitle="Toko Klub"
      cartCount={cart?.totalQuantity || 0}
      onCartClick={() => setCartOpen(true)}
      searchQuery={search}
      onSearchChange={setSearch}
    >
      <div className="flex flex-col gap-[16px]">
        {/* Header Toko (Figma 7:774) */}
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-wide text-[#b54814]">
              KATALOG PERLENGKAPAN / 2026
            </p>
            <h1 className="text-[30px] font-extrabold leading-[1.2] tracking-[-1px] text-[#1d221e] sm:text-[38px] sm:leading-[48px]">
              Toko Klub
            </h1>
            <p className="text-[14px] font-medium text-[#62675d]">
              Perlengkapan pilihan untuk panah pertama hingga pertandingan.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-[7px] bg-[#e7f3e9] px-[9px] py-[6px] text-[10px] font-extrabold text-[#226247]">
              ● PILIHAN KLUB
            </span>
            <Link
              href="/dashboard/shop/orders"
              className="inline-flex h-9 items-center gap-1.5 rounded-[9px] border border-[#e7e6e0] bg-white px-3 text-[12px] font-bold text-[#1d221e] hover:bg-[#f7f6f3]"
            >
              <Package className="size-3.5" />
              Pesanan Saya
            </Link>
            {canManageProducts && (
              <Link
                href="/dashboard/shop/manage"
                className="inline-flex h-9 items-center rounded-[9px] bg-[#1d221e] px-3 text-[12px] font-bold text-white"
              >
                Kelola Produk & Stok
              </Link>
            )}
          </div>
        </div>

        {/* Banner Gelap Perlengkapan (Figma 7:781) */}
        <div className="relative flex min-h-[134px] items-center justify-between overflow-hidden rounded-[16px] bg-[#222923] px-[22px] py-5">
          <Image
            src="/icons/figma/banner-target-rings.svg"
            alt=""
            width={415}
            height={134}
            className="pointer-events-none absolute right-0 top-0 hidden h-full w-auto opacity-90 sm:block"
          />
          <div className="relative z-10 flex flex-col gap-[6px]">
            <p className="text-[10px] font-extrabold text-[#ffda42]">PERLENGKAPAN PANAHAN</p>
            <h2 className="text-[22px] font-extrabold leading-[30px] text-white sm:text-[28px] sm:leading-[35px]">
              Siap untuk sesi berikutnya.
            </h2>
            <p className="text-[13px] font-medium text-[#dee3d9]">
              Temukan busur, anak panah, dan aksesori sesuai kebutuhan latihanmu.
            </p>
          </div>
        </div>

        {toast.text && (
          <div
            className={`rounded-[10px] px-4 py-2.5 text-[12px] font-bold ${
              toast.type === "error"
                ? "bg-[#fbe9e8] text-[#a83332]"
                : "bg-[#e7f3e9] text-[#226247]"
            }`}
          >
            {toast.text}
          </div>
        )}

        {/* Filter Kategori + Search Mobile (Figma 7:797) */}
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div className="flex flex-wrap items-center gap-[7px]">
            <button
              type="button"
              onClick={() => setSelectedCategory("all")}
              className={`h-[36px] cursor-pointer rounded-[9px] px-[11px] text-[12px] font-extrabold transition-colors ${
                selectedCategory === "all"
                  ? "bg-[#ffda42] text-[#1d221e]"
                  : "bg-white text-[#1d221e] hover:bg-[#f7f6f3]"
              }`}
            >
              Semua produk
            </button>
            {initialCategories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(cat.id)}
                className={`h-[36px] cursor-pointer rounded-[9px] px-[11px] text-[12px] font-extrabold transition-colors ${
                  selectedCategory === cat.id
                    ? "bg-[#ffda42] text-[#1d221e]"
                    : "bg-white text-[#1d221e] hover:bg-[#f7f6f3]"
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-3">
            <div className="relative flex-1 sm:hidden">
              <Search className="absolute left-3 top-3 size-4 text-[#62675d]" />
              <Input
                className="h-9 pl-9 text-[12px]"
                placeholder="Cari produk..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <span className="text-[12px] font-bold text-[#62675d]">
              {visibleProducts.length} produk
            </span>
          </div>
        </div>

        {/* Grid Produk (Figma 7:808) */}
        {visibleProducts.length === 0 ? (
          <div className="rounded-[16px] border border-[#e7e6e0] bg-white p-8 text-center text-[13px] font-semibold text-[#62675d]">
            {initialProducts.length === 0
              ? "Belum ada barang yang tersedia di Toko Klub saat ini."
              : "Tidak ada produk yang cocok dengan filter pencarian."}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-[15px] md:grid-cols-2 xl:grid-cols-3">
            {visibleProducts.map((prod) => (
              <div
                key={prod.id}
                className="flex flex-col justify-between gap-[8px] rounded-[16px] border border-[#e7e6e0] bg-[#ffffff] p-[12px]"
              >
                <div>
                  <Link
                    href={`/dashboard/shop/products/${prod.id}`}
                    className="relative block h-[150px] w-full overflow-hidden rounded-[10px] bg-[#f7f6f3]"
                  >
                    <Image
                      src={prod.imageUrl}
                      alt={prod.name}
                      fill
                      sizes="(max-width: 768px) 100vw, (max-width: 1280px) 50vw, 33vw"
                      className="object-cover transition-transform duration-300 hover:scale-[1.03]"
                    />
                  </Link>
                  <div className="mt-2.5 flex items-center justify-between">
                    <span className="text-[9px] font-extrabold tracking-wide text-[#b54814]">
                      {prod.categoryLabel}
                    </span>
                    <span
                      className={`text-[10px] font-bold ${
                        prod.stockQuantity <= 2 ? "text-[#a83332]" : "text-[#62675d]"
                      }`}
                    >
                      Stok: {prod.stockQuantity}
                    </span>
                  </div>
                  <Link
                    href={`/dashboard/shop/products/${prod.id}`}
                    className="mt-0.5 block text-[17px] font-extrabold text-[#1d221e] hover:underline"
                  >
                    {prod.name}
                  </Link>
                  <p className="text-[11px] font-semibold text-[#62675d]">{prod.subtitle}</p>
                </div>

                <div className="mt-2 flex items-center justify-between gap-2 pt-1">
                  <span className="text-[15px] font-extrabold text-[#1d221e]">
                    {formatIDR(prod.priceIdr)}
                  </span>
                  <Button
                    size="sm"
                    disabled={prod.stockQuantity < 1}
                    onClick={() => mutateCart(prod.id, 1, "increment")}
                  >
                    {prod.stockQuantity < 1 ? "Stok Habis" : "+ Tambah ke Keranjang"}
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Catatan Penjemputan (Figma 7:863) */}
        <div className="flex flex-wrap items-center gap-[9px] pt-1">
          <span className="rounded-[7px] bg-[#fff4c5] px-[9px] py-[6px] text-[10px] font-extrabold text-[#684e0d]">
            AMBIL DI KLUB
          </span>
          <span className="text-[12px] font-semibold text-[#62675d]">
            Pesanan dapat diambil saat jadwal latihan klub.
          </span>
        </div>
      </div>

      {/* Overlay Drawer Keranjang Belanja (Figma 7:867 / 7:2516) */}
      {cartOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Keranjang Belanja"
          className="fixed inset-0 z-50 flex justify-end"
        >
          <div
            className="fixed inset-0 bg-[#1d221e]/45"
            onClick={() => setCartOpen(false)}
          />
          <aside className="relative z-10 flex h-full w-full max-w-[440px] flex-col justify-between bg-[#ffffff] px-[20px] py-[23px] shadow-2xl">
            <div className="flex flex-col gap-[15px] overflow-y-auto">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-[10px] font-extrabold text-[#b54814]">TOKO KLUB / PESANAN</p>
                  <h2 className="text-[27px] font-extrabold leading-[34px] text-[#1d221e]">
                    Keranjang belanja
                  </h2>
                </div>
                <button
                  type="button"
                  aria-label="Tutup keranjang"
                  onClick={() => setCartOpen(false)}
                  className="flex size-[36px] cursor-pointer items-center justify-center rounded-[9px] bg-[#f6f5f2] text-[#1d221e]"
                >
                  <X className="size-4" />
                </button>
              </div>

              <div className="rounded-[9px] bg-[#fff4c5] px-[10px] py-[13px] text-[12px] font-bold text-[#1d221e]">
                Ambil pesanan di klub saat jadwal latihan.
              </div>

              {toast.text && (
                <div
                  role="alert"
                  className={`rounded-[10px] px-3 py-2 text-[12px] font-bold ${
                    toast.type === "error"
                      ? "bg-[#fbe9e8] text-[#a83332]"
                      : "bg-[#e7f3e9] text-[#226247]"
                  }`}
                >
                  {toast.text}
                </div>
              )}

              {cart.items.length === 0 ? (
                <div className="rounded-[11px] bg-[#f6f5f2] p-[15px]">
                  <p className="text-[17px] font-extrabold text-[#1d221e]">
                    Keranjang masih kosong
                  </p>
                  <p className="mt-1 text-[12px] font-semibold text-[#62675d]">
                    Tambahkan perlengkapan dari katalog.
                  </p>
                </div>
              ) : (
                <div className="flex flex-col gap-2.5">
                  {cart.items.map((item) => (
                    <div
                      key={`${item.productId}-${item.variantId || "default"}`}
                      className="flex items-center justify-between gap-2 rounded-[9px] bg-[#f6f5f2] p-[8px]"
                    >
                      <div className="flex min-w-0 items-center gap-[8px]">
                        <div className="relative h-[46px] w-[57px] shrink-0 overflow-hidden rounded-[7px] bg-white">
                          <Image
                            src={item.imageUrl}
                            alt={item.productName}
                            fill
                            sizes="64px"
                            className="object-cover"
                          />
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-[12px] font-extrabold text-[#1d221e]">
                            {item.productName}
                          </p>
                          <p className="text-[11px] font-semibold text-[#62675d]">
                            {formatIDR(item.unitPriceIdr)}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-[5px]">
                        <button
                          type="button"
                          onClick={() =>
                            mutateCart(item.productId, item.quantity - 1, "set")
                          }
                          className="flex size-[28px] cursor-pointer items-center justify-center rounded-[9px] bg-white text-[12px] font-extrabold text-[#1d221e] active:scale-95"
                        >
                          −
                        </button>
                        <span className="min-w-[18px] text-center text-[12px] font-extrabold">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          disabled={item.quantity >= item.availableStock}
                          onClick={() =>
                            mutateCart(item.productId, item.quantity + 1, "set")
                          }
                          className="flex size-[28px] cursor-pointer items-center justify-center rounded-[9px] bg-white text-[12px] font-extrabold text-[#1d221e] active:scale-95 disabled:opacity-40"
                        >
                          +
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="mt-4 flex flex-col gap-[10px] rounded-[16px] border border-[#e7e6e0] bg-white px-[12px] py-[12px]">
              <h3 className="text-[16px] font-extrabold text-[#1d221e]">Ringkasan pesanan</h3>
              <div className="flex items-center justify-between text-[12px]">
                <span className="font-semibold text-[#62675d]">Jumlah item</span>
                <span className="font-extrabold text-[#1d221e]">{cart.totalQuantity}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[13px] font-extrabold text-[#1d221e]">Subtotal</span>
                <span className="text-[19px] font-extrabold text-[#1d221e]">
                  {formatIDR(cart.subtotalIdr)}
                </span>
              </div>
              <Button
                disabled={cart.items.length === 0 || cart.hasStockIssues || syncingCount > 0}
                onClick={() => router.push("/dashboard/shop/checkout")}
                className="h-[40px] w-full text-[12px]"
              >
                {syncingCount > 0 ? "Menyimpan keranjang..." : "Lanjut ke Checkout →"}
              </Button>
            </div>
          </aside>
        </div>
      )}
    </WorkspaceShell>
  );
}
