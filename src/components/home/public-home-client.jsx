import Image from "next/image";
import Link from "next/link";
import { CLUB_INFO, resolveClubContactSocial } from "@/lib/config/club";
import { formatIDR, formatMonthYearID } from "@/lib/utils/formatters";
import { getDashboardPathForRole } from "@/lib/permissions/guard";
import { ROLES } from "@/lib/permissions/constants";
import { PublicMobileNav } from "./public-mobile-nav";

/**
 * Halaman Beranda Publik (`01 · Beranda Publik` dari Figma node 7:2).
 * Mendukung akses pengunjung anonim maupun Tamu Terdaftar secara aman tanpa membocorkan PII.
 */
export function PublicHomeView({ actor, data }) {
  const isAuthenticated = Boolean(actor?.isAuthenticated);
  const dashboardHref = getDashboardPathForRole(actor?.role, isAuthenticated);
  const currentMonthYear = formatMonthYearID();
  const contactSocial = resolveClubContactSocial(data.contents);

  const programs = [
    {
      title: "Dasar Panahan",
      desc: "Pengenalan alat, keselamatan, dan teknik dasar.",
      icon: "/icons/figma/target-dark.svg",
    },
    {
      title: "Kelas Pengembangan",
      desc: "Latihan terarah untuk meningkatkan konsistensi.",
      icon: "/icons/figma/spark.svg",
    },
    {
      title: "Latihan Bersama",
      desc: "Sesi komunitas lintas kategori dan pengalaman.",
      icon: "/icons/figma/people.svg",
    },
  ];

  const clubProfile = data.contents?.find((c) => c.contentType === "club_profile");
  const achievement = data.contents?.find((c) => c.contentType === "achievement");

  return (
    <div className="flex min-h-screen flex-col bg-[#f6f5f2] text-[#1d221e]">
      {/* Navigasi Publik (Figma 7:3) */}
      <header className="sticky top-0 z-30 border-b border-[#e7e6e0]/70 bg-[#ffffff]">
        <div className="relative mx-auto flex h-[80px] max-w-[1440px] items-center justify-between px-4 sm:h-[88px] sm:px-8 lg:px-[80px]">
          <Link href="/" className="flex items-center gap-[11px]">
            <div className="flex size-[38px] items-center justify-center rounded-[10px] bg-[#ffda42]">
              <Image
                src="/icons/figma/target-dark.svg"
                alt="Logo PesanTrendManah"
                width={20}
                height={20}
              />
            </div>
            <span className="text-[18px] font-extrabold tracking-tight text-[#1d221e] sm:text-[20px]">
              PesanTrendManah
            </span>
          </Link>

          <nav className="hidden items-center gap-[26px] md:flex" aria-label="Navigasi Publik">
            <span className="rounded-[7px] bg-[#fff4c5] px-[9px] py-[5px] text-[10px] font-extrabold text-[#6b5111]">
              Beranda
            </span>
            <a
              href="#program"
              className="text-[13px] font-semibold text-[#62675d] transition-colors hover:text-[#1d221e]"
            >
              Program
            </a>
            <a
              href="#jadwal-latihan"
              className="text-[13px] font-semibold text-[#62675d] transition-colors hover:text-[#1d221e]"
            >
              Jadwal Latber
            </a>
            <a
              href="#papan-peringkat"
              className="text-[13px] font-semibold text-[#62675d] transition-colors hover:text-[#1d221e]"
            >
              Peringkat
            </a>
            <Link
              href={isAuthenticated ? "/dashboard/shop" : "/login?redirectTo=%2Fdashboard%2Fshop"}
              className="text-[13px] font-semibold text-[#62675d] transition-colors hover:text-[#1d221e]"
            >
              Toko Klub
            </Link>
          </nav>

          <div className="flex items-center gap-2">
            {isAuthenticated ? (
              <Link
                href={dashboardHref}
                className="inline-flex h-[42px] items-center justify-center rounded-[10px] bg-[#ffda42] px-[16px] text-[13px] font-extrabold text-[#1d221e] hover:bg-[#ffd11a] sm:h-[44px]"
              >
                {actor?.role === ROLES.GUEST ? "Dasbor Tamu" : "Dasbor Saya"}
              </Link>
            ) : (
              <Link
                href="/login"
                className="inline-flex h-[42px] items-center justify-center rounded-[10px] bg-[#1d221e] px-[16px] text-[13px] font-bold text-white hover:bg-[#222923] sm:h-[44px]"
              >
                Masuk
              </Link>
            )}
            <PublicMobileNav isAuthenticated={isAuthenticated} dashboardHref={dashboardHref} />
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col gap-[24px] px-4 py-5 sm:px-8 lg:px-[80px] lg:py-[24px]">
        {/* Hero Klub (Figma 7:4) */}
        <section className="relative flex min-h-[420px] w-full flex-col justify-between overflow-hidden rounded-[24px] bg-[#222923] md:min-h-[480px]">
          <div className="relative h-[240px] w-full md:absolute md:inset-y-0 md:right-0 md:h-full md:w-[62%]">
            <Image
              src="/images/figma/hero-archery.png"
              alt="Pemanah berlatih di lapangan PesanTrendManah"
              fill
              priority
              sizes="(max-width: 768px) 100vw, 62vw"
              className="object-cover object-center"
            />
            <div
              className="absolute inset-0 hidden md:block"
              style={{
                backgroundImage:
                  "linear-gradient(90deg, rgb(34, 41, 35) 0%, rgba(34, 41, 35, 0.95) 23%, rgba(34, 41, 35, 0) 67%, rgba(34, 41, 35, 0) 100%)",
              }}
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#222923] via-[#222923]/30 to-transparent md:hidden" />
          </div>

          <div className="relative z-10 flex max-w-[600px] flex-col items-start gap-[17px] px-6 py-8 sm:px-[48px] sm:py-[55px]">
            <span className="rounded-[7px] bg-[#ffda42] px-[9px] py-[5px] text-[10px] font-extrabold text-[#1d221e]">
              ● KLUB PANAHAN / {CLUB_INFO.cityShort.toUpperCase()}
            </span>
            <h1 className="text-[36px] font-extrabold leading-[1.15] tracking-[-1.2px] text-white sm:text-[50px] lg:text-[61px] lg:leading-[76px] lg:tracking-[-2.44px]">
              Bidik Lebih Jauh.
              <br />
              Tumbuh Bersama.
            </h1>
            <p className="max-w-[400px] text-[15px] font-medium leading-[22px] text-[#ebece7] sm:text-[16px]">
              Dari panah pertama hingga podium. Temukan ritme latihanmu bersama komunitas
              PesanTrendManah.
            </p>
            <div className="flex flex-wrap items-center gap-[12px] pt-1">
              {isAuthenticated ? (
                <Link
                  href={dashboardHref}
                  className="inline-flex h-[44px] items-center justify-center rounded-[10px] bg-[#ffda42] px-[16px] text-[13px] font-bold text-[#1d221e] hover:bg-[#ffd11a]"
                >
                  Buka Ruang Kerja ↗
                </Link>
              ) : (
                <>
                  <Link
                    href="/register"
                    className="inline-flex h-[44px] items-center justify-center rounded-[10px] bg-[#ffda42] px-[16px] text-[13px] font-bold text-[#1d221e] hover:bg-[#ffd11a]"
                  >
                    Daftar Sebagai Tamu ↗
                  </Link>
                  <Link
                    href="/login"
                    className="inline-flex h-[44px] items-center justify-center rounded-[10px] bg-[#404840] px-[16px] text-[13px] font-bold text-white hover:bg-[#313831]"
                  >
                    Masuk →
                  </Link>
                </>
              )}
            </div>
          </div>

          <div className="absolute bottom-[24px] right-[24px] z-10 hidden rounded-[8px] bg-[#ffda42] px-[11px] py-[8px] sm:block">
            <span className="text-[10px] font-extrabold text-[#1d221e]">
              01 / LAPANGAN KLUB
            </span>
          </div>
        </section>

        {/* 01 · Program Latihan (Figma 7:5) */}
        <section id="program" className="flex flex-col gap-[14px] pt-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-[12px]">
              <span className="rounded-[7px] bg-[#fff4c5] px-[9px] py-[5px] text-[10px] font-extrabold text-[#6b5111]">
                01
              </span>
              <h2 className="text-[23px] font-extrabold leading-[34px] text-[#1d221e] sm:text-[27px]">
                Program latihan
              </h2>
            </div>
            <p className="text-[13px] font-semibold text-[#62675d]">
              Jalur latihan untuk semua level
            </p>
          </div>

          <div className="grid grid-cols-1 gap-[16px] md:grid-cols-3">
            {programs.map((prog) => (
              <div
                key={prog.title}
                className="flex min-h-[130px] flex-col justify-center gap-[8px] rounded-[16px] border border-[#e7e6e0] bg-[#ffffff] px-[16px] py-[14px]"
              >
                <div className="flex size-[32px] items-center justify-center rounded-[8px] bg-[#fff4c5]">
                  <Image src={prog.icon} alt="" width={20} height={20} />
                </div>
                <h3 className="text-[17px] font-extrabold leading-[21px] text-[#1d221e]">
                  {prog.title}
                </h3>
                <p className="text-[13px] font-medium leading-[18px] text-[#62675d]">
                  {prog.desc}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Jadwal & Peringkat (Figma 7:6) */}
        <section className="grid grid-cols-1 gap-[20px] pt-1 lg:grid-cols-2">
          {/* Latber Mendatang */}
          <div
            id="jadwal-latihan"
            className="flex flex-col gap-[12px] rounded-[18px] border border-[#e7e6e0] bg-[#ffffff] px-[22px] py-[18px]"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[21px] font-extrabold leading-[29px] text-[#1d221e] sm:text-[23px]">
                Latber mendatang
              </h2>
              <span className="rounded-[7px] bg-[#fff4c5] px-[9px] py-[5px] text-[10px] font-extrabold text-[#6b5111]">
                {currentMonthYear}
              </span>
            </div>

            {data.upcomingSessions.length === 0 ? (
              <div className="rounded-[10px] bg-[#f7f6f3] px-4 py-6 text-center text-[13px] font-medium text-[#62675d]">
                Jadwal latihan & Latber terbaru akan segera diumumkan.
              </div>
            ) : (
              <div className="flex flex-col gap-[12px]">
                {data.upcomingSessions.map((ses) => (
                  <div
                    key={ses.id}
                    className="flex items-center justify-between gap-3 rounded-[10px] bg-[#f7f6f3] px-[10px] py-[8px]"
                  >
                    <div className="flex items-center gap-[12px]">
                      <div className="flex h-[44px] w-[48px] shrink-0 flex-col items-center justify-center rounded-[8px] bg-[#fff4c5] text-[#1d221e]">
                        <span className="text-[17px] font-extrabold leading-[21px]">
                          {ses.dayNumber}
                        </span>
                        <span className="text-[9px] font-extrabold leading-[11px]">
                          {ses.monthShort}
                        </span>
                      </div>
                      <div className="flex flex-col gap-[2px]">
                        <span className="text-[14px] font-bold leading-[18px] text-[#1d221e]">
                          {ses.title}
                        </span>
                        <span className="text-[11px] font-medium leading-[14px] text-[#62675d]">
                          {ses.dayTimeLabel}
                        </span>
                      </div>
                    </div>
                    <span className="text-right text-[11px] font-semibold text-[#62675d]">
                      {ses.location}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Papan Peringkat */}
          <div
            id="papan-peringkat"
            className="flex flex-col gap-[12px] rounded-[18px] border border-[#e7e6e0] bg-[#ffffff] px-[22px] py-[18px]"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[21px] font-extrabold leading-[29px] text-[#1d221e] sm:text-[23px]">
                Papan peringkat
              </h2>
              <span className="rounded-[7px] bg-[#fff4c5] px-[9px] py-[5px] text-[10px] font-extrabold text-[#6b5111]">
                PEKAN INI
              </span>
            </div>

            {data.leaderboardPreview.length === 0 ? (
              <div className="rounded-[10px] bg-[#f7f6f3] px-4 py-6 text-center text-[13px] font-medium text-[#62675d]">
                Belum ada skor resmi terverifikasi pekan ini.
              </div>
            ) : (
              <div className="flex flex-col gap-[12px]">
                {data.leaderboardPreview.map((row, index) => (
                  <div
                    key={row.rank}
                    className={`flex h-[60px] items-center justify-between rounded-[10px] px-[12px] ${
                      index === 0 ? "bg-[#fff8d9]" : "bg-[#f7f6f3]"
                    }`}
                  >
                    <div className="flex items-center gap-[15px]">
                      <span
                        className={`text-[18px] font-extrabold ${
                          index === 0 ? "text-[#825500]" : "text-[#62675d]"
                        }`}
                      >
                        {row.rank}
                      </span>
                      <div className="flex flex-col">
                        <span className="text-[14px] font-bold leading-[18px] text-[#1d221e]">
                          {row.name}
                        </span>
                        <span className="text-[11px] font-medium leading-[14px] text-[#62675d]">
                          {row.discipline}
                        </span>
                      </div>
                    </div>
                    <span className="text-[16px] font-extrabold text-[#1d221e]">
                      {row.score} poin
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* 02 · Pilihan dari Toko Klub (Figma 7:7) */}
        <section className="flex flex-col gap-[13px] pt-1">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-[12px]">
              <span className="rounded-[7px] bg-[#fff4c5] px-[9px] py-[5px] text-[10px] font-extrabold text-[#6b5111]">
                02
              </span>
              <h2 className="text-[23px] font-extrabold leading-[34px] text-[#1d221e] sm:text-[27px]">
                Pilihan dari Toko Klub
              </h2>
            </div>

            <Link
              href={isAuthenticated ? "/dashboard/shop" : "/login?redirectTo=%2Fdashboard%2Fshop"}
              className="inline-flex h-[44px] items-center justify-center rounded-[10px] bg-[#ffda42] px-[16px] text-[13px] font-bold text-[#1d221e] hover:bg-[#ffd11a]"
            >
              Lihat katalog →
            </Link>
          </div>

          {data.featuredProducts.length === 0 ? (
            <div className="rounded-[16px] border border-[#e7e6e0] bg-[#ffffff] px-4 py-8 text-center text-[13px] font-medium text-[#62675d]">
              Belum ada produk yang dipublikasikan. Admin dapat menambahkan barang di menu Kelola Produk & Stok.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-[16px] md:grid-cols-3">
              {data.featuredProducts.map((prod) => (
                <Link
                  key={prod.id}
                  href={
                    isAuthenticated
                      ? `/dashboard/shop/products/${prod.id}`
                      : "/login?redirectTo=%2Fdashboard%2Fshop"
                  }
                  className="group flex flex-col gap-[10px] rounded-[16px] border border-[#e7e6e0] bg-[#ffffff] p-[10px] transition-colors hover:border-[#ffda42]"
                >
                  <div className="relative h-[160px] w-full overflow-hidden rounded-[10px] bg-[#f7f6f3] sm:h-[144px]">
                    <Image
                      src={prod.imageUrl}
                      alt={prod.name}
                      fill
                      sizes="(max-width: 768px) 100vw, 33vw"
                      className="object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                    />
                  </div>
                  <div className="flex flex-col gap-[4px] px-[5px] pb-1">
                    <span className="text-[10px] font-extrabold text-[#c65119]">
                      {prod.categoryLabel}
                    </span>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[16px] font-extrabold text-[#1d221e]">
                        {prod.name}
                      </span>
                      <span className="text-[14px] font-bold text-[#1d221e]">
                        {formatIDR(prod.priceIdr)}
                      </span>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>

        {/* Informasi Klub, Prestasi & Kontak (Publik Terkelola CMS) */}
        <section id="informasi-klub" className="grid grid-cols-1 gap-[16px] pb-3 pt-1 md:grid-cols-3">
          <div className="rounded-[16px] border border-[#e7e6e0] bg-[#ffffff] p-4">
            <p className="text-[10px] font-extrabold uppercase text-[#b54814]">IDENTITAS KLUB</p>
            <h3 className="mt-1 text-[16px] font-extrabold text-[#1d221e]">
              {clubProfile?.title || `Tentang ${CLUB_INFO.name}`}
            </h3>
            <p className="mt-1.5 text-[12px] font-medium leading-[18px] text-[#62675d]">
              {clubProfile?.summary ||
                `Klub panahan ${CLUB_INFO.name} (${CLUB_INFO.cityProvince}) — pembinaan Barebow Standart, Barebow Tradisi, Horsebow, Jemparingan, dan Busur Perpani.`}
            </p>
          </div>
          <div className="rounded-[16px] border border-[#e7e6e0] bg-[#ffffff] p-4">
            <p className="text-[10px] font-extrabold uppercase text-[#b54814]">PRESTASI TERBARU</p>
            <h3 className="mt-1 text-[16px] font-extrabold text-[#1d221e]">
              {achievement?.title || "Belum ada prestasi tercatat"}
            </h3>
            <p className="mt-1.5 text-[12px] font-medium leading-[18px] text-[#62675d]">
              {achievement?.summary ||
                "Catatan prestasi dan kejuaraan klub dapat ditambahkan oleh admin melalui menu Konten Klub."}
            </p>
          </div>
          <div className="rounded-[16px] border border-[#e7e6e0] bg-[#ffffff] p-4">
            <p className="text-[10px] font-extrabold uppercase text-[#b54814]">KONTAK & LAPANGAN</p>
            <h3 className="mt-1 text-[16px] font-extrabold text-[#1d221e]">
              {contactSocial.title}
            </h3>
            <p className="mt-1.5 text-[12px] font-medium leading-[18px] text-[#62675d]">
              {contactSocial.address}
            </p>
            <a
              href={contactSocial.whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-2.5 inline-flex items-center gap-1.5 text-[12px] font-extrabold text-[#226247] hover:underline"
            >
              WhatsApp Admin: {contactSocial.whatsappNumber} →
            </a>
          </div>
        </section>
      </main>

      {/* Footer Klub (Figma 7:8) + Tautan Media Sosial & WhatsApp */}
      <footer className="bg-[#222923]">
        <div className="mx-auto flex max-w-[1440px] flex-col gap-5 px-4 py-6 sm:px-8 lg:px-[80px]">
          <div className="flex flex-col justify-between gap-4 border-b border-white/10 pb-5 md:flex-row md:items-center">
            <div className="space-y-1.5">
              <div className="flex items-center gap-[10px]">
                <Image src="/icons/figma/target-yellow.svg" alt="" width={20} height={20} />
                <span className="text-[17px] font-extrabold text-white">PesanTrendManah</span>
              </div>
              <p className="max-w-[460px] text-[12px] font-medium leading-relaxed text-[#d6ddd4]">
                {CLUB_INFO.address}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {contactSocial.instagramUrl && (
                <a
                  href={contactSocial.instagramUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Instagram PesanTrendManah"
                  className="inline-flex h-[38px] items-center gap-2 rounded-[10px] border border-white/15 bg-white/5 px-3 text-[12px] font-bold text-white transition-colors hover:border-[#ffda42] hover:text-[#ffda42]"
                >
                  <svg viewBox="0 0 24 24" className="size-4 fill-current" aria-hidden="true">
                    <path d="M7.75 2h8.5A5.75 5.75 0 0 1 22 7.75v8.5A5.75 5.75 0 0 1 16.25 22h-8.5A5.75 5.75 0 0 1 2 16.25v-8.5A5.75 5.75 0 0 1 7.75 2Zm0 1.8A3.95 3.95 0 0 0 3.8 7.75v8.5a3.95 3.95 0 0 0 3.95 3.95h8.5a3.95 3.95 0 0 0 3.95-3.95v-8.5a3.95 3.95 0 0 0-3.95-3.95h-8.5Zm9.1 1.65a1.2 1.2 0 1 1 0 2.4 1.2 1.2 0 0 1 0-2.4ZM12 7a5 5 0 1 1 0 10 5 5 0 0 1 0-10Zm0 1.8A3.2 3.2 0 1 0 12 15.2a3.2 3.2 0 0 0 0-6.4Z" />
                  </svg>
                  Instagram
                </a>
              )}

              {contactSocial.youtubeUrl && (
                <a
                  href={contactSocial.youtubeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="YouTube PesanTrendManah"
                  className="inline-flex h-[38px] items-center gap-2 rounded-[10px] border border-white/15 bg-white/5 px-3 text-[12px] font-bold text-white transition-colors hover:border-[#ffda42] hover:text-[#ffda42]"
                >
                  <svg viewBox="0 0 24 24" className="size-4 fill-current" aria-hidden="true">
                    <path d="M21.58 7.19a2.75 2.75 0 0 0-1.94-1.95C17.93 4.78 12 4.78 12 4.78s-5.93 0-7.64.46A2.75 2.75 0 0 0 2.42 7.2 28.6 28.6 0 0 0 2 12a28.6 28.6 0 0 0 .42 4.81 2.75 2.75 0 0 0 1.94 1.95c1.71.46 7.64.46 7.64.46s5.93 0 7.64-.46a2.75 2.75 0 0 0 1.94-1.95A28.6 28.6 0 0 0 22 12a28.6 28.6 0 0 0-.42-4.81ZM10 15.05V8.95L15.27 12 10 15.05Z" />
                  </svg>
                  YouTube
                </a>
              )}

              {contactSocial.tiktokUrl && (
                <a
                  href={contactSocial.tiktokUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="TikTok PesanTrendManah"
                  className="inline-flex h-[38px] items-center gap-2 rounded-[10px] border border-white/15 bg-white/5 px-3 text-[12px] font-bold text-white transition-colors hover:border-[#ffda42] hover:text-[#ffda42]"
                >
                  <svg viewBox="0 0 24 24" className="size-4 fill-current" aria-hidden="true">
                    <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-2.88 2.5 2.89 2.89 0 0 1-2.89-2.89 2.89 2.89 0 0 1 2.89-2.89c.28 0 .54.04.79.1v-3.5a6.37 6.37 0 0 0-.79-.05A6.34 6.34 0 0 0 3.15 15.2a6.34 6.34 0 0 0 6.34 6.34 6.34 6.34 0 0 0 6.34-6.34V8.87a8.16 8.16 0 0 0 4.76 1.52v-3.4a4.85 4.85 0 0 1-1-.3Z" />
                  </svg>
                  TikTok
                </a>
              )}

              {contactSocial.whatsappNumber && (
                <a
                  href={contactSocial.whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`WhatsApp ${contactSocial.whatsappNumber}`}
                  className="inline-flex h-[38px] items-center gap-2 rounded-[10px] bg-[#ffda42] px-3.5 text-[12px] font-extrabold text-[#1d221e] transition-colors hover:bg-[#ffd11a]"
                >
                  <svg viewBox="0 0 24 24" className="size-4 fill-current" aria-hidden="true">
                    <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91C21.95 6.45 17.5 2 12.04 2Zm5.79 14.01c-.24.68-1.42 1.3-1.97 1.38-.52.08-1.18.11-1.91-.12-.44-.14-1-.32-1.72-.63-3.03-1.31-5.01-4.37-5.16-4.57-.15-.2-1.23-1.64-1.23-3.13 0-1.49.78-2.22 1.06-2.52.28-.3.6-.38.8-.38.2 0 .4 0 .58.01.18.01.43-.07.67.51.24.59.84 2.05.91 2.2.08.15.13.33.03.53-.1.2-.15.33-.3.5-.15.18-.32.39-.45.53-.15.15-.31.31-.13.61.18.3.79 1.3 1.7 2.11 1.17 1.04 2.15 1.36 2.45 1.51.3.15.48.13.66-.08.18-.2.76-.88.96-1.18.2-.3.4-.25.67-.15.27.1 1.74.82 2.04.97.3.15.5.23.58.35.08.12.08.71-.16 1.39Z" />
                  </svg>
                  WA: {contactSocial.whatsappNumber}
                </a>
              )}
            </div>
          </div>

          <div className="flex flex-col items-start justify-between gap-2 text-[12px] font-medium text-[#d6ddd4] sm:flex-row sm:items-center">
            <span>{CLUB_INFO.cityProvince}</span>
            <span>© 2026 {CLUB_INFO.name}. Seluruh hak cipta dilindungi.</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
