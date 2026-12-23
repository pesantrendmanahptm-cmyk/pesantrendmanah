"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Menu, X } from "lucide-react";

export function PublicMobileNav({ isAuthenticated, dashboardHref }) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return undefined;
    function onKeyDown(e) {
      if (e.key === "Escape") setOpen(false);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  return (
    <div className="md:hidden">
      <button
        type="button"
        aria-label={open ? "Tutup menu navigasi" : "Buka menu navigasi"}
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className="flex size-[40px] cursor-pointer items-center justify-center rounded-[10px] border border-[#e7e6e0] bg-[#f6f5f2] text-[#1d221e] hover:bg-[#eceae3]"
      >
        {open ? <X className="size-5" /> : <Menu className="size-5" />}
      </button>

      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Navigasi Mobile PesanTrendManah"
          className="absolute inset-x-0 top-[80px] z-40 border-b border-[#e7e6e0] bg-white px-4 py-4 shadow-lg"
        >
          <nav className="flex flex-col gap-1.5" aria-label="Menu Mobile">
            <a
              href="#program"
              onClick={() => setOpen(false)}
              className="rounded-[10px] px-3 py-2.5 text-[14px] font-bold text-[#1d221e] hover:bg-[#f6f5f2]"
            >
              Program Latihan
            </a>
            <a
              href="#jadwal-latihan"
              onClick={() => setOpen(false)}
              className="rounded-[10px] px-3 py-2.5 text-[14px] font-bold text-[#1d221e] hover:bg-[#f6f5f2]"
            >
              Jadwal Latber
            </a>
            <a
              href="#papan-peringkat"
              onClick={() => setOpen(false)}
              className="rounded-[10px] px-3 py-2.5 text-[14px] font-bold text-[#1d221e] hover:bg-[#f6f5f2]"
            >
              Papan Peringkat
            </a>
            <a
              href="#informasi-klub"
              onClick={() => setOpen(false)}
              className="rounded-[10px] px-3 py-2.5 text-[14px] font-bold text-[#1d221e] hover:bg-[#f6f5f2]"
            >
              Informasi Klub
            </a>
            <Link
              href={isAuthenticated ? "/dashboard/shop" : "/login?redirectTo=%2Fdashboard%2Fshop"}
              onClick={() => setOpen(false)}
              className="rounded-[10px] px-3 py-2.5 text-[14px] font-bold text-[#1d221e] hover:bg-[#f6f5f2]"
            >
              Toko Klub
            </Link>
            <div className="mt-2 grid grid-cols-2 gap-2 border-t border-[#e7e6e0] pt-3">
              {isAuthenticated ? (
                <Link
                  href={dashboardHref}
                  onClick={() => setOpen(false)}
                  className="col-span-2 inline-flex h-[42px] items-center justify-center rounded-[10px] bg-[#ffda42] text-[13px] font-extrabold text-[#1d221e]"
                >
                  Buka Dasbor Saya
                </Link>
              ) : (
                <>
                  <Link
                    href="/login"
                    onClick={() => setOpen(false)}
                    className="inline-flex h-[42px] items-center justify-center rounded-[10px] border border-[#e7e6e0] bg-[#f6f5f2] text-[13px] font-bold text-[#1d221e]"
                  >
                    Masuk
                  </Link>
                  <Link
                    href="/register"
                    onClick={() => setOpen(false)}
                    className="inline-flex h-[42px] items-center justify-center rounded-[10px] bg-[#ffda42] text-[13px] font-extrabold text-[#1d221e]"
                  >
                    Daftar Anggota
                  </Link>
                </>
              )}
            </div>
          </nav>
        </div>
      )}
    </div>
  );
}
