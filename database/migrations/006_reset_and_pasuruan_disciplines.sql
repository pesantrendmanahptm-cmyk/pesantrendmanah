-- =============================================================================
-- PesanTrendManah — Migration 006: Identitas Kota Pasuruan, 5 Kategori Busur,
--                  & Reset Data E-Commerce / Jadwal / Dummy Seed
-- Target: Jalankan di Supabase SQL Editor (aman dijalankan ulang / idempoten)
-- Catatan: Akun pengguna real (auth.users, profiles, super_admin_profiles,
--          coach_profiles, athlete_profiles yang terhubung ke akun) TETAP AMAN.
-- =============================================================================

BEGIN;

-- 1. Lepas constraint kategori busur lama agar migrasi baris eksisting aman
ALTER TABLE public.athlete_profiles DROP CONSTRAINT IF EXISTS athlete_profiles_primary_discipline_check;
ALTER TABLE public.training_sessions DROP CONSTRAINT IF EXISTS training_sessions_discipline_check;
ALTER TABLE public.competitions DROP CONSTRAINT IF EXISTS competitions_discipline_check;

-- 2. Kosongkan seluruh data e-commerce, jadwal, event, kompetisi, skor uji coba,
--    profil atlet dummy tanpa akun (profile_id IS NULL), dan konten dummy lama
DELETE FROM public.payments;
DELETE FROM public.order_items;
DELETE FROM public.orders;
DELETE FROM public.cart_items;
DELETE FROM public.carts;
DELETE FROM public.product_variants;
DELETE FROM public.products;
DELETE FROM public.product_categories;

DELETE FROM public.arrow_scores;
DELETE FROM public.scoring_ends;
DELETE FROM public.scoring_session_participants;
DELETE FROM public.scoring_sessions;

DELETE FROM public.training_participants;
DELETE FROM public.training_sessions;
DELETE FROM public.latber_participants;
DELETE FROM public.latber_events;
DELETE FROM public.competition_participants;
DELETE FROM public.competitions;

DELETE FROM public.coach_athletes;
DELETE FROM public.athlete_profiles WHERE profile_id IS NULL;
DELETE FROM public.activity_logs;
DELETE FROM public.club_gallery;
DELETE FROM public.club_contents;
DELETE FROM public.scoring_rules;

-- 3. Migrasikan kategori busur pada akun pelatih & anggota yang sudah ada
UPDATE public.coach_profiles
SET specialization = CASE
  WHEN specialization IN ('Recurve', 'Olympic Recurve', 'Compound') THEN 'Busur Perpani'
  WHEN specialization IN ('Standard Bow', 'Barebow') THEN 'Barebow Standart'
  WHEN specialization = 'Traditional' THEN 'Barebow Tradisi'
  WHEN specialization IN ('Barebow Standart', 'Barebow Tradisi', 'Horsebow', 'Jemparingan', 'Busur Perpani') THEN specialization
  ELSE 'Barebow Standart'
END;

UPDATE public.athlete_profiles
SET primary_discipline = CASE
  WHEN primary_discipline IN ('Recurve', 'Olympic Recurve', 'Compound') THEN 'Busur Perpani'
  WHEN primary_discipline IN ('Standard Bow', 'Barebow') THEN 'Barebow Standart'
  WHEN primary_discipline = 'Traditional' THEN 'Barebow Tradisi'
  WHEN primary_discipline IN ('Barebow Standart', 'Barebow Tradisi', 'Horsebow', 'Jemparingan', 'Busur Perpani') THEN primary_discipline
  ELSE 'Barebow Standart'
END;

-- 4. Terapkan default & constraint baru untuk 5 kategori busur resmi
ALTER TABLE public.coach_profiles ALTER COLUMN specialization SET DEFAULT 'Barebow Standart';

ALTER TABLE public.athlete_profiles ALTER COLUMN primary_discipline SET DEFAULT 'Barebow Standart';
ALTER TABLE public.athlete_profiles
  ADD CONSTRAINT athlete_profiles_primary_discipline_check
  CHECK (primary_discipline IN ('Barebow Standart', 'Barebow Tradisi', 'Horsebow', 'Jemparingan', 'Busur Perpani'));

ALTER TABLE public.training_sessions ALTER COLUMN discipline SET DEFAULT 'Barebow Standart';
ALTER TABLE public.training_sessions
  ADD CONSTRAINT training_sessions_discipline_check
  CHECK (discipline IN ('Barebow Standart', 'Barebow Tradisi', 'Horsebow', 'Jemparingan', 'Busur Perpani'));

ALTER TABLE public.competitions ALTER COLUMN discipline SET DEFAULT 'Barebow Standart';
ALTER TABLE public.competitions
  ADD CONSTRAINT competitions_discipline_check
  CHECK (discipline IN ('Barebow Standart', 'Barebow Tradisi', 'Horsebow', 'Jemparingan', 'Busur Perpani'));

-- 5. Perbarui trigger sync role & registrasi user baru agar memakai 5 kategori resmi
CREATE OR REPLACE FUNCTION public.sync_profile_to_role_table()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_role_id UUID;
  v_code TEXT;
BEGIN
  SELECT id INTO v_role_id FROM public.roles WHERE code = NEW.primary_role LIMIT 1;
  IF v_role_id IS NOT NULL THEN
    IF TG_OP = 'INSERT' THEN
      DELETE FROM public.user_roles WHERE user_id = NEW.id;
    ELSIF OLD.primary_role IS DISTINCT FROM NEW.primary_role THEN
      DELETE FROM public.user_roles WHERE user_id = NEW.id;
    END IF;
    INSERT INTO public.user_roles (user_id, role_id)
    VALUES (NEW.id, v_role_id)
    ON CONFLICT (user_id, role_id) DO NOTHING;
  END IF;

  IF NEW.primary_role = 'super_admin' THEN
    v_code := 'ADM-' || UPPER(SUBSTRING(REPLACE(NEW.id::TEXT, '-', '') FROM 1 FOR 6));
    INSERT INTO public.super_admin_profiles (
      profile_id, admin_code, full_name, email, phone, avatar_url, status
    )
    VALUES (
      NEW.id, v_code, NEW.full_name, NEW.email, NEW.phone, NEW.avatar_url, NEW.status
    )
    ON CONFLICT (profile_id) DO UPDATE
    SET full_name = EXCLUDED.full_name,
        email = EXCLUDED.email,
        phone = EXCLUDED.phone,
        avatar_url = EXCLUDED.avatar_url,
        status = EXCLUDED.status;

    DELETE FROM public.athlete_profiles ap
    WHERE ap.profile_id = NEW.id
      AND NOT EXISTS (SELECT 1 FROM public.scoring_sessions ss WHERE ss.athlete_id = ap.id)
      AND NOT EXISTS (SELECT 1 FROM public.training_participants tp WHERE tp.athlete_id = ap.id)
      AND NOT EXISTS (SELECT 1 FROM public.latber_participants lp WHERE lp.athlete_id = ap.id)
      AND NOT EXISTS (SELECT 1 FROM public.competition_participants cp WHERE cp.athlete_id = ap.id);

    DELETE FROM public.coach_profiles cp
    WHERE cp.profile_id = NEW.id
      AND NOT EXISTS (SELECT 1 FROM public.training_sessions ts WHERE ts.coach_id = cp.id)
      AND NOT EXISTS (SELECT 1 FROM public.latber_events le WHERE le.organizer_coach_id = cp.id)
      AND NOT EXISTS (SELECT 1 FROM public.scoring_sessions ss WHERE ss.coach_id = cp.id)
      AND NOT EXISTS (SELECT 1 FROM public.athlete_profiles ap WHERE ap.coach_id = cp.id)
      AND NOT EXISTS (SELECT 1 FROM public.coach_athletes ca WHERE ca.coach_id = cp.id);

    UPDATE public.coach_profiles
    SET status = 'inactive'
    WHERE profile_id = NEW.id;

  ELSIF NEW.primary_role = 'coach' THEN
    DELETE FROM public.super_admin_profiles WHERE profile_id = NEW.id;

    v_code := 'PLT-' || UPPER(SUBSTRING(REPLACE(NEW.id::TEXT, '-', '') FROM 1 FOR 6));
    INSERT INTO public.coach_profiles (
      profile_id, coach_code, full_name, email, phone, avatar_url, specialization, status
    )
    VALUES (
      NEW.id,
      v_code,
      NEW.full_name,
      NEW.email,
      NEW.phone,
      NEW.avatar_url,
      'Barebow Standart',
      CASE WHEN NEW.status = 'active' THEN 'active' ELSE 'inactive' END
    )
    ON CONFLICT (profile_id) DO UPDATE
    SET full_name = EXCLUDED.full_name,
        email = EXCLUDED.email,
        phone = EXCLUDED.phone,
        avatar_url = EXCLUDED.avatar_url,
        status = CASE
          WHEN NEW.status <> 'active' THEN 'inactive'
          WHEN public.coach_profiles.status = 'on_leave' THEN 'on_leave'
          ELSE 'active'
        END;

    DELETE FROM public.athlete_profiles ap
    WHERE ap.profile_id = NEW.id
      AND NOT EXISTS (SELECT 1 FROM public.scoring_sessions ss WHERE ss.athlete_id = ap.id)
      AND NOT EXISTS (SELECT 1 FROM public.training_participants tp WHERE tp.athlete_id = ap.id)
      AND NOT EXISTS (SELECT 1 FROM public.latber_participants lp WHERE lp.athlete_id = ap.id)
      AND NOT EXISTS (SELECT 1 FROM public.competition_participants cp WHERE cp.athlete_id = ap.id);

  ELSIF NEW.primary_role = 'member' THEN
    DELETE FROM public.super_admin_profiles WHERE profile_id = NEW.id;

    DELETE FROM public.coach_profiles cp
    WHERE cp.profile_id = NEW.id
      AND NOT EXISTS (SELECT 1 FROM public.training_sessions ts WHERE ts.coach_id = cp.id)
      AND NOT EXISTS (SELECT 1 FROM public.latber_events le WHERE le.organizer_coach_id = cp.id)
      AND NOT EXISTS (SELECT 1 FROM public.scoring_sessions ss WHERE ss.coach_id = cp.id)
      AND NOT EXISTS (SELECT 1 FROM public.athlete_profiles ap WHERE ap.coach_id = cp.id)
      AND NOT EXISTS (SELECT 1 FROM public.coach_athletes ca WHERE ca.coach_id = cp.id);

    UPDATE public.coach_profiles
    SET status = 'inactive'
    WHERE profile_id = NEW.id;

    v_code := 'PTM-' || UPPER(SUBSTRING(REPLACE(NEW.id::TEXT, '-', '') FROM 1 FOR 8));
    INSERT INTO public.athlete_profiles (
      profile_id, member_code, full_name, email, phone, avatar_url, membership_status, primary_discipline
    )
    VALUES (
      NEW.id, v_code, NEW.full_name, NEW.email, NEW.phone, NEW.avatar_url, NEW.status, 'Barebow Standart'
    )
    ON CONFLICT (profile_id) DO UPDATE
    SET full_name = EXCLUDED.full_name,
        email = EXCLUDED.email,
        phone = EXCLUDED.phone,
        avatar_url = EXCLUDED.avatar_url,
        membership_status = CASE
          WHEN public.athlete_profiles.membership_status = 'alumni' THEN 'alumni'
          ELSE EXCLUDED.membership_status
        END;
  END IF;

  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  clean_name TEXT;
  clean_discipline TEXT;
  v_initial_role TEXT;
BEGIN
  clean_name := COALESCE(
    NULLIF(TRIM(NEW.raw_user_meta_data ->> 'full_name'), ''),
    SPLIT_PART(NEW.email, '@', 1)
  );

  v_initial_role := COALESCE(NULLIF(TRIM(NEW.raw_app_meta_data ->> 'initial_role'), ''), 'member');
  IF v_initial_role NOT IN ('super_admin', 'coach', 'member') THEN
    v_initial_role := 'member';
  END IF;

  clean_discipline := COALESCE(
    NULLIF(TRIM(NEW.raw_user_meta_data ->> 'primary_discipline'), ''),
    'Barebow Standart'
  );

  IF clean_discipline NOT IN ('Barebow Standart', 'Barebow Tradisi', 'Horsebow', 'Jemparingan', 'Busur Perpani') THEN
    clean_discipline := 'Barebow Standart';
  END IF;

  INSERT INTO public.profiles (id, email, full_name, phone, primary_role, status)
  VALUES (
    NEW.id,
    NEW.email,
    clean_name,
    NULLIF(TRIM(NEW.raw_user_meta_data ->> 'phone'), ''),
    v_initial_role,
    'active'
  )
  ON CONFLICT (id) DO UPDATE
  SET email = EXCLUDED.email,
      full_name = EXCLUDED.full_name,
      phone = COALESCE(EXCLUDED.phone, public.profiles.phone);

  IF v_initial_role = 'member' THEN
    UPDATE public.athlete_profiles
    SET primary_discipline = clean_discipline
    WHERE profile_id = NEW.id;
  END IF;

  RETURN NEW;
END;
$$;

-- 6. Pasang preset aturan scoring bersih untuk 5 kategori busur resmi (Target 10 Ring PERPATRI)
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
  );

-- 7. Pasang identitas klub resmi PesanTrendManah Kota Pasuruan (dapat diedit di UI Konten Klub)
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
  );

COMMIT;
