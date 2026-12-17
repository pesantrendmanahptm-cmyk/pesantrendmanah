# FIGMA AUDIT — PesanTrendManah

> **Status Inspeksi Figma:** **TERHUBUNG & TERVERIFIKASI VIA FIGMA MCP**  
> **Tanggal Audit:** 16/12/2026 (Asia/Jakarta)  
> **File Key:** `PaLUUdcytYWWXzKKQsHdm6`  
> **URL Prototipe Referensi:** https://www.figma.com/proto/PaLUUdcytYWWXzKKQsHdm6/Untitled?node-id=7-2&p=f&t=2s1a4TT3KRsDW5CI-1&scaling=min-zoom&content-scaling=fixed&page-id=0%3A1&starting-point-node-id=7%3A2

---

## 1. Available Design Pages (Halaman Desain Figma)

- `0:1` — **Page 1** (satu halaman kanvas utama berisi 4 layar inti, 3 section status overlay/filter prototipe, dan 1 section komponen dropdown sesi).

---

## 2. Available Application Screens (Layar & Section di Figma)

1. **`7:2` — `01 · Beranda Publik`** (`1440 × 1530`): Header navigasi publik, hero klub gelap dengan foto pemanah & gradasi, section `01 Program latihan` (3 kartu), grid 2 kolom `Latber mendatang` + `Papan peringkat`, section `02 Pilihan dari Toko Klub` (3 kartu produk unggulan), dan footer gelap.
2. **`7:9` — `02 · Dasbor Super Admin`** (`1440 × 1080`): Shell ruang kerja (`Sidebar klub` 240px + `Topbar` 76px), 4 kartu KPI (`Total Anggota`, `Sesi Aktif`, `Rata-rata Skor`, `Penjualan Toko`), grafik `Performa mingguan` + `Jadwal latihan mendatang`, dan tabel `Aktivitas & hasil skor terbaru`.
3. **`7:11` — `03 · Sistem Skor Panahan`** (`1440 × 1080`): Shell ruang kerja, panel `Pengaturan sesi` (4 dropdown: Atlet, Kategori busur, Jarak, Target face), kartu `Target interaktif` konsentris 10-cincin + legenda warna + petunjuk `X/M`, kartu `Input nilai` (tombol `X`, `10`–`1`, `M`, `Undo`, status panah), kartu `Ringkasan skor` per rambahan + box gelap `Total kumulatif`, serta bar `CATATAN SESI`.
4. **`7:13` — `04 · Katalog Toko`** (`1440 × 1080`): Shell ruang kerja dengan tombol `Keranjang` di topbar, banner gelap `PERLENGKAPAN PANAHAN`, filter kategori (`Semua produk`, `Busur`, `Anak Panah`, `Aksesori`), grid 6 kartu produk, dan catatan `AMBIL DI KLUB`.
5. **Section Prototipe Tambahan:**
   - `7:1022` (`Status prototipe · Hasil skor`): State interaktif `7:1023`..`7:2300` setelah nilai dicatat (`✓ Nilai X tercatat`, pembaruan rambahan & total kumulatif, serta `Undo`).
   - `7:2415` (`Status prototipe · Keranjang belanja`): Drawer/overlay `7:867` (keranjang kosong), `7:2516`..`7:3646` (item dengan kontrol `-` / `+` & subtotal), dan `7:2416` (`Checkout simulasi`).
   - `7:3752` (`Status prototipe · Filter katalog`): Frame hasil filter `7:3753` (Busur), `7:3917` (Anak Panah), `7:4081` (Aksesori).
   - `7:4257` (`Komponen prototipe · Pemilih sesi`): Varian komponen dropdown untuk Atlet (`Rania Putri`, `Fajar Pratama`, `Alya Nabila`), Kategori busur (`Olympic Recurve`, `Standard Bow`, `Compound`, `Barebow & Horsebow`), Jarak (`30 m`, `18 m`, `50 m`, `70 m`), dan Target face (`80 cm · 10 cincin`, `40 cm · 10 cincin`, `122 cm · 10 cincin`).

---

## 3. Brand Colors (Token Warna Aktual Figma)

Catatan: `get_variable_defs` mengembalikan `{}` karena file Figma menggunakan nilai warna langsung pada layer. Berikut seluruh warna terukur dari `get_design_context`:

| Token CSS | Hex | Penggunaan di Figma |
|---|---|---|
| `--ptm-bg-main` | `#f6f5f2` | Latar kanvas utama beranda & workspace |
| `--ptm-bg-surface-alt` | `#f7f6f3` | Latar baris list Latber/Peringkat & kolom input |
| `--ptm-bg-card` | `#ffffff` | Latar kartu, sidebar, topbar, modal/drawer |
| `--ptm-border` | `#e7e6e0` | Garis tepi kartu, sidebar, input, tombol sekunder |
| `--ptm-ink` | `#1d221e` | Teks judul utama, tombol `Masuk` header, tombol angka |
| `--ptm-forest-dark` | `#222923` | Hero card, footer, card `Status klub` sidebar, banner toko, card `Total kumulatif` |
| `--ptm-forest-muted` | `#404840` | Tombol sekunder `Masuk →` di hero gelap |
| `--ptm-text-muted` | `#62675d` | Subtitle, label navigasi nonaktif, keterangan sekunder |
| `--ptm-yellow-primary` | `#ffda42` | CTA utama, active sidebar menu, ikon logo, badge hero, tombol `X/10/9` |
| `--ptm-yellow-soft` | `#fff4c5` | Pill nomor `01/02`, tag `Beranda`, kotak tanggal, rambahan aktif, catatan `AMBIL DI KLUB` |
| `--ptm-yellow-rank1` | `#fff8d9` | Baris peringkat #1 (`Rania Putri`, teks rank `#825500`) |
| `--ptm-yellow-ink` | `#6b5111` / `#684e0d` | Teks di atas latar kuning lembut `#fff4c5` |
| `--ptm-orange-accent` | `#b54814` / `#c65119` | Eyebrow (`RINGKASAN KLUB`, `PENCATATAN`, `KATALOG`), label kategori produk, KPI rata-rata |
| `--ptm-orange-soft` | `#fce8db` | Latar badge ikon oranye & pill legenda grafik |
| `--ptm-success-bg` | `#e7f3e9` / `#e7f0e7` | Badge `Tercatat`, `Terjadwal`, `● SESI BERLANGSUNG`, `● PILIHAN KLUB`, status input |
| `--ptm-success-ink` | `#226247` | Teks status sukses & persentase naik (`↑ 12 anggota bulan ini`) |
| `--ptm-danger-bg` | `#fbe9e8` | Badge `Stok rendah`, `Kuota hampir penuh`, tombol ring `8` & `7` |
| `--ptm-danger-ink` | `#a83332` | Teks status peringatan & tombol `M` (miss) |
| `--ptm-danger-dot` | `#d03c3c` | Titik indikator notifikasi baru |
| `--ptm-blue-soft` | `#e1f1f8` | Tombol ring `6` & `5` pada input skor |

---

## 4. Typography

- **Font Family:** `Plus Jakarta Sans` (weights `500 Medium`, `600 SemiBold`, `700 Bold`, `800 ExtraBold`).
- **Skala Utama:**
  - Hero Headline: `61px`, line-height `76px`, tracking `-2.44px`, ExtraBold
  - Workspace Page Title: `38px`, line-height `48px`, tracking `-1.14px`, ExtraBold
  - KPI Stat Number: `33px`, line-height `41px`, tracking `-1.32px`, ExtraBold
  - Section Title: `27px`, line-height `34px`, ExtraBold
  - Panel Title: `19px`–`23px`, ExtraBold
  - Body / Button: `13px`–`14px`, Medium/Bold/ExtraBold
  - Eyebrow / Micro Badge: `10px`–`11px`, ExtraBold uppercase

---

## 5. Spacing & Layout System

- **Desktop Reference (`1440px`):**
  - Beranda Publik: Header `88px` tinggi, padding horizontal `80px`, konten max `1280px`, hero `480px` tinggi, grid 3 kolom (`416px`, gap `16px`), grid 2 kolom (`630px`, gap `20px`), footer `86px`.
  - Ruang Kerja Internal: Sidebar kiri tetap `240px` (`px-18px py-24px`), panel kanan `1200px` dengan topbar `76px` (`px-28px`) dan area konten (`px-28px py-24px`, gap `16px`).
- **Adaptasi Responsif (`768px` Tablet & `390px` Mobile):**
  - Menggunakan CSS grid/flex responsif dan drawer sidebar mobile agar bebas horizontal overflow sambil mempertahankan ukuran font, padding, dan rasio elemen desktop Figma.

---

## 6. Button, Card & Input Styles

- **Button Styles:** Tinggi utama `44px` (`rounded-[10px]`) untuk CTA header/hero/dasbor, `36px` (`rounded-[9px]`) untuk filter/aksi produk, `42px` (`rounded-[9px]`) untuk keypad scoring & `Undo`.
- **Card Styles:** Latar `#ffffff`, border `1px solid #e7e6e0`, radius `16px` (KPI, produk, program, tabel, scoring) hingga `18px` (panel jadwal/peringkat) dan `24px` (hero).
- **Input & Selector Styles:** Latar `#f6f5f2`, border `1px solid #e7e6e0`, radius `9px`, tinggi `38px`–`42px`.

---

## 7. Navigation Structure & Prototype Interactions

- **Beranda Publik (`7:2`):**
  - Link `Program` -> scroll ke section Program (`7:5`)
  - Link `Jadwal Latber` & `Peringkat` -> scroll ke section Jadwal & Peringkat (`7:6`)
  - Link `Toko Klub` & `Lihat katalog →` -> mengarah ke Toko Klub (dengan proteksi autentikasi saat Guest!)
  - Tombol `Masuk` / `Daftar Anggota ↗` -> alur autentikasi (`/login`, `/register`)
- **Workspace Sidebar (`7:9`, `7:11`, `7:13`):**
  - `Dasbor`, `Skor Langsung`, `Toko Klub`, `Beranda Publik` + item manajemen tambahan sesuai role dari Role Matrix.
- **Scoring Interaktif (`7:11`):**
  - Klik cincin target `Cincin 1`..`Cincin X` + titik pusat, atau tombol `X`, `10`..`1`, `M`, dan tombol `↶ Undo`.
- **Toko & Keranjang (`7:13`, `7:867`, `7:2516`):**
  - Tab filter kategori (`Semua produk`, `Busur`, `Anak Panah`, `Aksesori`), tombol `+ Tambah ke Keranjang`, drawer keranjang dengan kontrol `−`/`+`, dan alur checkout.

---

## 8. Assets Downloaded Locally (dari Figma MCP)

Seluruh aset statis telah diunduh ke direktori lokal (tanpa URL sementara Figma di kode):
- `public/images/figma/hero-archery.png`
- `public/images/figma/avatar-dimas.png`
- `public/images/figma/product-recurve-start-24.png`
- `public/images/figma/product-arrow-carbon-600.png`
- `public/images/figma/product-quiver-field-pro.png`
- `public/images/figma/product-barebow-core-25.png`
- `public/images/figma/product-arrow-practice-800.png`
- `public/images/figma/product-arm-guard-flex.png`
- `public/icons/figma/target-dark.svg`
- `public/icons/figma/target-yellow.svg`
- `public/icons/figma/spark.svg`
- `public/icons/figma/people.svg`
- `public/icons/figma/banner-target-rings.svg`

---

## 9. Missing Screens Built Consistently with the Figma Design System

Karena file Figma menyediakan 4 layar inti + prototipe scoring & keranjang, modul berikut dibangun konsisten menggunakan token, layout sidebar/topbar, tipografi `Plus Jakarta Sans`, dan gaya komponen yang sama:
- `/login`, `/register`, `/unauthorized`
- `/dashboard/coach` & `/dashboard/member`
- `/dashboard/users`, `/dashboard/members`, `/dashboard/members/[id]`, `/dashboard/coaches`, `/dashboard/coaches/[id]`
- `/dashboard/training`, `/dashboard/training/[id]`, `/dashboard/latber`, `/dashboard/competitions`, `/dashboard/competitions/[id]`
- `/dashboard/scoring/rules`, `/dashboard/scoring/history`, `/dashboard/scoring/statistics`, `/dashboard/leaderboard`
- `/dashboard/content/*`
- `/dashboard/shop/products/[id]`, `/dashboard/shop/checkout`, `/dashboard/shop/orders`, `/dashboard/shop/orders/[id]`, `/dashboard/shop/manage`
- `/dashboard/reports/*`
