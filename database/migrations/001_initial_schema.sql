-- =============================================================================
-- PesanTrendManah — Migration 001: Initial Normalized Relational Schema
-- Target: Supabase PostgreSQL 15+
-- Localization: Asia/Jakarta, IDR (bigint), DD/MM/YYYY display in app layer
-- Safe to re-run (idempotent DDL where supported)
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Shared updated_at trigger function
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

-- -----------------------------------------------------------------------------
-- 1. RBAC CORE TABLES (roles, permissions, role_permissions, profiles, user_roles)
-- -----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE CHECK (code IN ('super_admin', 'coach', 'member', 'guest')),
  name TEXT NOT NULL,
  description TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.permissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  module TEXT NOT NULL,
  description TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.role_permissions (
  role_id UUID NOT NULL REFERENCES public.roles(id) ON DELETE CASCADE,
  permission_id UUID NOT NULL REFERENCES public.permissions(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (role_id, permission_id)
);

-- profiles extends auth.users without ever storing passwords
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL,
  phone TEXT,
  avatar_url TEXT,
  primary_role TEXT NOT NULL DEFAULT 'member'
    CHECK (primary_role IN ('super_admin', 'coach', 'member')),
  status TEXT NOT NULL DEFAULT 'active'
    CHECK (status IN ('active', 'inactive', 'suspended')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role_id UUID NOT NULL REFERENCES public.roles(id) ON DELETE CASCADE,
  assigned_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, role_id)
);

-- -----------------------------------------------------------------------------
-- 2. ROLE-DEDICATED ACCOUNT TABLES (super_admin_profiles, coach_profiles, athlete_profiles)
-- -----------------------------------------------------------------------------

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

CREATE TABLE IF NOT EXISTS public.coach_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
  coach_code TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL DEFAULT 'Pelatih',
  email TEXT,
  phone TEXT,
  avatar_url TEXT,
  specialization TEXT NOT NULL DEFAULT 'Barebow Standart',
  certification_level TEXT,
  experience_years INTEGER NOT NULL DEFAULT 0 CHECK (experience_years >= 0),
  bio TEXT,
  status TEXT NOT NULL DEFAULT 'active'
    CHECK (status IN ('active', 'inactive', 'on_leave')),
  joined_at DATE NOT NULL DEFAULT (NOW() AT TIME ZONE 'Asia/Jakarta')::DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.coach_profiles ADD COLUMN IF NOT EXISTS full_name TEXT NOT NULL DEFAULT 'Pelatih';
ALTER TABLE public.coach_profiles ADD COLUMN IF NOT EXISTS email TEXT;
ALTER TABLE public.coach_profiles ADD COLUMN IF NOT EXISTS phone TEXT;
ALTER TABLE public.coach_profiles ADD COLUMN IF NOT EXISTS avatar_url TEXT;

CREATE TABLE IF NOT EXISTS public.athlete_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID UNIQUE REFERENCES public.profiles(id) ON DELETE SET NULL,
  member_code TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL,
  avatar_url TEXT,
  gender TEXT CHECK (gender IN ('male', 'female')),
  date_of_birth DATE,
  phone TEXT,
  email TEXT,
  address TEXT,
  join_date DATE NOT NULL DEFAULT (NOW() AT TIME ZONE 'Asia/Jakarta')::DATE,
  membership_status TEXT NOT NULL DEFAULT 'active'
    CHECK (membership_status IN ('active', 'inactive', 'suspended', 'alumni')),
  primary_discipline TEXT NOT NULL DEFAULT 'Barebow Standart'
    CHECK (primary_discipline IN ('Barebow Standart', 'Barebow Tradisi', 'Horsebow', 'Jemparingan', 'Busur Perpani')),
  coach_id UUID REFERENCES public.coach_profiles(id) ON DELETE SET NULL,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.coach_athletes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  coach_id UUID NOT NULL REFERENCES public.coach_profiles(id) ON DELETE CASCADE,
  athlete_id UUID NOT NULL REFERENCES public.athlete_profiles(id) ON DELETE CASCADE,
  is_primary BOOLEAN NOT NULL DEFAULT TRUE,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
  assigned_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  assigned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (coach_id, athlete_id)
);

-- -----------------------------------------------------------------------------
-- 3. TRAINING, LATBER & COMPETITIONS
-- -----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.training_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  description TEXT,
  session_type TEXT NOT NULL DEFAULT 'regular'
    CHECK (session_type IN ('regular', 'latber', 'private', 'assessment')),
  discipline TEXT NOT NULL DEFAULT 'Barebow Standart',
  session_date DATE NOT NULL,
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  location TEXT NOT NULL,
  coach_id UUID REFERENCES public.coach_profiles(id) ON DELETE SET NULL,
  max_participants INTEGER CHECK (max_participants IS NULL OR max_participants > 0),
  status TEXT NOT NULL DEFAULT 'scheduled'
    CHECK (status IN ('scheduled', 'ongoing', 'completed', 'cancelled')),
  notes TEXT,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (end_time > start_time)
);

CREATE TABLE IF NOT EXISTS public.training_participants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  training_session_id UUID NOT NULL REFERENCES public.training_sessions(id) ON DELETE CASCADE,
  athlete_id UUID NOT NULL REFERENCES public.athlete_profiles(id) ON DELETE CASCADE,
  attendance_status TEXT NOT NULL DEFAULT 'registered'
    CHECK (attendance_status IN ('registered', 'present', 'absent', 'excused')),
  notes TEXT,
  checked_in_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (training_session_id, athlete_id)
);

CREATE TABLE IF NOT EXISTS public.latber_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  description TEXT,
  event_date DATE NOT NULL,
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  location TEXT NOT NULL,
  discipline TEXT NOT NULL DEFAULT 'All',
  distance_meters INTEGER CHECK (distance_meters IS NULL OR distance_meters > 0),
  organizer_coach_id UUID REFERENCES public.coach_profiles(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'upcoming'
    CHECK (status IN ('upcoming', 'ongoing', 'completed', 'cancelled')),
  notes TEXT,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (end_time > start_time)
);

CREATE TABLE IF NOT EXISTS public.latber_participants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  latber_event_id UUID NOT NULL REFERENCES public.latber_events(id) ON DELETE CASCADE,
  athlete_id UUID NOT NULL REFERENCES public.athlete_profiles(id) ON DELETE CASCADE,
  total_score INTEGER NOT NULL DEFAULT 0 CHECK (total_score >= 0),
  rank INTEGER CHECK (rank IS NULL OR rank > 0),
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (latber_event_id, athlete_id)
);

CREATE TABLE IF NOT EXISTS public.competitions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  description TEXT,
  level TEXT NOT NULL DEFAULT 'internal'
    CHECK (level IN ('internal', 'regional', 'national', 'open')),
  discipline TEXT NOT NULL DEFAULT 'Barebow Standart',
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  registration_deadline DATE,
  location TEXT NOT NULL,
  rules_summary TEXT,
  status TEXT NOT NULL DEFAULT 'upcoming'
    CHECK (status IN ('draft', 'upcoming', 'ongoing', 'completed', 'cancelled')),
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (end_date >= start_date)
);

CREATE TABLE IF NOT EXISTS public.competition_participants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  competition_id UUID NOT NULL REFERENCES public.competitions(id) ON DELETE CASCADE,
  athlete_id UUID NOT NULL REFERENCES public.athlete_profiles(id) ON DELETE CASCADE,
  category_name TEXT NOT NULL,
  division TEXT NOT NULL,
  distance_meters INTEGER NOT NULL CHECK (distance_meters > 0),
  target_number TEXT,
  seed_rank INTEGER,
  final_score INTEGER DEFAULT 0 CHECK (final_score >= 0),
  x_count INTEGER DEFAULT 0 CHECK (x_count >= 0),
  ten_count INTEGER DEFAULT 0 CHECK (ten_count >= 0),
  final_rank INTEGER,
  status TEXT NOT NULL DEFAULT 'registered'
    CHECK (status IN ('registered', 'confirmed', 'competing', 'finished', 'withdrawn')),
  registered_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (competition_id, athlete_id, category_name)
);

-- -----------------------------------------------------------------------------
-- 4. ARCHERY SCORING CONFIGURATION & SESSIONS
-- -----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.scoring_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  discipline TEXT NOT NULL,
  target_face TEXT NOT NULL
    CHECK (target_face IN (
      'Perpatri_10ring',
      'WA_122cm_10ring',
      'WA_80cm_10ring',
      'WA_80cm_6ring',
      'WA_40cm_3spot',
      'Indonesian_Traditional',
      'Field_Target',
      'Custom'
    )),
  distance_meters INTEGER NOT NULL CHECK (distance_meters > 0),
  arrows_per_end INTEGER NOT NULL CHECK (arrows_per_end BETWEEN 1 AND 12),
  total_ends INTEGER NOT NULL CHECK (total_ends BETWEEN 1 AND 24),
  score_format TEXT NOT NULL DEFAULT 'x_10_to_1_m'
    CHECK (score_format IN ('x_10_to_1_m', '10_to_1_m', '10_to_5_m', 'custom')),
  x_value INTEGER NOT NULL DEFAULT 10 CHECK (x_value >= 10),
  allow_target_tap BOOLEAN NOT NULL DEFAULT TRUE,
  ring_values JSONB NOT NULL DEFAULT '["X","10","9","8","7","6","5","4","3","2","1","M"]'::JSONB,
  competition_rule_notes TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.scoring_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_title TEXT NOT NULL DEFAULT 'Sesi Skoring',
  scoring_mode TEXT NOT NULL DEFAULT 'individual'
    CHECK (scoring_mode IN ('individual', 'group')),
  athlete_id UUID REFERENCES public.athlete_profiles(id) ON DELETE CASCADE,
  recorded_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  coach_id UUID REFERENCES public.coach_profiles(id) ON DELETE SET NULL,
  scoring_rule_id UUID REFERENCES public.scoring_rules(id) ON DELETE SET NULL,
  training_session_id UUID REFERENCES public.training_sessions(id) ON DELETE SET NULL,
  latber_event_id UUID REFERENCES public.latber_events(id) ON DELETE SET NULL,
  competition_id UUID REFERENCES public.competitions(id) ON DELETE SET NULL,
  activity_type TEXT NOT NULL DEFAULT 'training'
    CHECK (activity_type IN ('training', 'latber', 'competition', 'practice')),
  discipline TEXT NOT NULL,
  distance_meters INTEGER NOT NULL CHECK (distance_meters > 0),
  target_face TEXT NOT NULL DEFAULT 'Perpatri_10ring',
  arrows_per_end INTEGER NOT NULL CHECK (arrows_per_end BETWEEN 1 AND 12),
  planned_ends INTEGER NOT NULL CHECK (planned_ends BETWEEN 1 AND 24),
  session_date DATE NOT NULL DEFAULT (NOW() AT TIME ZONE 'Asia/Jakarta')::DATE,
  total_score INTEGER NOT NULL DEFAULT 0 CHECK (total_score >= 0),
  x_count INTEGER NOT NULL DEFAULT 0 CHECK (x_count >= 0),
  ten_count INTEGER NOT NULL DEFAULT 0 CHECK (ten_count >= 0),
  miss_count INTEGER NOT NULL DEFAULT 0 CHECK (miss_count >= 0),
  average_arrow NUMERIC(5,2) NOT NULL DEFAULT 0.00,
  status TEXT NOT NULL DEFAULT 'in_progress'
    CHECK (status IN ('in_progress', 'completed', 'verified', 'cancelled')),
  coach_evaluation TEXT,
  notes TEXT,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.scoring_session_participants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  scoring_session_id UUID NOT NULL REFERENCES public.scoring_sessions(id) ON DELETE CASCADE,
  participant_order INTEGER NOT NULL DEFAULT 1 CHECK (participant_order >= 1),
  participant_name TEXT NOT NULL,
  athlete_id UUID REFERENCES public.athlete_profiles(id) ON DELETE SET NULL,
  total_score INTEGER NOT NULL DEFAULT 0 CHECK (total_score >= 0),
  x_count INTEGER NOT NULL DEFAULT 0 CHECK (x_count >= 0),
  ten_count INTEGER NOT NULL DEFAULT 0 CHECK (ten_count >= 0),
  miss_count INTEGER NOT NULL DEFAULT 0 CHECK (miss_count >= 0),
  average_arrow NUMERIC(5,2) NOT NULL DEFAULT 0.00,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (scoring_session_id, participant_order)
);

CREATE TABLE IF NOT EXISTS public.scoring_ends (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  scoring_session_id UUID NOT NULL REFERENCES public.scoring_sessions(id) ON DELETE CASCADE,
  participant_id UUID REFERENCES public.scoring_session_participants(id) ON DELETE CASCADE,
  end_number INTEGER NOT NULL CHECK (end_number >= 1),
  end_total INTEGER NOT NULL DEFAULT 0 CHECK (end_total >= 0),
  running_total INTEGER NOT NULL DEFAULT 0 CHECK (running_total >= 0),
  x_count INTEGER NOT NULL DEFAULT 0 CHECK (x_count >= 0),
  ten_count INTEGER NOT NULL DEFAULT 0 CHECK (ten_count >= 0),
  miss_count INTEGER NOT NULL DEFAULT 0 CHECK (miss_count >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.arrow_scores (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  scoring_end_id UUID NOT NULL REFERENCES public.scoring_ends(id) ON DELETE CASCADE,
  scoring_session_id UUID NOT NULL REFERENCES public.scoring_sessions(id) ON DELETE CASCADE,
  participant_id UUID REFERENCES public.scoring_session_participants(id) ON DELETE CASCADE,
  arrow_number INTEGER NOT NULL CHECK (arrow_number >= 1),
  label TEXT NOT NULL CHECK (label IN ('X', '10', '9', '8', '7', '6', '5', '4', '3', '2', '1', 'M')),
  numeric_value INTEGER NOT NULL CHECK (numeric_value >= 0 AND numeric_value <= 12),
  is_x BOOLEAN NOT NULL DEFAULT FALSE,
  is_miss BOOLEAN NOT NULL DEFAULT FALSE,
  input_method TEXT NOT NULL DEFAULT 'button' CHECK (input_method IN ('button', 'target_tap')),
  coord_x NUMERIC(7,4),
  coord_y NUMERIC(7,4),
  recorded_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (scoring_end_id, arrow_number)
);

-- -----------------------------------------------------------------------------
-- 5. CLUB CONTENT & GALLERY
-- -----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.club_contents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  content_type TEXT NOT NULL
    CHECK (content_type IN ('club_profile', 'vision_mission', 'news', 'announcement', 'event', 'achievement', 'contact')),
  title TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  summary TEXT,
  body TEXT NOT NULL,
  metadata JSONB NOT NULL DEFAULT '{}'::JSONB,
  cover_image_url TEXT,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
  published_at TIMESTAMPTZ,
  author_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.club_gallery (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  caption TEXT,
  image_url TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'general',
  taken_at DATE,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
  sort_order INTEGER NOT NULL DEFAULT 0,
  uploaded_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- -----------------------------------------------------------------------------
-- 6. E-COMMERCE (CATEGORIES, PRODUCTS, VARIANTS, CARTS, ORDERS, PAYMENTS)
-- -----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.product_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  description TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id UUID REFERENCES public.product_categories(id) ON DELETE SET NULL,
  category_label TEXT NOT NULL DEFAULT 'PERLENGKAPAN',
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  sku TEXT NOT NULL UNIQUE,
  subtitle TEXT,
  description TEXT,
  price_idr BIGINT NOT NULL CHECK (price_idr >= 0),
  stock_quantity INTEGER NOT NULL DEFAULT 0 CHECK (stock_quantity >= 0),
  image_url TEXT,
  images JSONB NOT NULL DEFAULT '[]'::JSONB,
  is_featured BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.products ADD COLUMN IF NOT EXISTS category_label TEXT NOT NULL DEFAULT 'PERLENGKAPAN';
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS subtitle TEXT;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS image_url TEXT;

CREATE TABLE IF NOT EXISTS public.product_variants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  variant_name TEXT NOT NULL,
  sku TEXT NOT NULL UNIQUE,
  attributes JSONB NOT NULL DEFAULT '{}'::JSONB,
  price_idr BIGINT NOT NULL CHECK (price_idr >= 0),
  stock_quantity INTEGER NOT NULL DEFAULT 0 CHECK (stock_quantity >= 0),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.carts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.cart_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cart_id UUID NOT NULL REFERENCES public.carts(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  variant_id UUID REFERENCES public.product_variants(id) ON DELETE CASCADE,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_cart_items_unique_product_variant
  ON public.cart_items (cart_id, product_id, COALESCE(variant_id, '00000000-0000-0000-0000-000000000000'::UUID));

CREATE TABLE IF NOT EXISTS public.orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number TEXT NOT NULL UNIQUE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  customer_name TEXT NOT NULL,
  customer_phone TEXT NOT NULL,
  customer_email TEXT NOT NULL,
  shipping_address TEXT NOT NULL,
  shipping_notes TEXT,
  subtotal_idr BIGINT NOT NULL CHECK (subtotal_idr >= 0),
  shipping_cost_idr BIGINT NOT NULL DEFAULT 0 CHECK (shipping_cost_idr >= 0),
  total_idr BIGINT NOT NULL CHECK (total_idr >= 0),
  order_status TEXT NOT NULL DEFAULT 'pending_payment'
    CHECK (order_status IN ('pending_payment', 'awaiting_verification', 'paid', 'processing', 'shipped', 'completed', 'cancelled')),
  payment_status TEXT NOT NULL DEFAULT 'unpaid'
    CHECK (payment_status IN ('unpaid', 'pending_verification', 'verified', 'rejected', 'refunded')),
  payment_method TEXT NOT NULL DEFAULT 'bank_transfer_manual'
    CHECK (payment_method IN ('bank_transfer_manual', 'cash_at_club')),
  payment_reference TEXT,
  payment_notes TEXT,
  verification_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS payment_reference TEXT;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS payment_notes TEXT;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS verification_notes TEXT;

CREATE TABLE IF NOT EXISTS public.order_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE RESTRICT,
  variant_id UUID REFERENCES public.product_variants(id) ON DELETE SET NULL,
  product_name TEXT NOT NULL,
  variant_name TEXT,
  unit_price_idr BIGINT NOT NULL CHECK (unit_price_idr >= 0),
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  line_total_idr BIGINT NOT NULL CHECK (line_total_idr >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  amount_idr BIGINT NOT NULL CHECK (amount_idr >= 0),
  payment_method TEXT NOT NULL DEFAULT 'bank_transfer_manual',
  bank_name TEXT,
  account_holder TEXT,
  transfer_reference TEXT,
  proof_image_url TEXT,
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'pending_verification', 'verified', 'rejected')),
  verified_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  verified_at TIMESTAMPTZ,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- -----------------------------------------------------------------------------
-- 7. AUDIT / ACTIVITY LOGS
-- -----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.activity_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  actor_role TEXT,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT,
  details JSONB NOT NULL DEFAULT '{}'::JSONB,
  status_label TEXT NOT NULL DEFAULT 'Tercatat',
  status_tone TEXT NOT NULL DEFAULT 'green',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.activity_logs ADD COLUMN IF NOT EXISTS status_label TEXT NOT NULL DEFAULT 'Tercatat';
ALTER TABLE public.activity_logs ADD COLUMN IF NOT EXISTS status_tone TEXT NOT NULL DEFAULT 'green';

-- -----------------------------------------------------------------------------
-- 8. INDEXES FOR QUERY PERFORMANCE
-- -----------------------------------------------------------------------------

CREATE INDEX IF NOT EXISTS idx_profiles_role_status ON public.profiles(primary_role, status);
CREATE INDEX IF NOT EXISTS idx_super_admin_profiles_status ON public.super_admin_profiles(status);
CREATE UNIQUE INDEX IF NOT EXISTS idx_coach_profiles_email_unique ON public.coach_profiles (LOWER(email)) WHERE email IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_athlete_profiles_coach ON public.athlete_profiles(coach_id);
CREATE INDEX IF NOT EXISTS idx_athlete_profiles_status ON public.athlete_profiles(membership_status);
CREATE INDEX IF NOT EXISTS idx_coach_athletes_coach ON public.coach_athletes(coach_id, status);
CREATE INDEX IF NOT EXISTS idx_coach_athletes_athlete ON public.coach_athletes(athlete_id, status);
CREATE INDEX IF NOT EXISTS idx_training_sessions_date ON public.training_sessions(session_date, status);
CREATE INDEX IF NOT EXISTS idx_training_participants_athlete ON public.training_participants(athlete_id);
CREATE INDEX IF NOT EXISTS idx_competitions_status_dates ON public.competitions(status, start_date);
CREATE INDEX IF NOT EXISTS idx_competition_participants_comp ON public.competition_participants(competition_id, final_score DESC);
CREATE INDEX IF NOT EXISTS idx_scoring_sessions_athlete_date ON public.scoring_sessions(athlete_id, session_date DESC);
CREATE INDEX IF NOT EXISTS idx_scoring_sessions_competition ON public.scoring_sessions(competition_id, total_score DESC);
CREATE INDEX IF NOT EXISTS idx_scoring_session_participants_session ON public.scoring_session_participants(scoring_session_id, participant_order);
CREATE UNIQUE INDEX IF NOT EXISTS idx_scoring_ends_unique_participant ON public.scoring_ends(scoring_session_id, participant_id, end_number) WHERE participant_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_scoring_ends_unique_legacy ON public.scoring_ends(scoring_session_id, end_number) WHERE participant_id IS NULL;
CREATE INDEX IF NOT EXISTS idx_scoring_ends_session ON public.scoring_ends(scoring_session_id, end_number);
CREATE INDEX IF NOT EXISTS idx_arrow_scores_session ON public.arrow_scores(scoring_session_id);
CREATE INDEX IF NOT EXISTS idx_club_contents_type_status ON public.club_contents(content_type, status);
CREATE INDEX IF NOT EXISTS idx_products_category_active ON public.products(category_id, is_active);
CREATE INDEX IF NOT EXISTS idx_orders_user_created ON public.orders(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_status ON public.orders(order_status, payment_status);
CREATE INDEX IF NOT EXISTS idx_activity_logs_actor ON public.activity_logs(actor_id, created_at DESC);

-- -----------------------------------------------------------------------------
-- 9. UPDATED_AT TRIGGERS
-- -----------------------------------------------------------------------------

DO $$
DECLARE
  tbl TEXT;
  tables_with_updated_at TEXT[] := ARRAY[
    'profiles',
    'super_admin_profiles',
    'coach_profiles',
    'athlete_profiles',
    'training_sessions',
    'latber_events',
    'competitions',
    'scoring_rules',
    'scoring_sessions',
    'scoring_session_participants',
    'scoring_ends',
    'arrow_scores',
    'club_contents',
    'product_categories',
    'products',
    'product_variants',
    'carts',
    'cart_items',
    'orders',
    'payments'
  ];
BEGIN
  FOREACH tbl IN ARRAY tables_with_updated_at LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_%I_updated_at ON public.%I;', tbl, tbl);
    EXECUTE format(
      'CREATE TRIGGER trg_%I_updated_at BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();',
      tbl, tbl
    );
  END LOOP;
END $$;
