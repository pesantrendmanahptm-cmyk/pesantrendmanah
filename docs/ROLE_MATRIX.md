# ROLE & PERMISSION MATRIX — PesanTrendManah

> **Sumber Kebenaran Tunggal (Single Source of Truth):** `src/lib/permissions/constants.js` & `src/lib/permissions/matrix.js`  
> **Penegakan Keamanan:** Server-side (`src/lib/permissions/guard.js`, Next.js `src/proxy.js`, Route Handlers/Server Actions) **DAN** Database-level (Supabase PostgreSQL Row Level Security).

---

## 1. Definisi Role

| Role Code | Nama Tampilan | Deskripsi Singkat | Dashboard Redirect Default |
|---|---|---|---|
| `super_admin` | Super Admin | Administrator utama klub dengan akses penuh lintas seluruh modul dan konfigurasi sistem. | `/dashboard/admin` |
| `coach` | Pelatih | Pengelola operasional latihan, Latber, kompetisi, evaluasi atlet binaan, serta konten klub berizin. | `/dashboard/coach` |
| `member` | Anggota | Atlet/anggota klub untuk scoring pribadi, melihat jadwal, performa, serta berbelanja di toko klub. | `/dashboard/member` |
| `guest` | Guest | Pengguna belum login. Akses dibatasi ketat hanya untuk informasi publik di Home dan autentikasi. | `/login` (jika mencoba akses rute privat) |

---

## 2. Matriks Akses Rute Aplikasi

| Rute | Guest | Member | Coach | Super Admin | Keterangan |
|---|---|---|---|---|---|
| `/` (Home Publik) | Izinkan | Izinkan | Izinkan | Izinkan | Hanya menampilkan konten berstatus `published`. |
| `/login`, `/register` | Izinkan | Redirect ke Dashboard | Redirect ke Dashboard | Redirect ke Dashboard | Titik masuk autentikasi saja. |
| `/unauthorized` | Redirect `/login` | Izinkan | Izinkan | Izinkan | Halaman penolakan akses terautentikasi. |
| `/dashboard` | Tolak -> `/login` | Redirect `/dashboard/member` | Redirect `/dashboard/coach` | Redirect `/dashboard/admin` | Resolver dashboard sesuai role. |
| `/dashboard/admin` | Tolak -> `/login` | Tolak (`/unauthorized`) | Tolak (`/unauthorized`) | Izinkan | Dashboard eksekutif Super Admin. |
| `/dashboard/coach` | Tolak -> `/login` | Tolak (`/unauthorized`) | Izinkan | Izinkan | Dashboard operasional Pelatih. |
| `/dashboard/member` | Tolak -> `/login` | Izinkan | Tolak (`/unauthorized`) | Izinkan | Dashboard pribadi Anggota/Atlet. |
| `/dashboard/users` | Tolak -> `/login` | Tolak | Tolak | Izinkan | Manajemen akun, role, status aktif/nonaktif. |
| `/dashboard/members`, `/dashboard/members/[id]` | Tolak -> `/login` | Hanya profil pribadi (atau tolak manajemen daftar) | Hanya atlet binaan (`coach_athletes`) | Izinkan penuh | Data pribadi anggota lain dilindungi. |
| `/dashboard/coaches`, `/dashboard/coaches/[id]` | Tolak -> `/login` | Tolak manajemen pelatih | Lihat profil sendiri / rekan terbatas | Izinkan penuh | Penugasan atlet ke pelatih oleh Super Admin. |
| `/dashboard/training`, `/dashboard/training/[id]` | Tolak -> `/login` | Lihat jadwal & status hadir pribadi | Buat, ubah, absensi sesi latihan | Izinkan penuh | Hapus sesi oleh Super Admin (atau aturan khusus). |
| `/dashboard/latber` | Tolak -> `/login` | Lihat info & hasil | Kelola Latber & hasil | Izinkan penuh | Kegiatan latihan bersama klub. |
| `/dashboard/competitions`, `/dashboard/competitions/[id]` | Tolak -> `/login` | Lihat & daftar/skor sesuai aturan | Kelola kategori, peserta, hasil | Izinkan penuh | Hapus kompetisi oleh Super Admin. |
| `/dashboard/scoring`, `/new`, `/[id]`, `/history`, `/statistics` | Tolak -> `/login` | Sesi & riwayat **milik sendiri** | Sesi & riwayat **atlet binaan** | Izinkan semua | Konfigurasi `scoring_rules` hanya oleh Super Admin. |
| `/dashboard/leaderboard` | Tolak -> `/login` | Lihat peringkat klub/kompetisi | Lihat & evaluasi peringkat | Izinkan penuh | Data agregat leaderboard sesuai izin. |
| `/dashboard/content/*` | Tolak -> `/login` | Tolak | Kelola konten berizin (berita, agenda, galeri) | Izinkan penuh | Profil utama klub & kontak penuh di Super Admin. |
| `/dashboard/shop`, `/products`, `/cart`, `/checkout`, `/orders` | **TOLAK -> `/login`** | Katalog, keranjang, checkout, **pesanan sendiri** | Katalog, keranjang, checkout, pesanan sendiri | Kelola produk, stok, kategori, **semua pesanan & verifikasi bayar** | Guest dilarang keras membuka toko, transaksi, atau pesanan. |
| `/dashboard/reports/*` | Tolak -> `/login` | Statistik scoring pribadi saja | Laporan performa atlet & latihan binaan | Semua laporan termasuk penjualan & keuangan | Laporan penjualan hanya Super Admin. |

---

## 3. Matriks Permission Granular

| Permission Key | Super Admin | Coach | Member | Guest |
|---|:---:|:---:|:---:|:---:|
| `public:home:read` | Ya | Ya | Ya | Ya |
| `content:public:read` | Ya | Ya | Ya | Ya |
| `dashboard:admin:view` | Ya | Tidak | Tidak | Tidak |
| `dashboard:coach:view` | Ya | Ya | Tidak | Tidak |
| `dashboard:member:view` | Ya | Tidak | Ya | Tidak |
| `users:manage` | Ya | Tidak | Tidak | Tidak |
| `roles:manage` | Ya | Tidak | Tidak | Tidak |
| `system:settings:manage` | Ya | Tidak | Tidak | Tidak |
| `activity_logs:read` | Ya | Tidak | Tidak | Tidak |
| `members:read_all` | Ya | Tidak | Tidak | Tidak |
| `members:read_assigned` | Ya | Ya | Tidak | Tidak |
| `members:read_own` | Ya | Ya | Ya | Tidak |
| `members:create` | Ya | Ya *(non-admin)* | Tidak | Tidak |
| `members:update_assigned` | Ya | Ya | Tidak | Tidak |
| `members:update_own` | Ya | Ya | Ya *(profil non-sensitif)* | Tidak |
| `members:delete` | Ya | Tidak | Tidak | Tidak |
| `coaches:manage` | Ya | Tidak | Tidak | Tidak |
| `coaches:read_own` | Ya | Ya | Tidak | Tidak |
| `training:read` | Ya | Ya | Ya | Tidak |
| `training:manage` | Ya | Ya | Tidak | Tidak |
| `training:delete` | Ya | Tidak | Tidak | Tidak |
| `latber:read` | Ya | Ya | Ya | Tidak |
| `latber:manage` | Ya | Ya | Tidak | Tidak |
| `competitions:read` | Ya | Ya | Ya | Tidak |
| `competitions:manage` | Ya | Ya | Tidak | Tidak |
| `competitions:delete` | Ya | Tidak | Tidak | Tidak |
| `scoring:rules:read` | Ya | Ya | Ya | Tidak |
| `scoring:rules:manage` | Ya | Tidak | Tidak | Tidak |
| `scoring:session:create_own` | Ya | Ya | Ya | Tidak |
| `scoring:session:create_for_athlete` | Ya | Ya *(binaan)* | Tidak | Tidak |
| `scoring:session:read_all` | Ya | Tidak | Tidak | Tidak |
| `scoring:session:read_assigned` | Ya | Ya *(binaan)* | Tidak | Tidak |
| `scoring:session:read_own` | Ya | Ya | Ya | Tidak |
| `scoring:session:update_own` | Ya | Ya *(binaan/dicatat)* | Ya *(milik sendiri & aktif)* | Tidak |
| `scoring:session:evaluate` | Ya | Ya *(binaan)* | Tidak | Tidak |
| `leaderboard:read` | Ya | Ya | Ya | Tidak |
| `content:manage_club_core` | Ya | Tidak | Tidak | Tidak |
| `content:manage_editorial` | Ya | Ya | Tidak | Tidak |
| `shop:catalog:read` | Ya | Ya | Ya | **Tidak** |
| `shop:cart:manage` | Ya | Ya | Ya | **Tidak** |
| `shop:checkout:create` | Ya | Ya | Ya | **Tidak** |
| `shop:orders:read_own` | Ya | Ya | Ya | **Tidak** |
| `shop:orders:read_all` | Ya | Tidak | Tidak | **Tidak** |
| `shop:orders:update_status` | Ya | Tidak | Tidak | **Tidak** |
| `shop:payments:verify` | Ya | Tidak | Tidak | **Tidak** |
| `shop:products:manage` | Ya | Tidak | Tidak | **Tidak** |
| `shop:categories:manage` | Ya | Tidak | Tidak | **Tidak** |
| `shop:inventory:manage` | Ya | Tidak | Tidak | **Tidak** |
| `reports:personal:read` | Ya | Ya | Ya | Tidak |
| `reports:coaching:read` | Ya | Ya *(binaan)* | Tidak | Tidak |
| `reports:club_all:read` | Ya | Tidak | Tidak | Tidak |
| `reports:sales:read` | Ya | Tidak | Tidak | Tidak |

---

## 4. Batasan Keamanan & Kepemilikan Data (Ownership Rules)

1. **Perlindungan Super Admin:** Pelatih (`coach`) dan Anggota (`member`) **tidak pernah boleh** melihat detail manajemen akun Super Admin, mengubah role Super Admin, menonaktifkan akun Super Admin, atau memodifikasi tabel `roles`/`permissions`/`role_permissions`/`scoring_rules`.
2. **Kepemilikan Atlet oleh Pelatih:** Akses Pelatih terhadap data atlet (`athlete_profiles`) dan riwayat scoring (`scoring_sessions`) dibatasi pada atlet yang terhubung di tabel `coach_athletes` (status `active`) atau melalui kolom `athlete_profiles.coach_id`.
3. **Kepemilikan Pribadi Anggota:** Anggota (`member`) hanya boleh membaca dan memodifikasi sesi scoring milik `athlete_profiles.profile_id = auth.uid()` serta keranjang (`carts.user_id = auth.uid()`) dan pesanan (`orders.user_id = auth.uid()`).
4. **Status Akun Non-Aktif:** Pengguna dengan `profiles.status !== 'active'` (`inactive` atau `suspended`) wajib diblokir di server saat memeriksa sesi agar akun non-aktif tidak dapat mengakses rute terproteksi.
5. **Validasi Ganda:** Setiap mutasi penting memeriksa izin di **Layer Aplikasi (Server Action / API Route Guard)** dan di **Layer Database (Supabase RLS)**.
