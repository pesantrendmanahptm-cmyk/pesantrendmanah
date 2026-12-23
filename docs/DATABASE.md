# DATABASE ARCHITECTURE — PesanTrendManah

Database menggunakan **Supabase PostgreSQL** dengan skema relasional ternormalisasi dan **Row Level Security (RLS)** aktif pada seluruh tabel.

---

## 1. File Migrasi & Seed

Anda dapat menjalankan setup dalam **satu langkah** (direkomendasikan untuk Supabase SQL Editor) atau per berkas secara modular:

- **Satu berkas siap-tempel (All-in-One):** `database/supabase_setup_all_in_one.sql` — Menggabungkan skema 30 tabel, fungsi helper & RPC atomik, trigger sinkronisasi role (`sync_profile_to_role_table()`), seluruh policy Row Level Security (RLS), 4 bucket Supabase Storage, seed data development, backfill akun eksisting, serta helper `bootstrap_set_user_role(...)` secara idempoten (`IF NOT EXISTS`, `CREATE OR REPLACE`, `DROP POLICY IF EXISTS`, `ON CONFLICT DO UPDATE`).
- **Modular:**
  1. `database/migrations/001_initial_schema.sql` — DDL seluruh 30 tabel, primary key UUID, foreign key, check constraint, index, serta trigger `updated_at`.
  2. `database/migrations/002_rls_and_functions.sql` — Fungsi helper keamanan (`current_user_role()`, `is_super_admin()`, `is_coach()`, `is_active_member_or_staff()`, `coach_owns_athlete()`, `owns_athlete_profile()`), RPC publik aman (`get_public_home_showcase()`), trigger `handle_new_user()`, `sync_profile_to_role_table()`, & `enforce_order_payment_before_paid()`, RPC toko (`upsert_cart_item()`, `create_order_from_cart()`, `verify_order_payment()`, `cancel_order_and_restore_stock()`), policy RLS seluruh tabel, serta bucket & policy Storage (`avatars`, `gallery`, `products`, `payment-proofs`).
  3. `database/migrations/003_role_dedicated_tables.sql` — Upgrade/backfill tabel terpisah per role (`super_admin_profiles`, `coach_profiles`, `athlete_profiles`) serta sinkronisasi trigger otomatis untuk database yang sudah berjalan sebelumnya.
  4. `database/migrations/004_scoring_revamp_perpatri_and_group.sql` — Dukungan Skoring Individu, Skoring Bersama multi-peserta (`scoring_session_participants`), dan target `Perpatri_10ring`.
  5. `database/migrations/005_fix_ecommerce_cart_rpc.sql` — Perbaikan bug PL/pgSQL `NULL` pada `upsert_cart_item()` saat menambah item pertama ke keranjang serta penguatan `GRANT` tabel/RPC e-commerce.
  6. `database/migrations/006_reset_and_pasuruan_disciplines.sql` — Migrasi identitas resmi PesanTrendManah Kota Pasuruan, penyetelan 5 kategori busur resmi (`Barebow Standart`, `Barebow Tradisi`, `Horsebow`, `Jemparingan`, `Busur Perpani`), dan reset data e-commerce, jadwal, serta konten dummy agar siap diisi sendiri.
  7. `database/seeds/001_dev_seed.sql` — Seed awal idempoten untuk role, permission, 5 aturan scoring resmi, dan identitas klub Kota Pasuruan.

---

## 2. Daftar Tabel Relasional (30 Tabel)

| Domain | Tabel | Fungsi Utama |
|---|---|---|
| **RBAC & Auth** | `roles`, `permissions`, `role_permissions`, `profiles`, `user_roles` | Identitas pengguna (ekstensi `auth.users` tanpa password) dan otorisasi role/permission. |
| **Akun per Role & Klub** | `super_admin_profiles`, `coach_profiles`, `athlete_profiles`, `coach_athletes` | Tabel khusus masing-masing role (`super_admin_profiles` untuk Super Admin, `coach_profiles` untuk Pelatih, `athlete_profiles` untuk Anggota) tersinkron otomatis dari akun terdaftar, serta relasi pembinaan `coach-athlete`. |
| **Latihan & Kompetisi** | `training_sessions`, `training_participants`, `latber_events`, `latber_participants`, `competitions`, `competition_participants` | Jadwal latihan, absensi peserta, Latber, kompetisi, kategori, dan peringkat akhir. |
| **Archery Scoring** | `scoring_rules`, `scoring_sessions`, `scoring_ends`, `arrow_scores` | Konfigurasi aturan panahan per disiplin/target, sesi scoring, ringkasan per end, dan detail setiap anak panah (label, nilai, metode input, koordinat `coord_x`/`coord_y`). |
| **Konten Klub** | `club_contents`, `club_gallery` | Profil klub, visi misi, berita, pengumuman, agenda, prestasi, kontak, dan galeri dengan status `draft`/`published`/`archived`. |
| **E-Commerce** | `product_categories`, `products`, `product_variants`, `carts`, `cart_items`, `orders`, `order_items`, `payments` | Katalog produk dalam `BIGINT` IDR, varian, stok aman transaksi, keranjang, pesanan (`pending_payment`/`unpaid`), item pesanan, bukti bayar, dan status verifikasi pembayaran manual. |
| **Audit** | `activity_logs` | Pencatatan audit trail aktivitas sistem (`status_label`, `status_tone`, metadata). |

### Bucket Supabase Storage

- `avatars`, `gallery`, `products` (public read, kelola oleh Super Admin; user login aktif dapat mengunggah ke folder `auth.uid()` di `avatars`).
- `payment-proofs` (private bucket, hanya dapat dibaca/diunggah oleh pemilik folder `auth.uid()` dan Super Admin).

---

## 3. Aturan Integritas & Keamanan Penting

- **Tidak ada penyimpanan password di `profiles`:** Autentikasi sepenuhnya dikelola oleh `auth.users` (Supabase Auth).
- **Registrasi publik selalu menjadi `member`:** Trigger `handle_new_user()` memaksa `primary_role = 'member'` saat pendaftaran publik sehingga klien tidak bisa memalsukan role saat mendaftar; `initial_role` di `app_metadata` hanya dapat ditulis melalui `service_role` server atau SQL Editor.
- **Pemisahan otomatis tabel per role:** Trigger `trg_profiles_sync_role_tables` (`sync_profile_to_role_table()`) memastikan akun `super_admin` otomatis masuk ke `public.super_admin_profiles`, `coach` ke `public.coach_profiles`, dan `member` ke `public.athlete_profiles`.
- **Anti-overselling pada checkout:** `public.create_order_from_cart()` melakukan `SELECT ... FOR UPDATE` pada baris produk/varian di dalam satu transaksi database sebelum mengurangi stok dan membuat pesanan.
- **Pembayaran tidak pernah otomatis `paid`:** Trigger `enforce_order_payment_before_paid()` dan `create_order_from_cart()` menjaga pesanan baru pada `order_status = 'pending_payment'` dan `payment_status = 'unpaid'` hingga diverifikasi Super Admin melalui `verify_order_payment()`.
- **Guest isolation di RLS & RPC:** Guest hanya dapat memanggil `public.get_public_home_showcase()` untuk beranda publik tanpa mengekspos PII atlet atau stok internal.
- **Mata uang IDR:** Semua harga dan nominal menggunakan `BIGINT` (Rupiah bulat tanpa pecahan float).

---

## 4. Cara Menjalankan Migrasi & Seed di Supabase

### Opsi A — Langsung Paste 1 File di Supabase SQL Editor (Direkomendasikan)

1. Buka **Supabase Dashboard -> SQL Editor -> New Query**.
2. Salin seluruh isi [database/supabase_setup_all_in_one.sql](../database/supabase_setup_all_in_one.sql), tempel ke editor, lalu klik **Run**.
3. Daftarkan akun pertama melalui halaman `/register` atau **Supabase Dashboard -> Authentication -> Users**.
4. Tetapkan Super Admin (dan Pelatih bila perlu) via SQL Editor menggunakan helper `bootstrap_set_user_role` (fungsi ini di-`REVOKE` dari `PUBLIC`, `anon`, dan `authenticated` sehingga hanya bisa dipanggil dari SQL Editor/postgres):

```sql
SELECT public.bootstrap_set_user_role('admin@pesantrendmanah.id', 'super_admin');
-- Opsional untuk menetapkan pelatih:
SELECT public.bootstrap_set_user_role('pelatih@pesantrendmanah.id', 'coach');
```

### Opsi B — Menjalankan Berkas Modular

1. Jalankan [database/migrations/001_initial_schema.sql](../database/migrations/001_initial_schema.sql).
2. Jalankan [database/migrations/002_rls_and_functions.sql](../database/migrations/002_rls_and_functions.sql).
3. Jalankan [database/migrations/003_role_dedicated_tables.sql](../database/migrations/003_role_dedicated_tables.sql).
4. Jalankan [database/migrations/004_scoring_revamp_perpatri_and_group.sql](../database/migrations/004_scoring_revamp_perpatri_and_group.sql).
5. Jalankan [database/migrations/005_fix_ecommerce_cart_rpc.sql](../database/migrations/005_fix_ecommerce_cart_rpc.sql).
6. Jalankan [database/migrations/006_reset_and_pasuruan_disciplines.sql](../database/migrations/006_reset_and_pasuruan_disciplines.sql).
7. Untuk environment development/data awal, jalankan [database/seeds/001_dev_seed.sql](../database/seeds/001_dev_seed.sql).
8. Tetapkan role Super Admin pertama di tabel `profiles` (atau jalankan blok `bootstrap_set_user_role` dari file all-in-one).
