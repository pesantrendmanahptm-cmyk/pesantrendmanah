import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentActor } from "@/lib/auth/session";
import { ROLES } from "@/lib/permissions/constants";
import { listOrdersForActor } from "@/repositories/shop-repository";
import { formatDateTimeID, formatIDR, formatStatusLabelID } from "@/lib/utils/formatters";
import { WorkspaceShell } from "@/components/layout/workspace-shell";
import { Badge } from "@/components/ui/badge";

export const dynamic = "force-dynamic";

export default async function OrdersListPage() {
  const actor = await getCurrentActor();
  if (!actor.isAuthenticated) redirect("/login?redirectTo=%2Fdashboard%2Fshop%2Forders");

  const orders = await listOrdersForActor(actor);

  return (
    <WorkspaceShell actor={actor} pageTitle="Pesanan Toko">
      <div className="flex flex-col gap-4">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-wide text-[#b54814]">
              TRANSAKSI TOKO KLUB
            </p>
            <h1 className="text-[28px] font-extrabold text-[#1d221e] sm:text-[34px]">
              {actor.role === ROLES.SUPER_ADMIN ? "Seluruh Pesanan & Verifikasi" : "Pesanan Saya"}
            </h1>
            <p className="text-[13px] font-medium text-[#62675d]">
              Pantau status pesanan, konfirmasi pembayaran manual, dan riwayat pembelian.
            </p>
          </div>
          <Link
            href="/dashboard/shop"
            className="inline-flex h-10 items-center justify-center rounded-[10px] bg-[#ffda42] px-4 text-[13px] font-extrabold text-[#1d221e]"
          >
            Kembali ke Toko
          </Link>
        </div>

        {orders.length === 0 ? (
          <div className="rounded-[16px] border border-[#e7e6e0] bg-white p-8 text-center text-[13px] font-semibold text-[#62675d]">
            Belum ada pesanan tercatat.
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {orders.map((ord) => (
              <Link
                key={ord.id}
                href={`/dashboard/shop/orders/${ord.id}`}
                className="flex flex-col justify-between gap-3 rounded-[16px] border border-[#e7e6e0] bg-white p-4 transition-colors hover:border-[#ffda42] sm:flex-row sm:items-center"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[14px] font-extrabold text-[#1d221e]">
                      {ord.orderNumber}
                    </span>
                    <Badge variant={ord.paymentStatus === "verified" ? "green" : "yellow"}>
                      Bayar: {formatStatusLabelID(ord.paymentStatus)}
                    </Badge>
                    <Badge variant={ord.orderStatus === "cancelled" ? "red" : "default"}>
                      Status: {formatStatusLabelID(ord.orderStatus)}
                    </Badge>
                  </div>
                  <p className="mt-1 text-[12px] font-medium text-[#62675d]">
                    {ord.customerName} · {ord.items.length} item · {formatDateTimeID(ord.createdAt)}
                  </p>
                </div>
                <span className="text-[17px] font-extrabold text-[#1d221e]">
                  {formatIDR(ord.totalIdr)}
                </span>
              </Link>
            ))}
          </div>
        )}
      </div>
    </WorkspaceShell>
  );
}
