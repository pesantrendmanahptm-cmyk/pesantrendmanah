"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, CheckCircle2 } from "lucide-react";
import { checkoutSchema } from "@/schemas/shop";
import { CLUB_INFO } from "@/lib/config/club";
import { formatIDR } from "@/lib/utils/formatters";
import { Button } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/input";

export function CheckoutClient({ actor, cart }) {
  const router = useRouter();
  const [serverError, setServerError] = useState("");

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(checkoutSchema),
    defaultValues: {
      customerName: actor.fullName || "",
      customerPhone: actor.phone || "",
      customerEmail: actor.email || "",
      shippingAddress: CLUB_INFO.pickupAddress,
      shippingNotes: "",
      paymentMethod: "bank_transfer_manual",
    },
  });

  async function onSubmit(values) {
    setServerError("");
    try {
      const res = await fetch("/api/shop/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const data = await res.json();
      if (!res.ok) {
        setServerError(data.error || "Gagal memproses pesanan.");
        return;
      }
      router.push(`/dashboard/shop/orders/${data.order.id}`);
      router.refresh();
    } catch {
      setServerError("Gagal menghubungi server checkout.");
    }
  }

  if (cart.items.length === 0) {
    return (
      <div className="rounded-[16px] border border-[#e7e6e0] bg-white p-8 text-center">
        <h2 className="text-[20px] font-extrabold text-[#1d221e]">Keranjang Belanja Kosong</h2>
        <p className="mt-1 text-[13px] text-[#62675d]">
          Tambahkan produk dari Toko Klub sebelum melakukan checkout.
        </p>
        <Link
          href="/dashboard/shop"
          className="mt-4 inline-flex h-10 items-center rounded-[10px] bg-[#ffda42] px-4 text-[13px] font-extrabold text-[#1d221e]"
        >
          Kembali ke Katalog
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <Link
        href="/dashboard/shop"
        className="inline-flex items-center gap-1.5 text-[12px] font-bold text-[#62675d] hover:text-[#1d221e]"
      >
        <ArrowLeft className="size-4" />
        Kembali ke Toko Klub
      </Link>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <form
          onSubmit={handleSubmit(onSubmit)}
          className="flex flex-col gap-4 rounded-[16px] border border-[#e7e6e0] bg-white p-5 lg:col-span-7"
        >
          <div>
            <p className="text-[10px] font-extrabold uppercase text-[#b54814]">
              CHECKOUT PESANAN
            </p>
            <h1 className="text-[24px] font-extrabold text-[#1d221e]">
              Informasi Penerima & Pembayaran
            </h1>
          </div>

          <div className="rounded-[10px] bg-[#fff4c5] px-3.5 py-2.5 text-[12px] font-bold text-[#6b5111]">
            Status pesanan baru akan berstatus Menunggu Pembayaran hingga diverifikasi admin.
          </div>

          {serverError && (
            <div className="rounded-[10px] bg-[#fbe9e8] px-3.5 py-2.5 text-[12px] font-bold text-[#a83332]">
              {serverError}
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="checkout-name" className="mb-1 block text-[12px] font-extrabold">
                Nama Penerima
              </label>
              <Input
                id="checkout-name"
                error={errors.customerName}
                {...register("customerName")}
              />
              {errors.customerName && (
                <p className="mt-1 text-[11px] font-bold text-[#a83332]">
                  {errors.customerName.message}
                </p>
              )}
            </div>
            <div>
              <label htmlFor="checkout-phone" className="mb-1 block text-[12px] font-extrabold">
                No. WhatsApp
              </label>
              <Input
                id="checkout-phone"
                placeholder="0812xxxxxxxx"
                error={errors.customerPhone}
                {...register("customerPhone")}
              />
              {errors.customerPhone && (
                <p className="mt-1 text-[11px] font-bold text-[#a83332]">
                  {errors.customerPhone.message}
                </p>
              )}
            </div>
          </div>

          <div>
            <label htmlFor="checkout-email" className="mb-1 block text-[12px] font-extrabold">
              Email Konfirmasi
            </label>
            <Input
              id="checkout-email"
              type="email"
              error={errors.customerEmail}
              {...register("customerEmail")}
            />
            {errors.customerEmail && (
              <p className="mt-1 text-[11px] font-bold text-[#a83332]">
                {errors.customerEmail.message}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="checkout-address" className="mb-1 block text-[12px] font-extrabold">
              Alamat / Pengambilan di Klub
            </label>
            <Textarea
              id="checkout-address"
              error={errors.shippingAddress}
              {...register("shippingAddress")}
            />
            {errors.shippingAddress && (
              <p className="mt-1 text-[11px] font-bold text-[#a83332]">
                {errors.shippingAddress.message}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="checkout-method" className="mb-1 block text-[12px] font-extrabold">
              Metode Pembayaran
            </label>
            <Select id="checkout-method" {...register("paymentMethod")}>
              <option value="bank_transfer_manual">
                Transfer Bank Manual (Verifikasi Admin Klub)
              </option>
              <option value="cash_at_club">Bayar Tunai di Sekretariat Klub</option>
            </Select>
          </div>

          <div>
            <label htmlFor="checkout-notes" className="mb-1 block text-[12px] font-extrabold">
              Catatan (Opsional)
            </label>
            <Input
              id="checkout-notes"
              placeholder="Contoh: Ambil saat latihan Sabtu pagi"
              {...register("shippingNotes")}
            />
          </div>

          <Button type="submit" size="lg" disabled={isSubmitting || cart.hasStockIssues}>
            <CheckCircle2 className="size-4" />
            {isSubmitting ? "Membuat Pesanan..." : "Buat Pesanan"}
          </Button>
        </form>

        <div className="flex flex-col gap-3 rounded-[16px] border border-[#e7e6e0] bg-white p-5 lg:col-span-5">
          <h2 className="text-[18px] font-extrabold text-[#1d221e]">Ringkasan Belanja</h2>
          <div className="flex flex-col gap-2">
            {cart.items.map((item) => (
              <div
                key={item.productId}
                className="flex items-center justify-between rounded-[10px] bg-[#f6f5f2] px-3 py-2.5 text-[12px]"
              >
                <div>
                  <p className="font-bold text-[#1d221e]">{item.productName}</p>
                  <p className="text-[#62675d]">
                    {item.quantity} × {formatIDR(item.unitPriceIdr)}
                  </p>
                </div>
                <span className="font-extrabold text-[#1d221e]">
                  {formatIDR(item.lineTotalIdr)}
                </span>
              </div>
            ))}
          </div>
          <div className="mt-2 flex items-center justify-between border-t border-[#e7e6e0] pt-3">
            <span className="text-[14px] font-extrabold text-[#1d221e]">Total Pembayaran</span>
            <span className="text-[22px] font-extrabold text-[#b54814]">
              {formatIDR(cart.subtotalIdr)}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
