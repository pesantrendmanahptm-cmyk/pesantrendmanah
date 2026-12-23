import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { getCurrentActor } from "@/lib/auth/session";
import { getDashboardPathForRole } from "@/lib/permissions/guard";
import { ROLES } from "@/lib/permissions/constants";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Akses Ditolak",
  robots: { index: false, follow: false },
};

export default async function UnauthorizedPage() {
  const actor = await getCurrentActor();
  const backHref =
    actor.isAuthenticated && actor.role !== ROLES.GUEST
      ? getDashboardPathForRole(actor.role)
      : "/";

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#f6f5f2] px-4 py-12">
      <div className="w-full max-w-[440px] rounded-[20px] border border-[#e7e6e0] bg-[#ffffff] p-7 text-center">
        <div className="mx-auto flex size-[48px] items-center justify-center rounded-[12px] bg-[#fbe9e8] text-[#a83332]">
          <ShieldAlert className="size-6" />
        </div>
        <p className="mt-4 text-[10px] font-extrabold uppercase tracking-wider text-[#a83332]">
          AKSES DITOLAK · 403
        </p>
        <h1 className="mt-1 text-[24px] font-extrabold text-[#1d221e]">
          Anda Tidak Memiliki Izin
        </h1>
        <p className="mt-2 text-[13px] font-medium leading-relaxed text-[#62675d]">
          Halaman atau modul yang Anda buka dibatasi oleh matriks role PesanTrendManah atau akun
          Anda sedang tidak aktif.
        </p>
        <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
          <Link
            href={backHref}
            className="inline-flex h-[42px] items-center justify-center rounded-[10px] bg-[#ffda42] px-4 text-[13px] font-extrabold text-[#1d221e] hover:bg-[#ffd11a]"
          >
            Kembali ke Ruang Kerja
          </Link>
          <Link
            href="/"
            className="inline-flex h-[42px] items-center justify-center rounded-[10px] border border-[#e7e6e0] bg-[#f6f5f2] px-4 text-[13px] font-bold text-[#1d221e]"
          >
            Beranda Publik
          </Link>
        </div>
      </div>
    </div>
  );
}
