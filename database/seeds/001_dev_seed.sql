-- =============================================================================
-- PesanTrendManah — Initial Seed Data (001_dev_seed.sql)
-- Cocok dengan Figma (PaLUUdcytYWWXzKKQsHdm6) & struktur kode aplikasi.
-- Aman dijalankan berulang kali (idempotent).
-- =============================================================================

-- 1. ROLES
INSERT INTO public.roles (code, name, description)
VALUES
  ('super_admin', 'Super Admin', 'Administrator utama dengan akses penuh ke seluruh sistem klub dan toko.'),
  ('coach', 'Pelatih', 'Pelatih klub yang mengelola jadwal latihan, Latber, kompetisi, serta evaluasi atlet binaan.'),
  ('member', 'Anggota', 'Anggota atau atlet klub untuk scoring pribadi, melihat jadwal, dan berbelanja di toko klub.'),
  ('guest', 'Guest', 'Pengguna publik belum login; hanya dapat mengakses beranda publik dan halaman autentikasi.')
ON CONFLICT (code) DO UPDATE
SET name = EXCLUDED.name,
    description = EXCLUDED.description;

-- 2. PERMISSIONS CATALOG
INSERT INTO public.permissions (code, module, description)
VALUES
  ('public:home:read', 'public', 'Melihat halaman beranda publik'),
  ('content:public:read', 'content', 'Melihat konten publik berstatus published'),
  ('dashboard:admin:view', 'dashboard', 'Mengakses dashboard Super Admin'),
  ('dashboard:coach:view', 'dashboard', 'Mengakses dashboard Pelatih'),
  ('dashboard:member:view', 'dashboard', 'Mengakses dashboard Anggota'),
  ('users:manage', 'users', 'Mengelola seluruh akun pengguna, role, dan status'),
  ('roles:manage', 'rbac', 'Mengelola master role dan permission'),
  ('system:settings:manage', 'system', 'Mengelola konfigurasi sistem klub'),
  ('activity_logs:read', 'audit', 'Melihat log aktivitas sistem'),
  ('members:read_all', 'members', 'Melihat seluruh profil anggota dan atlet'),
  ('members:read_assigned', 'members', 'Melihat profil atlet binaan'),
  ('members:read_own', 'members', 'Melihat profil pribadi'),
  ('members:create', 'members', 'Menambahkan data anggota/atlet'),
  ('members:update_assigned', 'members', 'Mengubah profil atlet binaan'),
  ('members:update_own', 'members', 'Mengubah profil pribadi'),
  ('members:delete', 'members', 'Menghapus data anggota'),
  ('coaches:manage', 'coaches', 'Mengelola seluruh data pelatih dan penugasan atlet'),
  ('coaches:read_own', 'coaches', 'Melihat profil pelatih pribadi'),
  ('training:read', 'training', 'Melihat jadwal dan detail latihan'),
  ('training:manage', 'training', 'Membuat dan mengubah sesi latihan serta absensi'),
  ('training:delete', 'training', 'Menghapus sesi latihan'),
  ('latber:read', 'latber', 'Melihat jadwal dan hasil Latber'),
  ('latber:manage', 'latber', 'Mengelola kegiatan Latber'),
  ('competitions:read', 'competitions', 'Melihat kompetisi dan klasemen'),
  ('competitions:manage', 'competitions', 'Mengelola kompetisi, kategori, peserta, dan hasil'),
  ('competitions:delete', 'competitions', 'Menghapus kompetisi'),
  ('scoring:rules:read', 'scoring', 'Melihat konfigurasi aturan scoring'),
  ('scoring:rules:manage', 'scoring', 'Membuat dan mengubah aturan scoring panahan'),
  ('scoring:session:create_own', 'scoring', 'Memulai sesi scoring pribadi'),
  ('scoring:session:create_for_athlete', 'scoring', 'Memulai dan mencatat sesi scoring atlet'),
  ('scoring:session:read_all', 'scoring', 'Melihat seluruh riwayat scoring klub'),
  ('scoring:session:read_assigned', 'scoring', 'Melihat riwayat scoring atlet binaan'),
  ('scoring:session:read_own', 'scoring', 'Melihat riwayat scoring pribadi'),
  ('scoring:session:update_own', 'scoring', 'Memperbarui sesi scoring aktif milik sendiri/binaan'),
  ('scoring:session:evaluate', 'scoring', 'Memberikan evaluasi dan verifikasi skor atlet'),
  ('leaderboard:read', 'scoring', 'Melihat leaderboard kompetisi dan latihan'),
  ('content:manage_club_core', 'content', 'Mengelola profil klub, visi misi, dan kontak'),
  ('content:manage_editorial', 'content', 'Mengelola berita, agenda, prestasi, dan galeri'),
  ('shop:catalog:read', 'shop', 'Melihat katalog toko perlengkapan panahan'),
  ('shop:cart:manage', 'shop', 'Mengelola keranjang belanja pribadi'),
  ('shop:checkout:create', 'shop', 'Melakukan checkout pesanan'),
  ('shop:orders:read_own', 'shop', 'Melihat riwayat dan status pesanan pribadi'),
  ('shop:orders:read_all', 'shop', 'Melihat seluruh pesanan anggota'),
  ('shop:orders:update_status', 'shop', 'Memperbarui status pesanan'),
  ('shop:payments:verify', 'shop', 'Memverifikasi pembayaran manual pesanan'),
  ('shop:products:manage', 'shop', 'Mengelola produk toko'),
  ('shop:categories:manage', 'shop', 'Mengelola kategori produk'),
  ('shop:inventory:manage', 'shop', 'Mengelola stok produk dan varian'),
  ('reports:personal:read', 'reports', 'Melihat laporan performa pribadi'),
  ('reports:coaching:read', 'reports', 'Melihat laporan latihan dan atlet binaan'),
  ('reports:club_all:read', 'reports', 'Melihat seluruh laporan klub'),
  ('reports:sales:read', 'reports', 'Melihat laporan penjualan dan transaksi toko')
ON CONFLICT (code) DO UPDATE
SET module = EXCLUDED.module,
    description = EXCLUDED.description;

-- 3. ROLE PERMISSIONS MAPPING
INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM public.roles r
JOIN public.permissions p ON (
  (r.code = 'super_admin')
  OR (r.code = 'guest' AND p.code IN ('public:home:read', 'content:public:read'))
  OR (r.code = 'member' AND p.code IN (
    'public:home:read', 'content:public:read', 'dashboard:member:view',
    'members:read_own', 'members:update_own', 'training:read', 'latber:read',
    'competitions:read', 'scoring:rules:read', 'scoring:session:create_own',
    'scoring:session:read_own', 'scoring:session:update_own', 'leaderboard:read',
    'shop:catalog:read', 'shop:cart:manage', 'shop:checkout:create',
    'shop:orders:read_own', 'reports:personal:read'
  ))
  OR (r.code = 'coach' AND p.code IN (
    'public:home:read', 'content:public:read', 'dashboard:coach:view',
    'members:read_assigned', 'members:read_own', 'members:create',
    'members:update_assigned', 'members:update_own', 'coaches:read_own',
    'training:read', 'training:manage', 'latber:read', 'latber:manage',
    'competitions:read', 'competitions:manage', 'scoring:rules:read',
    'scoring:session:create_own', 'scoring:session:create_for_athlete',
    'scoring:session:read_assigned', 'scoring:session:read_own',
    'scoring:session:update_own', 'scoring:session:evaluate', 'leaderboard:read',
    'content:manage_editorial', 'shop:catalog:read', 'shop:cart:manage',
    'shop:checkout:create', 'shop:orders:read_own', 'reports:personal:read',
    'reports:coaching:read'
  ))
)
ON CONFLICT DO NOTHING;

-- 4. DEFAULT ARCHERY SCORING RULES (5 KATEGORI BUSUR RESMI · TARGET PERPATRI)
INSERT INTO public.scoring_rules (
  code, name, discipline, target_face, distance_meters,
  arrows_per_end, total_ends, score_format, x_value,
  allow_target_tap, ring_values, competition_rule_notes, is_active
)
VALUES
  (
    'PTM-BB-STD-30M',
    'Barebow Standart · 30m (10 Ring PERPATRI)',
    'Barebow Standart',
    'Perpatri_10ring',
    30,
    6,
    5,
    'x_10_to_1_m',
    10,
    TRUE,
    '["X","10","9","8","7","6","5","4","3","2","1","M"]'::JSONB,
    'Kategori Barebow Standart dengan target 10 Ring PERPATRI.',
    TRUE
  ),
  (
    'PTM-BB-TRD-30M',
    'Barebow Tradisi · 30m (10 Ring PERPATRI)',
    'Barebow Tradisi',
    'Perpatri_10ring',
    30,
    6,
    5,
    'x_10_to_1_m',
    10,
    TRUE,
    '["X","10","9","8","7","6","5","4","3","2","1","M"]'::JSONB,
    'Kategori Barebow Tradisi dengan target 10 Ring PERPATRI.',
    TRUE
  ),
  (
    'PTM-HORSE-30M',
    'Horsebow · 30m (10 Ring PERPATRI)',
    'Horsebow',
    'Perpatri_10ring',
    30,
    6,
    5,
    'x_10_to_1_m',
    10,
    TRUE,
    '["X","10","9","8","7","6","5","4","3","2","1","M"]'::JSONB,
    'Kategori Horsebow dengan target 10 Ring PERPATRI.',
    TRUE
  ),
  (
    'PTM-JEMP-30M',
    'Jemparingan · 30m (10 Ring PERPATRI)',
    'Jemparingan',
    'Perpatri_10ring',
    30,
    6,
    5,
    'x_10_to_1_m',
    10,
    TRUE,
    '["X","10","9","8","7","6","5","4","3","2","1","M"]'::JSONB,
    'Kategori Jemparingan dengan target 10 Ring PERPATRI.',
    TRUE
  ),
  (
    'PTM-PERPANI-30M',
    'Busur Perpani · 30m (10 Ring PERPATRI)',
    'Busur Perpani',
    'Perpatri_10ring',
    30,
    6,
    5,
    'x_10_to_1_m',
    10,
    TRUE,
    '["X","10","9","8","7","6","5","4","3","2","1","M"]'::JSONB,
    'Kategori Busur Perpani dengan target 10 Ring PERPATRI.',
    TRUE
  )
ON CONFLICT (code) DO UPDATE
SET name = EXCLUDED.name,
    discipline = EXCLUDED.discipline,
    target_face = EXCLUDED.target_face,
    distance_meters = EXCLUDED.distance_meters,
    arrows_per_end = EXCLUDED.arrows_per_end,
    total_ends = EXCLUDED.total_ends,
    score_format = EXCLUDED.score_format,
    ring_values = EXCLUDED.ring_values,
    is_active = EXCLUDED.is_active;

-- 5. IDENTITAS KLUB RESMI PESANTRENDMANAH KOTA PASURUAN
INSERT INTO public.club_contents (
  content_type, title, slug, summary, body, metadata, status, published_at
)
VALUES
  (
    'club_profile',
    'Tentang PesanTrendManah',
    'tentang-pesantrendmanah',
    'Klub panahan PesanTrendManah di Kota Pasuruan, Jawa Timur — membina kategori Barebow Standart, Barebow Tradisi, Horsebow, Jemparingan, dan Busur Perpani.',
    'PesanTrendManah beralamat di Jl. Veteran No. 9a, Kelurahan Bugul Lor, Kecamatan Panggungrejo, Kota Pasuruan, Jawa Timur 67129.',
    '{"city": "Kota Pasuruan, Jawa Timur", "address": "Jl. Veteran No. 9a, Kelurahan Bugul Lor, Kecamatan Panggungrejo, Kota Pasuruan, Jawa Timur 67129", "disciplines": ["Barebow Standart", "Barebow Tradisi", "Horsebow", "Jemparingan", "Busur Perpani"]}'::JSONB,
    'published',
    NOW()
  ),
  (
    'contact',
    'Sekretariat & Lapangan PesanTrendManah',
    'kontak-lapangan-pesantrendmanah',
    'Jl. Veteran No. 9a, Kel. Bugul Lor, Kec. Panggungrejo, Kota Pasuruan, Jawa Timur 67129',
    'Jl. Veteran No. 9a, Kelurahan Bugul Lor, Kecamatan Panggungrejo, Kota Pasuruan, Jawa Timur 67129.',
    '{"address": "Jl. Veteran No. 9a, Kelurahan Bugul Lor, Kecamatan Panggungrejo, Kota Pasuruan, Jawa Timur 67129", "city": "Kota Pasuruan", "province": "Jawa Timur", "postal_code": "67129"}'::JSONB,
    'published',
    NOW()
  )
ON CONFLICT (slug) DO NOTHING;
