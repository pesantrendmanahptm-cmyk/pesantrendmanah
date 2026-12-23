"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, XCircle } from "lucide-react";
import { CLUB_INFO } from "@/lib/config/club";
import { PERMISSIONS } from "@/lib/permissions/constants";
import { hasPermission } from "@/lib/permissions/matrix";
import { formatDateTimeID, formatIDR, formatStatusLabelID } from "@/lib/utils/formatters";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";

export function OrderDetailClient({ actor, initialOrder, contactSummary = "" }) {
  const [order, setOrder] = useState(initialOrder);
  const [reference, setReference] = useState("");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState({ type: "", text: "" });

  const canVerifyPayment = hasPermission(actor.role, PERMISSIONS.SHOP_PAYMENTS_VERIFY);
  const canUpdateStatus = hasPermission(actor.role, PERMISSIONS.SHOP_ORDERS_UPDATE_STATUS);
  const isOwner = order.userId === actor.userId;

  async function submitProof(e) {
    e.preventDefault();
    setBusy(true);
    setFeedback({ type: "", text: "" });
    try {
      const res = await fetch(`/api/shop/orders/${order.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "submit_payment_proof",
          transferReference: reference,
          notes,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback({ type: "error", text: data.error || "Gagal mengirim konfirmasi." });
        return;
      }
      setOrder(data.order);
      setFeedback({
        type: "success",
        text: "Konfirmasi transfer dikirim. Menunggu verifikasi Super Admin.",
      });
    } catch {
      setFeedback({ type: "error", text: "Gagal terhubung ke server pesanan." });
    } finally {
      setBusy(false);
    }
  }

  async function verifyPayment(decision) {
    setBusy(true);
    setFeedback({ type: "", text: "" });
    try {
      const res = await fetch(`/api/shop/orders/${order.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "verify_payment", decision }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback({ type: "error", text: data.error || "Gagal memverifikasi pembayaran." });
        return;
      }
      setOrder(data.order);
      setFeedback({
        type: "success",
        text:
          decision === "verified"
            ? "Pembayaran diverifikasi. Pesanan kini berstatus Lunas."
            : "Pembayaran ditolak, status dikembalikan ke Menunggu Pembayaran.",
      });
    } catch {
      setFeedback({ type: "error", text: "Gagal terhubung ke server pesanan." });
    } finally {
      setBusy(false);
    }
  }

  async function updateStatus(nextStatus) {
    setBusy(true);
    setFeedback({ type: "", text: "" });
    try {
      const res = await fetch(`/api/shop/orders/${order.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "update_status", orderStatus: nextStatus }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback({ type: "error", text: data.error || "Gagal mengubah status pesanan." });
        return;
      }
      setOrder(data.order);
      setFeedback({
        type: "success",
        text: `Status pesanan diubah ke ${formatStatusLabelID(nextStatus)}.`,
      });
    } catch {
      setFeedback({ type: "error", text: "Gagal terhubung ke server pesanan." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <Link
        href="/dashboard/shop/orders"
        className="inline-flex items-center gap-1.5 text-[12px] font-bold text-[#62675d] hover:text-[#1d221e]"
      >
        <ArrowLeft className="size-4" />
        Kembali ke Daftar Pesanan
      </Link>

      <div className="rounded-[16px] border border-[#e7e6e0] bg-white p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-[10px] font-extrabold uppercase text-[#b54814]">DETAIL PESANAN</p>
            <h1 className="text-[26px] font-extrabold text-[#1d221e]">{order.orderNumber}</h1>
            <p className="text-[12px] text-[#62675d]">
              Dibuat {formatDateTimeID(order.createdAt)} · {order.customerName} ({order.customerPhone})
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Badge variant={order.paymentStatus === "verified" ? "green" : "yellow"}>
              Pembayaran: {formatStatusLabelID(order.paymentStatus)}
            </Badge>
            <Badge variant={order.orderStatus === "cancelled" ? "red" : "default"}>
              Pesanan: {formatStatusLabelID(order.orderStatus)}
            </Badge>
          </div>
        </div>

        {feedback.text && (
          <div
            className={`mt-4 rounded-[10px] px-4 py-2.5 text-[12px] font-bold ${
              feedback.type === "error"
                ? "bg-[#fbe9e8] text-[#a83332]"
                : "bg-[#e7f3e9] text-[#226247]"
            }`}
          >
            {feedback.text}
          </div>
        )}

        <div className="mt-4 flex flex-col gap-2">
          {order.items.map((item, idx) => (
            <div
              key={`${item.productId}-${idx}`}
              className="flex items-center justify-between rounded-[10px] bg-[#f6f5f2] px-3.5 py-2.5 text-[13px]"
            >
              <div>
                <p className="font-bold text-[#1d221e]">{item.productName}</p>
                <p className="text-[11px] text-[#62675d]">
                  {item.quantity} × {formatIDR(item.unitPriceIdr)}
                </p>
              </div>
              <span className="font-extrabold text-[#1d221e]">
                {formatIDR(item.lineTotalIdr)}
              </span>
            </div>
          ))}
        </div>

        <div className="mt-4 flex items-center justify-between border-t border-[#e7e6e0] pt-3">
          <span className="text-[14px] font-extrabold text-[#1d221e]">Total Tagihan</span>
          <span className="text-[22px] font-extrabold text-[#b54814]">
            {formatIDR(order.totalIdr)}
          </span>
        </div>

        <div className="mt-4 rounded-[12px] bg-[#fff4c5] p-3.5 text-[12px] text-[#6b5111]">
          <p className="font-extrabold">Instruksi Pembayaran Manual {CLUB_INFO.name}:</p>
          <p className="mt-1">
            {contactSummary
              ? `${contactSummary} · `
              : `Sekretariat: ${CLUB_INFO.address}. `}
            Lakukan pembayaran tunai di sekretariat/lapangan atau transfer sesuai arahan resmi admin
            klub, lalu kirim konfirmasi referensi pembayaran di bawah ini.
          </p>
        </div>
      </div>

      {isOwner &&
        (order.paymentStatus === "unpaid" || order.paymentStatus === "rejected") && (
          <form
            onSubmit={submitProof}
            className="flex flex-col gap-3 rounded-[16px] border border-[#e7e6e0] bg-white p-5"
          >
            <h2 className="text-[17px] font-extrabold text-[#1d221e]">
              Kirim Konfirmasi Pembayaran Manual
            </h2>
            <Input
              placeholder="Nomor referensi / nama pengirim bank (contoh: BCA a.n. Rania)"
              required
              value={reference}
              onChange={(e) => setReference(e.target.value)}
            />
            <Input
              placeholder="Catatan tambahan (opsional)"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
            <Button type="submit" disabled={busy}>
              {busy ? "Mengirim..." : "Konfirmasi Sudah Transfer"}
            </Button>
          </form>
        )}

      {(canVerifyPayment || canUpdateStatus) && (
        <div className="flex flex-col gap-3 rounded-[16px] border border-[#e7e6e0] bg-white p-5">
          <h2 className="text-[17px] font-extrabold text-[#1d221e]">
            Kontrol Verifikasi & Status (Super Admin)
          </h2>
          {order.paymentReference && (
            <p className="text-[12px] font-semibold text-[#62675d]">
              Referensi transfer pengirim:{" "}
              <span className="font-extrabold text-[#1d221e]">{order.paymentReference}</span>
            </p>
          )}
          <div className="flex flex-wrap items-center gap-2">
            {canVerifyPayment && order.paymentStatus !== "verified" && (
              <>
                <Button disabled={busy} onClick={() => verifyPayment("verified")}>
                  <CheckCircle2 className="size-4" />
                  Verifikasi Pembayaran (Tandai Lunas)
                </Button>
                <Button
                  variant="danger"
                  disabled={busy}
                  onClick={() => verifyPayment("rejected")}
                >
                  <XCircle className="size-4" />
                  Tolak Bukti Bayar
                </Button>
              </>
            )}

            {canUpdateStatus && (
              <Select
                aria-label="Ubah status pesanan"
                className="w-[220px]"
                value={order.orderStatus}
                onChange={(e) => updateStatus(e.target.value)}
              >
                <option value="pending_payment">Menunggu Pembayaran</option>
                <option value="awaiting_verification">Menunggu Verifikasi</option>
                <option value="paid">Lunas</option>
                <option value="processing">Diproses</option>
                <option value="shipped">Dikirim</option>
                <option value="completed">Selesai</option>
                <option value="cancelled">Dibatalkan</option>
              </Select>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
