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

-- 4. DEFAULT ARCHERY SCORING RULES (SESUAI ENGINE & FIGMA)
INSERT INTO public.scoring_rules (
  code, name, discipline, target_face, distance_meters,
  arrows_per_end, total_ends, score_format, x_value,
  allow_target_tap, ring_values, competition_rule_notes, is_active
)
VALUES
  (
    'PTM-REC-30M',
    'Olympic Recurve · 30m (5 Rambahan x 3 Panah)',
    'Recurve',
    'WA_80cm_10ring',
    30,
    3,
    5,
    'x_10_to_1_m',
    10,
    TRUE,
    '["X","10","9","8","7","6","5","4","3","2","1","M"]'::JSONB,
    'Format sesi latihan cepat & simulasi Figma (5 rambahan x 3 panah, maksimum 150 poin).',
    TRUE
  ),
  (
    'WA-REC-70M',
    'Recurve Outdoor 70m (WA 122cm)',
    'Recurve',
    'WA_122cm_10ring',
    70,
    6,
    6,
    'x_10_to_1_m',
    10,
    TRUE,
    '["X","10","9","8","7","6","5","4","3","2","1","M"]'::JSONB,
    'Standar kualifikasi World Archery Outdoor 70m (6 rambahan x 6 panah).',
    TRUE
  ),
  (
    'WA-COMP-50M',
    'Compound Outdoor 50m (WA 80cm 6-Ring)',
    'Compound',
    'WA_80cm_6ring',
    50,
    6,
    6,
    '10_to_5_m',
    10,
    TRUE,
    '["X","10","9","8","7","6","5","M"]'::JSONB,
    'Target face 80cm 6-ring (nilai 10 hingga 5). Panah di luar ring 5 dihitung M (0).',
    TRUE
  ),
  (
    'PTM-STD-30M',
    'Standard Bow 30m (WA 80cm 10-Ring)',
    'Standard Bow',
    'WA_80cm_10ring',
    30,
    6,
    5,
    'x_10_to_1_m',
    10,
    TRUE,
    '["X","10","9","8","7","6","5","4","3","2","1","M"]'::JSONB,
    'Kategori Standard Bow pembinaan klub jarak 30m.',
    TRUE
  ),
  (
    'PTM-PERPATRI-10',
    'PERPATRI 10-Ring Tradisional (6 Panah x 5 Rambahan)',
    'Barebow',
    'Perpatri_10ring',
    30,
    6,
    5,
    'x_10_to_1_m',
    10,
    TRUE,
    '["X","10","9","8","7","6","5","4","3","2","1","M"]'::JSONB,
    'Target face resmi 10 Ring PERPATRI (Biru 1-2, Putih 3-4, Merah 5-6, Hitam 7-8, Kuning 9-10-X).',
    TRUE
  ),
  (
    'IDN-HORSE-30M',
    'Barebow & Horsebow 30m',
    'Horsebow',
    'Indonesian_Traditional',
    30,
    6,
    5,
    'x_10_to_1_m',
    10,
    TRUE,
    '["X","10","9","8","7","6","5","4","3","2","1","M"]'::JSONB,
    'Aturan latihan & Latber panahan tradisional / horsebow jarak 30 meter.',
    TRUE
  )
ON CONFLICT (code) DO UPDATE
SET name = EXCLUDED.name,
    target_face = EXCLUDED.target_face,
    distance_meters = EXCLUDED.distance_meters,
    arrows_per_end = EXCLUDED.arrows_per_end,
    total_ends = EXCLUDED.total_ends,
    score_format = EXCLUDED.score_format,
    ring_values = EXCLUDED.ring_values,
    is_active = EXCLUDED.is_active;

-- 5. PUBLIC CLUB CONTENT & GALLERY (PUBLISHED)
INSERT INTO public.club_contents (
  content_type, title, slug, summary, body, metadata, status, published_at
)
VALUES
  (
    'club_profile',
    'Tentang PesanTrendManah',
    'tentang-pesantrendmanah',
    'Klub panahan modern di Bandung yang membina atlet lintas kategori dari panah pertama hingga podium.',
    'PesanTrendManah menggabungkan pembinaan teknik panahan terstruktur, tradisi sportif, dan pencatatan skor digital untuk seluruh anggota.',
    '{"founded_year": 2021, "city": "Bandung", "disciplines": ["Recurve", "Compound", "Barebow", "Horsebow", "Standard Bow"]}'::JSONB,
    'published',
    NOW()
  ),
  (
    'vision_mission',
    'Visi & Misi Pembinaan Klub',
    'visi-misi-pesantrendmanah',
    'Membangun komunitas panahan berprestasi, berkarakter, dan berbasis data latihan.',
    'Visi: Menjadi pusat pembinaan panahan unggulan di Jawa Barat. Misi: Menyelenggarakan kelas Dasar Panahan, Kelas Pengembangan, dan Latihan Bersama mingguan.',
    '{}'::JSONB,
    'published',
    NOW()
  ),
  (
    'achievement',
    'Juara Umum Kejuaraan Panahan Bandung 2026',
    'juara-umum-bandung-2026',
    'Kontingen PesanTrendManah membawa pulang 4 emas dan 3 perak pada kategori Recurve dan Compound.',
    'Pencapaian hasil evaluasi rambahan rutin dan kedisiplinan latihan bersama tim pelatih.',
    '{"medals": {"gold": 4, "silver": 3, "bronze": 2}, "year": 2026}'::JSONB,
    'published',
    NOW()
  ),
  (
    'news',
    'Persiapan Piala PesanTrendManah Akhir Tahun',
    'persiapan-piala-akhir-tahun',
    'Simulasi skoring klub dibuka untuk seluruh anggota aktif pada 27 Desember 2026.',
    'Atlet diimbau memastikan perlengkapan dan memverifikasi kategori busur sebelum hari pertandingan.',
    '{}'::JSONB,
    'published',
    NOW()
  ),
  (
    'contact',
    'Kontak & Lokasi Lapangan',
    'kontak-lapangan-pesantrendmanah',
    'Lapangan Utama & Indoor PesanTrendManah — Bandung, Indonesia.',
    'Alamat: Jl. Panahan Raya No. 18, Bandung. Jadwal Operasional: Selasa-Minggu 07.00-17.30 WIB. WhatsApp: +62 812-1000-1001.',
    '{"address": "Jl. Panahan Raya No. 18, Bandung", "phone": "+62 812-1000-1001", "email": "info@pesantrendmanah.id", "hours": "Selasa - Minggu, 07:00 - 17:30 WIB"}'::JSONB,
    'published',
    NOW()
  )
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.club_gallery (title, caption, image_url, category, taken_at, status, sort_order)
SELECT 'Sesi Latihan Lapangan Utama', 'Pembinaan teknik Olympic Recurve di Lapangan Utama Bandung.', '/images/figma/hero-archery.png', 'Latihan', '2026-12-14', 'published', 1
WHERE NOT EXISTS (
  SELECT 1 FROM public.club_gallery WHERE title = 'Sesi Latihan Lapangan Utama'
);

-- 6. TRAINING SCHEDULES & COMPETITIONS (MATCHING FIGMA & DASHBOARD)
INSERT INTO public.training_sessions (
  title, description, session_type, discipline, session_date, start_time, end_time, location, max_participants, status, notes
)
SELECT v.title, v.description, v.session_type, v.discipline, v.session_date::DATE, v.start_time::TIME, v.end_time::TIME, v.location, v.max_participants, v.status, v.notes
FROM (
  VALUES
    ('Latber Akhir Pekan', 'Latihan bersama seluruh divisi dengan simulasi rambahan resmi.', 'latber', 'Recurve', '2026-12-19', '08:00', '11:00', 'Lapangan Utama', 30, 'scheduled', 'Wajib membawa pelindung lengan dan 6 anak panah.'),
    ('Sesi Teknik & Akurasi', 'Penguatan anchor point, follow-through, dan evaluasi form.', 'regular', 'Recurve', '2026-12-23', '16:00', '18:00', 'Lapangan Indoor', 16, 'scheduled', 'Fokus jarak 18m dan 30m.'),
    ('Simulasi Skoring Klub', 'Simulasi scoring 5 rambahan untuk evaluasi peringkat akhir bulan.', 'assessment', 'Compound', '2026-12-27', '08:00', '11:30', 'Lapangan Utama', 20, 'scheduled', 'Kuota hampir penuh, konfirmasi kehadiran H-1.')
) AS v(title, description, session_type, discipline, session_date, start_time, end_time, location, max_participants, status, notes)
WHERE NOT EXISTS (
  SELECT 1 FROM public.training_sessions ts WHERE ts.title = v.title AND ts.session_date = v.session_date::DATE
);

INSERT INTO public.latber_events (
  title, description, event_date, start_time, end_time, location, discipline, distance_meters, status, notes
)
SELECT 'Latber Akhir Pekan Desember', 'Latihan bersama lintas divisi untuk mengukur konsistensi skor akhir tahun.', '2026-12-19', '08:00', '11:30', 'Lapangan Utama', 'All', 30, 'upcoming', 'Terbuka untuk seluruh anggota aktif PesanTrendManah.'
WHERE NOT EXISTS (
  SELECT 1 FROM public.latber_events WHERE title = 'Latber Akhir Pekan Desember'
);

INSERT INTO public.competitions (
  title, slug, description, level, discipline, start_date, end_date, registration_deadline, location, rules_summary, status
)
VALUES (
  'Piala PesanTrendManah Akhir Tahun 2026',
  'piala-pesantrendmanah-2026',
  'Kejuaraan internal dan undangan antar klub Bandung Raya.',
  'internal',
  'Recurve',
  '2026-12-28',
  '2026-12-29',
  '2026-12-24',
  'Lapangan Utama PesanTrendManah',
  'Kualifikasi 30m (5 rambahan x 3 panah) / 70m sesuai divisi.',
  'upcoming'
)
ON CONFLICT (slug) DO NOTHING;

-- 7. PRODUCT CATEGORIES & 6 FIGMA CATALOG PRODUCTS (IDR)
INSERT INTO public.product_categories (name, slug, description, sort_order, is_active)
VALUES
  ('Busur', 'busur', 'Busur Recurve, Barebow, dan perlengkapan utama.', 1, TRUE),
  ('Anak Panah', 'anak-panah', 'Anak panah karbon dan latihan terkalibrasi.', 2, TRUE),
  ('Aksesori', 'aksesori', 'Quiver, arm guard, dan perlengkapan penunjang latihan.', 3, TRUE)
ON CONFLICT (slug) DO UPDATE
SET name = EXCLUDED.name,
    description = EXCLUDED.description;

INSERT INTO public.products (
  category_id, category_label, name, slug, sku, subtitle, description, price_idr, stock_quantity, image_url, is_featured, is_active
)
SELECT c.id, p.category_label, p.name, p.slug, p.sku, p.subtitle, p.description, p.price_idr, p.stock_quantity, p.image_url, p.is_featured, TRUE
FROM (
  VALUES
    ('busur', 'BUSUR', 'Recurve Start 24', 'recurve-start-24', 'PTM-BOW-024', 'Kidal / Kanan · 20–24 lbs', 'Busur recurve seimbang untuk atlet pemula hingga menengah dengan riser ringan dan tarikan halus.', 1450000, 10, '/images/figma/product-recurve-start-24.png', TRUE),
    ('anak-panah', 'ANAK PANAH', 'Arrow Carbon 600', 'arrow-carbon-600', 'PTM-ARW-600', 'Spine 600 · Set 6', 'Set 6 anak panah karbon spine 600 dengan kelurusan presisi untuk latihan jarak 30m–50m.', 780000, 16, '/images/figma/product-arrow-carbon-600.png', TRUE),
    ('aksesori', 'AKSESORI', 'Quiver Field Pro', 'quiver-field-pro', 'PTM-QVR-001', 'Hitam / Olive', 'Quiver pinggang lapangan berbahan kanvas tahan cuaca dengan pembagi tabung anak panah.', 325000, 2, '/images/figma/product-quiver-field-pro.png', TRUE),
    ('busur', 'BUSUR', 'Barebow Core 25', 'barebow-core-25', 'PTM-BOW-025', 'Kanan · Riser 25 inci', 'Riser CNC aluminium 25 inci khusus divisi Barebow dengan keseimbangan bobot bawah.', 1850000, 7, '/images/figma/product-barebow-core-25.png', FALSE),
    ('anak-panah', 'ANAK PANAH', 'Arrow Practice 800', 'arrow-practice-800', 'PTM-ARW-800', 'Spine 800 · Set 6', 'Anak panah latihan harian spine 800 dengan vane hijau terang agar mudah ditemukan di lapangan.', 420000, 24, '/images/figma/product-arrow-practice-800.png', FALSE),
    ('aksesori', 'AKSESORI', 'Arm Guard Flex', 'arm-guard-flex', 'PTM-ARM-001', 'Hitam · S / M / L', 'Pelindung lengan ergonomis dengan ventilasi udara dan tali velcro yang nyaman dipakai lama.', 125000, 18, '/images/figma/product-arm-guard-flex.png', FALSE)
) AS p(cat_slug, category_label, name, slug, sku, subtitle, description, price_idr, stock_quantity, image_url, is_featured)
JOIN public.product_categories c ON c.slug = p.cat_slug
ON CONFLICT (slug) DO UPDATE
SET category_label = EXCLUDED.category_label,
    subtitle = EXCLUDED.subtitle,
    price_idr = EXCLUDED.price_idr,
    image_url = EXCLUDED.image_url,
    is_featured = EXCLUDED.is_featured;
