# PesanTrendManah — Platform Manajemen Klub Panahan Modern

**PesanTrendManah** adalah platform manajemen klub panahan full-stack berbasis **Next.js 16 App Router (JavaScript & JSX murni)**, **React 19**, **Tailwind CSS v4**, **Zod**, **React Hook Form**, **Recharts**, dan skema **Supabase PostgreSQL**.

---

## Status Implementasi

- **Desain Figma (`PaLUUdcytYWWXzKKQsHdm6`):** Diaudit via Figma MCP dan didokumentasikan di [docs/FIGMA_AUDIT.md](docs/FIGMA_AUDIT.md). Seluruh aset gambar dan ikon dari Figma disimpan lokal di `public/images/figma/` dan `public/icons/figma/`.
- **Phase 1–6 Selesai:**
  - Beranda Publik (`/`), Login (`/login`), Register (`/register`), Halaman Penolakan Akses (`/unauthorized`)
  - Dasbor per Role: Super Admin (`/dashboard/admin`), Pelatih (`/dashboard/coach`), Anggota (`/dashboard/member`)
  - Manajemen Klub: Pengguna (`/dashboard/users`), Anggota & Detail Atlet (`/dashboard/members`), Pelatih (`/dashboard/coaches`), Jadwal Latihan (`/dashboard/training`), Latber (`/dashboard/latber`), Kompetisi (`/dashboard/competitions`), Konten Klub (`/dashboard/content`)
  - Sistem Skor Panahan (`/dashboard/scoring`, target interaktif klik-cincin + keypad `X/10..1/M`, Undo, Edit panah, Konfigurasi Aturan `/dashboard/scoring/rules`, Riwayat & Leaderboard `/dashboard/scoring/history`)
  - Toko Klub & E-Commerce (`/dashboard/shop`, detail produk `/dashboard/shop/products/[id]`, drawer keranjang, checkout `/dashboard/shop/checkout`, riwayat & verifikasi bayar manual `/dashboard/shop/orders`, kelola produk & stok `/dashboard/shop/manage`)
  - Laporan & Analitik (`/dashboard/reports`)
- **Mode Penyimpanan Ganda (Supabase + Dummy Fallback):** Seluruh repository (`auth-service.js`, `public-repository.js`, `users-repository.js`, `activities-repository.js`, `scoring-repository.js`, `shop-repository.js`, `dashboard-repository.js`) mendukung koneksi langsung ke **Supabase Auth + PostgreSQL + RLS** ketika kredensial `.env.local` diisi, serta tetap menyediakan **server-side dummy store** stateful (`src/lib/store/dummy-store.js`) secara otomatis ketika Supabase belum dikonfigurasi pada environment lokal.

---

## Akun Demo Lokal (Mode Dummy)

Saat `NEXT_PUBLIC_SUPABASE_URL` belum dikonfigurasi pada environment development, halaman `/login` menyediakan tombol login cepat maupun login email/password (password: `PesanTrend2026!`):

- **Super Admin:** `dimas@pesantrendmanah.id`
- **Pelatih:** `rizky@pesantrendmanah.id`
- **Anggota:** `rania@pesantrendmanah.id`, `fajar@pesantrendmanah.id`, `alya@pesantrendmanah.id`

---

## Cara Memulai (Development)

```bash
npm install
# Pastikan file .env.local sudah tersedia dan dikonfigurasi
npm run dev
```

Buka `http://localhost:3000`. Endpoint pemeriksaan kesehatan tersedia di `GET /api/health`.

### Menghubungkan ke Supabase PostgreSQL (SQL Editor Siap Tempel)

1. Buka proyek Supabase Anda -> **SQL Editor -> New Query**.
2. Tempel dan jalankan seluruh isi [database/supabase_setup_all_in_one.sql](database/supabase_setup_all_in_one.sql) (sudah mencakup 30 tabel termasuk tabel akun per role `super_admin_profiles`, `coach_profiles`, `athlete_profiles`, trigger sinkronisasi otomatis, fungsi/RPC atomik, RLS, 4 bucket Storage, dan data seed awal). Atau jalankan secara berurutan `database/migrations/001_initial_schema.sql`, `database/migrations/002_rls_and_functions.sql`, `database/migrations/003_role_dedicated_tables.sql`, dan `database/seeds/001_dev_seed.sql`.
3. Isi `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, dan `SUPABASE_SERVICE_ROLE_KEY` pada `.env.local`, lalu ubah `PTM_ENABLE_DEV_DEMO_MODE=false` (restart server dev setelah mengubah `.env.local`).
4. Buat akun awal melalui `/register` atau **Authentication -> Users**, lalu tetapkan Super Admin pertama dari **Supabase SQL Editor**:
   ```sql
   SELECT public.bootstrap_set_user_role('admin@pesantrendmanah.id', 'super_admin');
   ```
   Detail lengkap tersedia di [docs/DATABASE.md](docs/DATABASE.md).

---

## Perintah Testing & Build

```bash
npm run test     # Unit & workflow test Vitest
npm run lint     # ESLint
npm run build    # Build produksi Next.js
```

---

## Dokumentasi Terkait

- [docs/FIGMA_AUDIT.md](docs/FIGMA_AUDIT.md) — Audit desain Figma, palet warna, tipografi, layout, dan daftar aset
- [docs/ROLE_MATRIX.md](docs/ROLE_MATRIX.md) — Matriks hak akses Super Admin, Pelatih, Anggota, dan Guest
- [docs/DATABASE.md](docs/DATABASE.md) — Arsitektur 30 tabel PostgreSQL, tabel akun per role, RLS, trigger, dan migrasi
- [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md) — Arsitektur folder & aturan JavaScript/JSX murni
- [docs/TESTING.md](docs/TESTING.md) — Cakupan test Vitest & verifikasi kualitas
