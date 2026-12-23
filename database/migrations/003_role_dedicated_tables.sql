-- =============================================================================
-- PesanTrendManah — Migration 003: Role-Dedicated Account Tables & Auto-Sync
-- Memastikan setiap akun terdaftar (Super Admin, Pelatih, Anggota) otomatis
-- tersimpan di tabel Supabase masing-masing:
--   - Super Admin -> public.super_admin_profiles
--   - Pelatih     -> public.coach_profiles
--   - Anggota     -> public.athlete_profiles
-- Aman dijalankan ulang (idempotent).
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.super_admin_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
  admin_code TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  phone TEXT,
  avatar_url TEXT,
  position_title TEXT NOT NULL DEFAULT 'Administrator Utama',
  status TEXT NOT NULL DEFAULT 'active'
    CHECK (status IN ('active', 'inactive', 'suspended')),
  joined_at DATE NOT NULL DEFAULT (NOW() AT TIME ZONE 'Asia/Jakarta')::DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.coach_profiles ADD COLUMN IF NOT EXISTS full_name TEXT NOT NULL DEFAULT 'Pelatih';
ALTER TABLE public.coach_profiles ADD COLUMN IF NOT EXISTS email TEXT;
ALTER TABLE public.coach_profiles ADD COLUMN IF NOT EXISTS phone TEXT;
ALTER TABLE public.coach_profiles ADD COLUMN IF NOT EXISTS avatar_url TEXT;

CREATE INDEX IF NOT EXISTS idx_super_admin_profiles_status ON public.super_admin_profiles(status);
CREATE UNIQUE INDEX IF NOT EXISTS idx_coach_profiles_email_unique ON public.coach_profiles (LOWER(email)) WHERE email IS NOT NULL;

DROP TRIGGER IF EXISTS trg_super_admin_profiles_updated_at ON public.super_admin_profiles;
CREATE TRIGGER trg_super_admin_profiles_updated_at
  BEFORE UPDATE ON public.super_admin_profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.super_admin_profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "super_admin_profiles_select" ON public.super_admin_profiles;
CREATE POLICY "super_admin_profiles_select" ON public.super_admin_profiles
  FOR SELECT USING (public.is_super_admin() OR profile_id = auth.uid());

DROP POLICY IF EXISTS "super_admin_profiles_admin" ON public.super_admin_profiles;
CREATE POLICY "super_admin_profiles_admin" ON public.super_admin_profiles
  FOR ALL USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());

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

DROP TRIGGER IF EXISTS trg_profiles_sync_role_tables ON public.profiles;
CREATE TRIGGER trg_profiles_sync_role_tables
  AFTER INSERT OR UPDATE OF primary_role, full_name, email, phone, avatar_url, status
  ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.sync_profile_to_role_table();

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

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- Backfill akun auth.users & profiles yang sudah ada ke tabel role-nya
INSERT INTO public.profiles (id, email, full_name, phone, primary_role, status)
SELECT
  u.id,
  u.email,
  COALESCE(NULLIF(TRIM(u.raw_user_meta_data ->> 'full_name'), ''), SPLIT_PART(u.email, '@', 1)),
  NULLIF(TRIM(u.raw_user_meta_data ->> 'phone'), ''),
  CASE
    WHEN (u.raw_app_meta_data ->> 'initial_role') IN ('super_admin', 'coach', 'member')
      THEN (u.raw_app_meta_data ->> 'initial_role')
    ELSE 'member'
  END,
  'active'
FROM auth.users u
WHERE u.email IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = u.id)
ON CONFLICT (id) DO NOTHING;

UPDATE public.profiles
SET full_name = full_name;

-- Pastikan GRANT schema & tabel public terpasang untuk authenticated dan service_role
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon;
GRANT EXECUTE ON FUNCTION public.get_public_home_showcase() TO anon;

GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO authenticated;

GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO service_role;
GRANT ALL PRIVILEGES ON ALL FUNCTIONS IN SCHEMA public TO service_role;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'supabase_auth_admin') THEN
    GRANT USAGE ON SCHEMA public TO supabase_auth_admin;
    GRANT EXECUTE ON FUNCTION public.handle_new_user() TO supabase_auth_admin;
    GRANT EXECUTE ON FUNCTION public.sync_profile_to_role_table() TO supabase_auth_admin;
  END IF;
END $$;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.proname = 'bootstrap_set_user_role'
  ) THEN
    REVOKE ALL ON FUNCTION public.bootstrap_set_user_role(TEXT, TEXT) FROM PUBLIC, anon, authenticated, service_role;
  END IF;
END $$;
