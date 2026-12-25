"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Award,
  BarChart3,
  Bell,
  CalendarDays,
  ChevronRight,
  ClipboardList,
  FileText,
  Home,
  LayoutGrid,
  Loader2,
  LogOut,
  Menu,
  Package,
  Search,
  Settings,
  ShoppingBag,
  ShoppingCart,
  Target,
  Trophy,
  UserCheck,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { CLUB_INFO } from "@/lib/config/club";
import { PERMISSIONS, ROLE_LABELS, ROLES } from "@/lib/permissions/constants";
import { getDashboardPathForRole } from "@/lib/permissions/guard";
import { hasActorPermission } from "@/lib/permissions/matrix";
import { cn } from "@/lib/utils/cn";

function buildNavSections(actor, dashboardHref) {
  const role = actor?.role;
  const core = [
    { label: "Dasbor", href: dashboardHref, icon: LayoutGrid, exact: true },
    { label: "Skoring", href: "/dashboard/scoring", icon: Target },
    { label: "Toko Klub", href: "/dashboard/shop", icon: ShoppingBag },
  ];

  if (role === ROLES.GUEST && hasActorPermission(actor, PERMISSIONS.MEMBERSHIP_APPLY)) {
    core.push({ label: "Gabung Anggota", href: "/dashboard/membership", icon: UserPlus });
  }

  core.push({ label: "Beranda Publik", href: "/", icon: Home, exact: true });

  const management = [];

  if (hasActorPermission(actor, PERMISSIONS.MEMBERSHIP_APPLICATIONS_VERIFY)) {
    management.push({
      label: "Verifikasi & Paket Klub",
      href: "/dashboard/membership",
      icon: UserCheck,
    });
  }
  if (hasActorPermission(actor, PERMISSIONS.USERS_MANAGE)) {
    management.push({ label: "Manajemen Pengguna", href: "/dashboard/users", icon: Users });
  }
  if (
    hasActorPermission(actor, PERMISSIONS.MEMBERS_READ_ALL) ||
    hasActorPermission(actor, PERMISSIONS.MEMBERS_READ_ASSIGNED) ||
    hasActorPermission(actor, PERMISSIONS.MEMBERS_READ_OWN)
  ) {
    management.push({
      label: role === ROLES.MEMBER ? "Profil Atlet" : "Anggota & Atlet",
      href: "/dashboard/members",
      icon: UserCheck,
    });
  }
  if (
    hasActorPermission(actor, PERMISSIONS.COACHES_MANAGE) ||
    hasActorPermission(actor, PERMISSIONS.COACHES_READ_OWN)
  ) {
    management.push({ label: "Pelatih", href: "/dashboard/coaches", icon: Award });
  }
  if (hasActorPermission(actor, PERMISSIONS.TRAINING_READ)) {
    management.push({ label: "Jadwal Latihan", href: "/dashboard/training", icon: CalendarDays });
  }
  if (hasActorPermission(actor, PERMISSIONS.LATBER_READ)) {
    management.push({ label: "Latber Klub", href: "/dashboard/latber", icon: ClipboardList });
  }
  if (hasActorPermission(actor, PERMISSIONS.COMPETITIONS_READ)) {
    management.push({ label: "Kompetisi", href: "/dashboard/competitions", icon: Trophy });
  }
  if (
    hasActorPermission(actor, PERMISSIONS.LEADERBOARD_READ) ||
    hasActorPermission(actor, PERMISSIONS.SCORING_SESSION_READ_OWN)
  ) {
    management.push({
      label: role === ROLES.GUEST ? "Riwayat Uji Coba" : "Riwayat & Peringkat",
      href: "/dashboard/scoring/history",
      icon: BarChart3,
    });
  }
  if (hasActorPermission(actor, PERMISSIONS.SCORING_RULES_MANAGE)) {
    management.push({ label: "Aturan Scoring", href: "/dashboard/scoring/rules", icon: Settings });
  }
  if (
    hasActorPermission(actor, PERMISSIONS.CONTENT_MANAGE_CLUB_CORE) ||
    hasActorPermission(actor, PERMISSIONS.CONTENT_MANAGE_EDITORIAL)
  ) {
    management.push({ label: "Konten Klub", href: "/dashboard/content", icon: FileText });
  }
  if (
    hasActorPermission(actor, PERMISSIONS.SHOP_ORDERS_READ_OWN) ||
    hasActorPermission(actor, PERMISSIONS.SHOP_ORDERS_READ_ALL)
  ) {
    management.push({
      label: role === ROLES.SUPER_ADMIN ? "Pesanan & Verifikasi" : "Pesanan Saya",
      href: "/dashboard/shop/orders",
      icon: Package,
    });
  }
  if (hasActorPermission(actor, PERMISSIONS.SHOP_PRODUCTS_MANAGE)) {
    management.push({ label: "Kelola Produk & Stok", href: "/dashboard/shop/manage", icon: ShoppingBag });
  }
  if (
    hasActorPermission(actor, PERMISSIONS.REPORTS_CLUB_ALL_READ) ||
    hasActorPermission(actor, PERMISSIONS.REPORTS_COACHING_READ) ||
    hasActorPermission(actor, PERMISSIONS.REPORTS_PERSONAL_READ)
  ) {
    management.push({ label: "Laporan & Analitik", href: "/dashboard/reports", icon: BarChart3 });
  }

  return { core, management };
}

/**
 * Shell ruang kerja konsisten dengan desain Figma 02/03/04.
 * Responsif pada desktop (1440px), tablet (768px), dan mobile (390px).
 */
export function WorkspaceShell({
  actor,
  pageTitle,
  children,
  cartCount = 0,
  onCartClick,
  searchQuery = "",
  onSearchChange,
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [localSearch, setLocalSearch] = useState(searchQuery);
  const [notifOpen, setNotifOpen] = useState(false);
  const [pendingNav, setPendingNav] = useState(null);

  const activePendingHref =
    pendingNav && pendingNav.fromPathname === pathname ? pendingNav.href : null;

  const dashboardHref = getDashboardPathForRole(actor.role, Boolean(actor.isAuthenticated));

  const { core, management } = buildNavSections(actor, dashboardHref);

  useEffect(() => {
    if (!mobileMenuOpen && !notifOpen) return undefined;
    function onKeyDown(e) {
      if (e.key === "Escape") {
        setMobileMenuOpen(false);
        setNotifOpen(false);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileMenuOpen, notifOpen]);

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.push("/");
      router.refresh();
    } finally {
      setLoggingOut(false);
    }
  }

  function handleSearchInput(e) {
    const val = e.target.value;
    setLocalSearch(val);
    if (onSearchChange) onSearchChange(val);
  }

  function handleSearchKeyDown(e) {
    if (e.key === "Enter" && !onSearchChange && localSearch.trim()) {
      if (actor.role === ROLES.MEMBER || actor.role === ROLES.GUEST) {
        router.push("/dashboard/scoring/history");
      } else {
        router.push(`/dashboard/members?search=${encodeURIComponent(localSearch.trim())}`);
      }
    }
  }

  const isActive = (item) => {
    if (item.exact) return pathname === item.href;
    if (item.href === "/dashboard/scoring" && pathname.startsWith("/dashboard/scoring/history")) {
      return false;
    }
    if (item.href === "/dashboard/scoring" && pathname.startsWith("/dashboard/scoring/rules")) {
      return false;
    }
    if (item.href === "/dashboard/shop" && pathname.startsWith("/dashboard/shop/orders")) {
      return false;
    }
    if (item.href === "/dashboard/shop" && pathname.startsWith("/dashboard/shop/manage")) {
      return false;
    }
    return pathname === item.href || pathname.startsWith(`${item.href}/`);
  };

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between px-[18px] py-[24px]">
      <div className="flex flex-col gap-[24px] overflow-y-auto pr-1">
        <Link href={dashboardHref} className="flex items-center gap-[9px]">
          <div className="flex size-[35px] shrink-0 items-center justify-center rounded-[9px] bg-[#ffda42]">
            <Image
              src="/icons/figma/target-dark.svg"
              alt="Logo PesanTrendManah"
              width={19}
              height={19}
            />
          </div>
          <div className="flex flex-col">
            <span className="text-[16px] font-extrabold leading-[20px] text-[#1d221e]">
              PesanTrendManah
            </span>
            <span className="text-[9px] font-extrabold tracking-wide text-[#62675d]">
              MANAJEMEN KLUB
            </span>
          </div>
        </Link>

        <nav className="flex flex-col gap-[5px]" aria-label="Navigasi Ruang Kerja">
          <p className="px-[10px] py-[6px] text-[10px] font-extrabold tracking-wider text-[#62675d]">
            RUANG KERJA
          </p>
          {core.map((item) => {
            const Icon = item.icon;
            const active = isActive(item);
            const isPending = activePendingHref === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                prefetch
                onClick={() => {
                  setMobileMenuOpen(false);
                  if (item.href !== pathname) {
                    setPendingNav({ href: item.href, fromPathname: pathname });
                  }
                }}
                className={cn(
                  "flex h-[44px] items-center justify-between gap-[12px] rounded-[10px] px-[12px] text-[13px] transition-all duration-100 active:scale-[0.99]",
                  active || isPending
                    ? "bg-[#ffda42] font-extrabold text-[#1d221e]"
                    : "font-semibold text-[#62675d] hover:bg-[#f6f5f2] hover:text-[#1d221e]"
                )}
              >
                <span className="flex min-w-0 items-center gap-[12px]">
                  <Icon className="size-[18px] shrink-0" />
                  <span className="truncate">{item.label}</span>
                </span>
                {isPending && <Loader2 className="size-3.5 shrink-0 animate-spin text-[#1d221e]" />}
              </Link>
            );
          })}

          {management.length > 0 && (
            <>
              <p className="mt-3 px-[10px] py-[6px] text-[10px] font-extrabold tracking-wider text-[#62675d]">
                MODUL KLUB
              </p>
              {management.map((item) => {
                const Icon = item.icon;
                const active = isActive(item);
                const isPending = activePendingHref === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    prefetch
                    onClick={() => {
                      setMobileMenuOpen(false);
                      if (item.href !== pathname) {
                        setPendingNav({ href: item.href, fromPathname: pathname });
                      }
                    }}
                    className={cn(
                      "flex h-[40px] items-center justify-between gap-[11px] rounded-[10px] px-[12px] text-[12.5px] transition-all duration-100 active:scale-[0.99]",
                      active || isPending
                        ? "bg-[#fff4c5] font-extrabold text-[#1d221e]"
                        : "font-semibold text-[#62675d] hover:bg-[#f6f5f2] hover:text-[#1d221e]"
                    )}
                  >
                    <span className="flex min-w-0 items-center gap-[11px]">
                      <Icon className="size-[16px] shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {isPending && (
                      <Loader2 className="size-3.5 shrink-0 animate-spin text-[#6b5111]" />
                    )}
                  </Link>
                );
              })}
            </>
          )}
        </nav>
      </div>

      <div className="mt-4 flex flex-col gap-3">
        <div className="flex flex-col gap-[6px] rounded-[12px] bg-[#222923] px-[13px] py-[12px]">
          <p className="text-[10px] font-extrabold text-[#ffda42]">● KLUB AKTIF</p>
          <p className="text-[15px] font-extrabold leading-[19px] text-white">Musim 2026</p>
          <p className="text-[11px] font-medium text-[#d6ddd4]">{CLUB_INFO.cityProvince}</p>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          disabled={loggingOut}
          className="flex h-[40px] w-full cursor-pointer items-center justify-center gap-2 rounded-[10px] border border-[#e7e6e0] bg-[#ffffff] text-[12px] font-bold text-[#a83332] hover:bg-[#fbe9e8]"
        >
          <LogOut className="size-4" />
          {loggingOut ? "Keluar..." : "Keluar Sesi"}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#f6f5f2] text-[#1d221e]">
      {activePendingHref && (
        <div
          aria-hidden="true"
          className="fixed left-0 right-0 top-0 z-50 h-[3px] overflow-hidden bg-[#fff4c5]"
        >
          <div className="h-full w-2/3 animate-pulse rounded-r-full bg-[#ffda42]" />
        </div>
      )}
      <div className="mx-auto flex min-h-screen max-w-[1440px]">
        {/* Sidebar Desktop */}
        <aside className="hidden w-[240px] shrink-0 border-r border-[#e7e6e0] bg-[#ffffff] lg:block">
          <div className="sticky top-0 h-screen">{sidebarContent}</div>
        </aside>

        {/* Drawer Sidebar Mobile/Tablet */}
        {mobileMenuOpen && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Menu Navigasi Ruang Kerja"
            className="fixed inset-0 z-50 flex lg:hidden"
          >
            <div
              className="fixed inset-0 bg-[#1d221e]/50"
              onClick={() => setMobileMenuOpen(false)}
            />
            <aside className="relative z-10 h-full w-[264px] bg-[#ffffff] shadow-xl">
              <button
                type="button"
                aria-label="Tutup menu"
                onClick={() => setMobileMenuOpen(false)}
                className="absolute right-3 top-4 rounded-[8px] bg-[#f6f5f2] p-1.5 text-[#1d221e]"
              >
                <X className="size-4" />
              </button>
              {sidebarContent}
            </aside>
          </div>
        )}

        {/* Main Right Panel */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Topbar */}
          <header className="sticky top-0 z-30 flex h-[76px] items-center justify-between gap-3 border-b border-[#e7e6e0]/70 bg-[#ffffff] px-4 sm:px-[28px]">
            <div className="flex min-w-0 items-center gap-2.5">
              <button
                type="button"
                aria-label="Buka navigasi"
                onClick={() => setMobileMenuOpen(true)}
                className="flex size-9 items-center justify-center rounded-[9px] border border-[#e7e6e0] bg-[#f6f5f2] text-[#1d221e] lg:hidden"
              >
                <Menu className="size-4" />
              </button>
              <div className="flex items-center gap-[8px] truncate text-[13px]">
                <span className="hidden font-semibold text-[#62675d] sm:inline">
                  Ruang Kerja
                </span>
                <ChevronRight className="hidden size-[14px] text-[#62675d] sm:inline" />
                <span className="truncate font-extrabold text-[#1d221e]">{pageTitle}</span>
              </div>
            </div>

            <div className="flex items-center gap-2.5 sm:gap-[13px]">
              <div className="hidden h-[38px] w-[220px] items-center gap-[9px] rounded-[9px] bg-[#f6f5f2] px-[11px] md:flex xl:w-[250px]">
                <Search className="size-[16px] shrink-0 text-[#62675d]" />
                <input
                  type="search"
                  aria-label="Pencarian ruang kerja"
                  value={localSearch}
                  onChange={handleSearchInput}
                  onKeyDown={handleSearchKeyDown}
                  placeholder="Cari di ruang kerja…"
                  className="w-full bg-transparent text-[12px] font-medium text-[#1d221e] placeholder:text-[#62675d] focus:outline-none"
                />
              </div>

              <div className="relative">
                <button
                  type="button"
                  aria-label="Informasi status ruang kerja"
                  aria-expanded={notifOpen}
                  onClick={() => setNotifOpen((prev) => !prev)}
                  className="relative flex size-[39px] cursor-pointer items-center justify-center rounded-[9px] border border-[#e7e6e0] bg-[#ffffff] text-[#1d221e] hover:bg-[#f6f5f2]"
                >
                  <Bell className="size-[18px]" />
                </button>
                {notifOpen && (
                  <div
                    role="dialog"
                    aria-label="Status Ruang Kerja"
                    className="absolute right-0 top-[46px] z-40 w-[280px] rounded-[14px] border border-[#e7e6e0] bg-white p-3.5 shadow-lg"
                  >
                    <p className="text-[12px] font-extrabold text-[#1d221e]">
                      Status Ruang Kerja
                    </p>
                    <p className="mt-1 text-[11px] font-medium text-[#62675d]">
                      {actor.isDemo
                        ? "Berjalan pada mode simulasi data lokal."
                        : "Koneksi database klub aktif dan siap digunakan."}
                    </p>
                    <Link
                      href="/dashboard/training"
                      onClick={() => setNotifOpen(false)}
                      className="mt-2.5 inline-block text-[11px] font-bold text-[#b54814] hover:underline"
                    >
                      Lihat jadwal latihan terbaru →
                    </Link>
                  </div>
                )}
              </div>

              {onCartClick ? (
                <button
                  type="button"
                  onClick={onCartClick}
                  className="flex h-[39px] cursor-pointer items-center gap-[7px] rounded-[9px] bg-[#ffda42] px-[10px] text-[12px] font-extrabold text-[#1d221e] hover:bg-[#ffd11a]"
                >
                  <ShoppingCart className="size-[16px]" />
                  <span className="hidden sm:inline">Keranjang</span>
                  <span>{cartCount}</span>
                </button>
              ) : (
                hasActorPermission(actor, PERMISSIONS.SHOP_CART_MANAGE) && (
                  <Link
                    href="/dashboard/shop?cart=1"
                    className="hidden h-[39px] items-center gap-[7px] rounded-[9px] border border-[#e7e6e0] bg-[#f6f5f2] px-[10px] text-[12px] font-bold text-[#1d221e] hover:bg-[#fff4c5] sm:flex"
                  >
                    <ShoppingCart className="size-[15px]" />
                    <span>Toko</span>
                  </Link>
                )
              )}

              <div className="flex items-center gap-[8px]">
                {actor.avatarUrl ? (
                  <Image
                    src={actor.avatarUrl}
                    alt={actor.fullName}
                    width={35}
                    height={35}
                    className="size-[35px] rounded-full object-cover"
                  />
                ) : (
                  <div className="flex size-[35px] items-center justify-center rounded-full bg-[#222923] text-[12px] font-extrabold text-[#ffda42]">
                    {actor.fullName?.slice(0, 2).toUpperCase()}
                  </div>
                )}
                <div className="hidden flex-col sm:flex">
                  <span className="text-[12px] font-extrabold leading-[15px] text-[#1d221e]">
                    {actor.fullName}
                  </span>
                  <span className="text-[10px] font-medium leading-[13px] text-[#62675d]">
                    {ROLE_LABELS[actor.role] || actor.role}
                  </span>
                </div>
              </div>
            </div>
          </header>

          {/* Content Container */}
          <main className="flex-1 px-4 py-5 sm:px-[28px] sm:py-[24px]">{children}</main>
        </div>
      </div>
    </div>
  );
}
