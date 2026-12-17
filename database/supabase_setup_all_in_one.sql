-- =============================================================================
-- PESANTRENDMANAH — ALL-IN-ONE SUPABASE SQL EDITOR SCRIPT
-- Salin seluruh isi file ini dan tempel (paste) langsung ke Supabase SQL Editor,
-- lalu klik RUN. Aman dijalankan ulang (idempotent).
-- =============================================================================

-- =============================================================================
-- PesanTrendManah â€” Migration 001: Initial Normalized Relational Schema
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
  specialization TEXT NOT NULL DEFAULT 'Recurve',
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
  primary_discipline TEXT NOT NULL DEFAULT 'Recurve'
    CHECK (primary_discipline IN ('Recurve', 'Olympic Recurve', 'Compound', 'Barebow', 'Horsebow', 'Traditional', 'Standard Bow')),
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
  discipline TEXT NOT NULL DEFAULT 'Recurve',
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
  discipline TEXT NOT NULL DEFAULT 'Recurve',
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

-- Upgrade idempoten bila database sudah ada sebelumnya
ALTER TABLE public.scoring_rules DROP CONSTRAINT IF EXISTS scoring_rules_target_face_check;
ALTER TABLE public.scoring_rules ADD CONSTRAINT scoring_rules_target_face_check CHECK (
  target_face IN (
    'Perpatri_10ring', 'WA_122cm_10ring', 'WA_80cm_10ring', 'WA_80cm_6ring',
    'WA_40cm_3spot', 'Indonesian_Traditional', 'Field_Target', 'Custom'
  )
);
ALTER TABLE public.scoring_sessions ADD COLUMN IF NOT EXISTS session_title TEXT NOT NULL DEFAULT 'Sesi Skoring';
ALTER TABLE public.scoring_sessions ADD COLUMN IF NOT EXISTS scoring_mode TEXT NOT NULL DEFAULT 'individual';
ALTER TABLE public.scoring_sessions ALTER COLUMN scoring_rule_id DROP NOT NULL;
ALTER TABLE public.scoring_sessions ALTER COLUMN athlete_id DROP NOT NULL;
ALTER TABLE public.scoring_ends ADD COLUMN IF NOT EXISTS participant_id UUID REFERENCES public.scoring_session_participants(id) ON DELETE CASCADE;
ALTER TABLE public.arrow_scores ADD COLUMN IF NOT EXISTS participant_id UUID REFERENCES public.scoring_session_participants(id) ON DELETE CASCADE;
ALTER TABLE public.scoring_ends DROP CONSTRAINT IF EXISTS scoring_ends_scoring_session_id_end_number_key;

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

-- =============================================================================
-- PesanTrendManah â€” Migration 002: Security Functions, Triggers, RPC & RLS
-- Target: Supabase PostgreSQL 15+
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. SECURITY HELPER FUNCTIONS (SECURITY DEFINER, search_path locked)
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    (SELECT p.primary_role FROM public.profiles p WHERE p.id = auth.uid() AND p.status = 'active'),
    'guest'
  );
$$;

CREATE OR REPLACE FUNCTION public.is_super_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.current_user_role() = 'super_admin';
$$;

CREATE OR REPLACE FUNCTION public.is_coach()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.current_user_role() = 'coach';
$$;

CREATE OR REPLACE FUNCTION public.is_active_member_or_staff()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.current_user_role() IN ('super_admin', 'coach', 'member');
$$;

CREATE OR REPLACE FUNCTION public.coach_owns_athlete(target_athlete_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.coach_profiles cp
    WHERE cp.profile_id = auth.uid()
      AND cp.status = 'active'
      AND (
        EXISTS (
          SELECT 1
          FROM public.coach_athletes ca
          WHERE ca.coach_id = cp.id
            AND ca.athlete_id = target_athlete_id
            AND ca.status = 'active'
        )
        OR EXISTS (
          SELECT 1
          FROM public.athlete_profiles ap
          WHERE ap.id = target_athlete_id
            AND ap.coach_id = cp.id
        )
      )
  );
$$;

CREATE OR REPLACE FUNCTION public.owns_athlete_profile(target_athlete_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.athlete_profiles ap
    WHERE ap.id = target_athlete_id
      AND ap.profile_id = auth.uid()
  );
$$;

-- -----------------------------------------------------------------------------
-- 2. AUTH SIGNUP & ROLE-DEDICATED TABLE SYNC TRIGGERS
-- Public self-registration ALWAYS forces 'member' (raw_app_meta_data hanya dari server).
-- Setiap akun Super Admin, Pelatih, dan Anggota otomatis disinkronkan ke tabelnya masing-masing:
--   super_admin -> public.super_admin_profiles
--   coach       -> public.coach_profiles
--   member      -> public.athlete_profiles
-- -----------------------------------------------------------------------------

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
  -- 1. Sinkronkan tabel pivot user_roles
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

  -- 2. Routing ke tabel role masing-masing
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
      'Recurve',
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
      NEW.id, v_code, NEW.full_name, NEW.email, NEW.phone, NEW.avatar_url, NEW.status, 'Recurve'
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

  -- raw_app_meta_data hanya bisa ditulis via service_role / SQL Editor.
  -- Pendaftaran publik melalui auth.signUp() selalu dipaksa menjadi 'member'.
  v_initial_role := COALESCE(NULLIF(TRIM(NEW.raw_app_meta_data ->> 'initial_role'), ''), 'member');
  IF v_initial_role NOT IN ('super_admin', 'coach', 'member') THEN
    v_initial_role := 'member';
  END IF;

  clean_discipline := COALESCE(
    NULLIF(TRIM(NEW.raw_user_meta_data ->> 'primary_discipline'), ''),
    'Recurve'
  );

  IF clean_discipline NOT IN ('Recurve', 'Olympic Recurve', 'Compound', 'Barebow', 'Horsebow', 'Traditional', 'Standard Bow') THEN
    clean_discipline := 'Recurve';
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

-- -----------------------------------------------------------------------------
-- 3. PUBLIC HOME SHOWCASE RPC (SAFE FOR GUEST â€” ZERO PRIVATE/PII DATA)
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.get_public_home_showcase()
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_sessions JSONB;
  v_leaderboard JSONB;
  v_products JSONB;
  v_contents JSONB;
  v_gallery JSONB;
BEGIN
  SELECT COALESCE(jsonb_agg(row_to_json(t)), '[]'::JSONB)
  INTO v_sessions
  FROM (
    SELECT id, title, session_date, start_time, location
    FROM public.training_sessions
    WHERE status IN ('scheduled', 'ongoing')
    ORDER BY session_date ASC, start_time ASC
    LIMIT 3
  ) t;

  SELECT COALESCE(jsonb_agg(row_to_json(l)), '[]'::JSONB)
  INTO v_leaderboard
  FROM (
    SELECT DISTINCT ON (ss.athlete_id)
      ap.full_name AS name,
      ss.discipline,
      ss.total_score AS score
    FROM public.scoring_sessions ss
    JOIN public.athlete_profiles ap ON ap.id = ss.athlete_id
    WHERE ss.status IN ('verified', 'completed')
    ORDER BY ss.athlete_id, ss.total_score DESC, ss.x_count DESC
  ) l;

  SELECT COALESCE(
    (
      SELECT jsonb_agg(row_to_json(ranked))
      FROM (
        SELECT
          LPAD(ROW_NUMBER() OVER (ORDER BY (elem->>'score')::INT DESC)::TEXT, 2, '0') AS rank,
          elem->>'name' AS name,
          elem->>'discipline' AS discipline,
          (elem->>'score')::INT AS score
        FROM jsonb_array_elements(v_leaderboard) AS elem
        ORDER BY (elem->>'score')::INT DESC
        LIMIT 3
      ) ranked
    ),
    '[]'::JSONB
  )
  INTO v_leaderboard;

  SELECT COALESCE(jsonb_agg(row_to_json(p)), '[]'::JSONB)
  INTO v_products
  FROM (
    SELECT id, category_label, name, price_idr, image_url
    FROM public.products
    WHERE is_featured = TRUE AND is_active = TRUE
    ORDER BY created_at ASC
    LIMIT 3
  ) p;

  SELECT COALESCE(jsonb_agg(row_to_json(c)), '[]'::JSONB)
  INTO v_contents
  FROM (
    SELECT id, content_type, title, slug, summary, body, metadata, published_at
    FROM public.club_contents
    WHERE status = 'published'
    ORDER BY published_at DESC NULLS LAST
  ) c;

  SELECT COALESCE(jsonb_agg(row_to_json(g)), '[]'::JSONB)
  INTO v_gallery
  FROM (
    SELECT id, title, caption, image_url, category, taken_at
    FROM public.club_gallery
    WHERE status = 'published'
    ORDER BY sort_order ASC, created_at DESC
  ) g;

  RETURN jsonb_build_object(
    'upcomingSessions', v_sessions,
    'leaderboardPreview', v_leaderboard,
    'featuredProducts', v_products,
    'contents', v_contents,
    'gallery', v_gallery
  );
END;
$$;

-- -----------------------------------------------------------------------------
-- 4. E-COMMERCE RPCs & TRIGGERS (CART, ATOMIC CHECKOUT, PAYMENT GUARD)
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.enforce_order_payment_before_paid()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.order_status IN ('paid', 'processing', 'shipped', 'completed')
     AND NEW.payment_status <> 'verified' THEN
    RAISE EXCEPTION 'Pesanan belum dapat diubah ke status "%" karena pembayaran belum diverifikasi admin.', NEW.order_status;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_orders_enforce_payment_verified ON public.orders;
CREATE TRIGGER trg_orders_enforce_payment_verified
  BEFORE INSERT OR UPDATE ON public.orders
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_order_payment_before_paid();

CREATE OR REPLACE FUNCTION public.upsert_cart_item(
  p_product_id UUID,
  p_variant_id UUID DEFAULT NULL,
  p_quantity INTEGER DEFAULT 1,
  p_mode TEXT DEFAULT 'increment'
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_cart_id UUID;
  v_product RECORD;
  v_variant RECORD;
  v_existing_qty INTEGER := 0;
  v_next_qty INTEGER;
  v_stock INTEGER;
BEGIN
  IF v_user_id IS NULL OR NOT public.is_active_member_or_staff() THEN
    RAISE EXCEPTION 'Autentikasi aktif diperlukan untuk mengelola keranjang.';
  END IF;

  SELECT id, name, stock_quantity, is_active
  INTO v_product
  FROM public.products
  WHERE id = p_product_id;

  IF v_product IS NULL OR NOT v_product.is_active THEN
    RAISE EXCEPTION 'Produk tidak ditemukan atau sudah dinonaktifkan.';
  END IF;

  IF p_variant_id IS NOT NULL THEN
    SELECT id, stock_quantity, is_active
    INTO v_variant
    FROM public.product_variants
    WHERE id = p_variant_id AND product_id = p_product_id;

    IF v_variant IS NULL OR NOT v_variant.is_active THEN
      RAISE EXCEPTION 'Varian produk tidak tersedia.';
    END IF;
    v_stock := v_variant.stock_quantity;
  ELSE
    v_stock := v_product.stock_quantity;
  END IF;

  INSERT INTO public.carts (user_id)
  VALUES (v_user_id)
  ON CONFLICT (user_id) DO NOTHING;

  SELECT id INTO v_cart_id FROM public.carts WHERE user_id = v_user_id;

  SELECT COALESCE(quantity, 0)
  INTO v_existing_qty
  FROM public.cart_items
  WHERE cart_id = v_cart_id
    AND product_id = p_product_id
    AND COALESCE(variant_id, '00000000-0000-0000-0000-000000000000'::UUID)
      = COALESCE(p_variant_id, '00000000-0000-0000-0000-000000000000'::UUID);

  IF p_mode = 'set' THEN
    v_next_qty := p_quantity;
  ELSE
    v_next_qty := v_existing_qty + p_quantity;
  END IF;

  IF v_next_qty <= 0 THEN
    DELETE FROM public.cart_items
    WHERE cart_id = v_cart_id
      AND product_id = p_product_id
      AND COALESCE(variant_id, '00000000-0000-0000-0000-000000000000'::UUID)
        = COALESCE(p_variant_id, '00000000-0000-0000-0000-000000000000'::UUID);
    RETURN v_cart_id;
  END IF;

  IF v_next_qty > v_stock THEN
    RAISE EXCEPTION 'Stok "%" tersisa %.', v_product.name, v_stock;
  END IF;

  IF v_existing_qty > 0 THEN
    UPDATE public.cart_items
    SET quantity = v_next_qty
    WHERE cart_id = v_cart_id
      AND product_id = p_product_id
      AND COALESCE(variant_id, '00000000-0000-0000-0000-000000000000'::UUID)
        = COALESCE(p_variant_id, '00000000-0000-0000-0000-000000000000'::UUID);
  ELSE
    INSERT INTO public.cart_items (cart_id, product_id, variant_id, quantity)
    VALUES (v_cart_id, p_product_id, p_variant_id, v_next_qty);
  END IF;

  RETURN v_cart_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.create_order_from_cart(
  p_customer_name TEXT,
  p_customer_phone TEXT,
  p_customer_email TEXT,
  p_shipping_address TEXT,
  p_shipping_notes TEXT DEFAULT NULL,
  p_payment_method TEXT DEFAULT 'bank_transfer_manual',
  p_shipping_cost_idr BIGINT DEFAULT 0
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_cart_id UUID;
  v_order_id UUID;
  v_order_number TEXT;
  v_subtotal BIGINT := 0;
  v_total BIGINT := 0;
  v_item RECORD;
  v_unit_price BIGINT;
  v_stock INTEGER;
  v_item_count INTEGER := 0;
BEGIN
  IF v_user_id IS NULL OR NOT public.is_active_member_or_staff() THEN
    RAISE EXCEPTION 'Unauthorized checkout attempt';
  END IF;

  IF p_payment_method NOT IN ('bank_transfer_manual', 'cash_at_club') THEN
    RAISE EXCEPTION 'Metode pembayaran tidak valid';
  END IF;

  SELECT id INTO v_cart_id FROM public.carts WHERE user_id = v_user_id;
  IF v_cart_id IS NULL THEN
    RAISE EXCEPTION 'Keranjang belanja kosong';
  END IF;

  FOR v_item IN
    SELECT
      ci.id AS cart_item_id,
      ci.product_id,
      ci.variant_id,
      ci.quantity,
      p.name AS product_name,
      p.price_idr AS product_price,
      p.stock_quantity AS product_stock,
      p.is_active AS product_active,
      pv.variant_name,
      pv.price_idr AS variant_price,
      pv.stock_quantity AS variant_stock,
      pv.is_active AS variant_active
    FROM public.cart_items ci
    JOIN public.products p ON p.id = ci.product_id
    LEFT JOIN public.product_variants pv ON pv.id = ci.variant_id
    WHERE ci.cart_id = v_cart_id
    FOR UPDATE OF p
  LOOP
    v_item_count := v_item_count + 1;

    IF NOT v_item.product_active THEN
      RAISE EXCEPTION 'Produk % sudah tidak aktif', v_item.product_name;
    END IF;

    IF v_item.variant_id IS NOT NULL THEN
      IF NOT v_item.variant_active THEN
        RAISE EXCEPTION 'Varian % sudah tidak aktif', v_item.variant_name;
      END IF;
      SELECT stock_quantity, price_idr INTO v_stock, v_unit_price
      FROM public.product_variants
      WHERE id = v_item.variant_id
      FOR UPDATE;

      IF v_stock < v_item.quantity THEN
        RAISE EXCEPTION 'Stok tidak mencukupi untuk % (%)', v_item.product_name, v_item.variant_name;
      END IF;

      UPDATE public.product_variants
      SET stock_quantity = stock_quantity - v_item.quantity
      WHERE id = v_item.variant_id;
    ELSE
      v_stock := v_item.product_stock;
      v_unit_price := v_item.product_price;

      IF v_stock < v_item.quantity THEN
        RAISE EXCEPTION 'Stok tidak mencukupi untuk %', v_item.product_name;
      END IF;

      UPDATE public.products
      SET stock_quantity = stock_quantity - v_item.quantity
      WHERE id = v_item.product_id;
    END IF;

    v_subtotal := v_subtotal + (v_unit_price * v_item.quantity);
  END LOOP;

  IF v_item_count = 0 THEN
    RAISE EXCEPTION 'Keranjang belanja kosong';
  END IF;

  v_total := v_subtotal + GREATEST(COALESCE(p_shipping_cost_idr, 0), 0);
  v_order_number := 'ORD-' || TO_CHAR(NOW() AT TIME ZONE 'Asia/Jakarta', 'YYYYMMDD') || '-' ||
                    UPPER(SUBSTRING(REPLACE(gen_random_uuid()::TEXT, '-', '') FROM 1 FOR 6));

  INSERT INTO public.orders (
    order_number,
    user_id,
    customer_name,
    customer_phone,
    customer_email,
    shipping_address,
    shipping_notes,
    subtotal_idr,
    shipping_cost_idr,
    total_idr,
    order_status,
    payment_status,
    payment_method
  )
  VALUES (
    v_order_number,
    v_user_id,
    p_customer_name,
    p_customer_phone,
    p_customer_email,
    p_shipping_address,
    p_shipping_notes,
    v_subtotal,
    GREATEST(COALESCE(p_shipping_cost_idr, 0), 0),
    v_total,
    'pending_payment',
    'unpaid',
    p_payment_method
  )
  RETURNING id INTO v_order_id;

  INSERT INTO public.order_items (
    order_id, product_id, variant_id, product_name, variant_name,
    unit_price_idr, quantity, line_total_idr
  )
  SELECT
    v_order_id,
    ci.product_id,
    ci.variant_id,
    p.name,
    pv.variant_name,
    COALESCE(pv.price_idr, p.price_idr),
    ci.quantity,
    COALESCE(pv.price_idr, p.price_idr) * ci.quantity
  FROM public.cart_items ci
  JOIN public.products p ON p.id = ci.product_id
  LEFT JOIN public.product_variants pv ON pv.id = ci.variant_id
  WHERE ci.cart_id = v_cart_id;

  INSERT INTO public.payments (
    order_id, user_id, amount_idr, payment_method, status
  )
  VALUES (
    v_order_id, v_user_id, v_total, p_payment_method, 'pending'
  );

  INSERT INTO public.activity_logs (
    actor_id, actor_role, action, entity_type, entity_id, details, status_label, status_tone
  )
  VALUES (
    v_user_id,
    public.current_user_role(),
    'ORDER_CREATED',
    'order',
    v_order_id::TEXT,
    jsonb_build_object('athleteName', p_customer_name, 'category', 'Toko Klub', 'result', v_order_number),
    'Menunggu Bayar',
    'yellow'
  );

  DELETE FROM public.cart_items WHERE cart_id = v_cart_id;

  RETURN v_order_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.verify_order_payment(
  p_order_id UUID,
  p_decision TEXT,
  p_notes TEXT DEFAULT NULL
)
RETURNS public.orders
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_order public.orders;
BEGIN
  IF NOT public.is_super_admin() THEN
    RAISE EXCEPTION 'Hanya Super Admin yang dapat memverifikasi pembayaran.';
  END IF;

  IF p_decision NOT IN ('verified', 'rejected') THEN
    RAISE EXCEPTION 'Keputusan verifikasi tidak valid.';
  END IF;

  IF p_decision = 'verified' THEN
    UPDATE public.orders
    SET payment_status = 'verified',
        order_status = 'paid',
        verification_notes = p_notes
    WHERE id = p_order_id
    RETURNING * INTO v_order;

    UPDATE public.payments
    SET status = 'verified',
        verified_by = auth.uid(),
        verified_at = NOW(),
        notes = p_notes
    WHERE order_id = p_order_id;
  ELSE
    UPDATE public.orders
    SET payment_status = 'rejected',
        order_status = 'pending_payment',
        verification_notes = p_notes
    WHERE id = p_order_id
    RETURNING * INTO v_order;

    UPDATE public.payments
    SET status = 'rejected',
        verified_by = auth.uid(),
        verified_at = NOW(),
        notes = p_notes
    WHERE order_id = p_order_id;
  END IF;

  IF v_order.id IS NULL THEN
    RAISE EXCEPTION 'Pesanan tidak ditemukan.';
  END IF;

  RETURN v_order;
END;
$$;

CREATE OR REPLACE FUNCTION public.cancel_order_and_restore_stock(p_order_id UUID)
RETURNS public.orders
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_order public.orders;
  v_item RECORD;
BEGIN
  IF NOT public.is_super_admin() THEN
    RAISE EXCEPTION 'Hanya Super Admin yang dapat membatalkan pesanan dan mengembalikan stok.';
  END IF;

  SELECT * INTO v_order FROM public.orders WHERE id = p_order_id FOR UPDATE;
  IF v_order.id IS NULL THEN
    RAISE EXCEPTION 'Pesanan tidak ditemukan.';
  END IF;

  IF v_order.order_status <> 'cancelled' THEN
    FOR v_item IN SELECT * FROM public.order_items WHERE order_id = p_order_id LOOP
      IF v_item.variant_id IS NOT NULL THEN
        UPDATE public.product_variants
        SET stock_quantity = stock_quantity + v_item.quantity
        WHERE id = v_item.variant_id;
      ELSE
        UPDATE public.products
        SET stock_quantity = stock_quantity + v_item.quantity
        WHERE id = v_item.product_id;
      END IF;
    END LOOP;

    UPDATE public.orders
    SET order_status = 'cancelled'
    WHERE id = p_order_id
    RETURNING * INTO v_order;
  END IF;

  RETURN v_order;
END;
$$;

-- -----------------------------------------------------------------------------
-- 5. ENABLE ROW LEVEL SECURITY ON ALL TABLES
-- -----------------------------------------------------------------------------

ALTER TABLE public.roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.role_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.super_admin_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coach_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.athlete_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coach_athletes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.training_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.training_participants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.latber_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.latber_participants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.competitions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.competition_participants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.scoring_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.scoring_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.scoring_session_participants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.scoring_ends ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.arrow_scores ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.club_contents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.club_gallery ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_variants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.carts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cart_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activity_logs ENABLE ROW LEVEL SECURITY;

-- -----------------------------------------------------------------------------
-- 6. RLS POLICIES (MATCHING ROLE MATRIX STRICTLY)
-- -----------------------------------------------------------------------------

DROP POLICY IF EXISTS "rbac_roles_select" ON public.roles;
CREATE POLICY "rbac_roles_select" ON public.roles FOR SELECT USING (public.is_active_member_or_staff());
DROP POLICY IF EXISTS "rbac_roles_admin" ON public.roles;
CREATE POLICY "rbac_roles_admin" ON public.roles FOR ALL USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());

DROP POLICY IF EXISTS "rbac_permissions_select" ON public.permissions;
CREATE POLICY "rbac_permissions_select" ON public.permissions FOR SELECT USING (public.is_active_member_or_staff());
DROP POLICY IF EXISTS "rbac_permissions_admin" ON public.permissions;
CREATE POLICY "rbac_permissions_admin" ON public.permissions FOR ALL USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());

DROP POLICY IF EXISTS "rbac_role_permissions_select" ON public.role_permissions;
CREATE POLICY "rbac_role_permissions_select" ON public.role_permissions FOR SELECT USING (public.is_active_member_or_staff());
DROP POLICY IF EXISTS "rbac_role_permissions_admin" ON public.role_permissions;
CREATE POLICY "rbac_role_permissions_admin" ON public.role_permissions FOR ALL USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());

DROP POLICY IF EXISTS "profiles_select" ON public.profiles;
CREATE POLICY "profiles_select" ON public.profiles
  FOR SELECT USING (
    public.is_super_admin()
    OR id = auth.uid()
    OR (
      public.is_coach()
      AND EXISTS (
        SELECT 1 FROM public.athlete_profiles ap
        WHERE ap.profile_id = profiles.id
          AND public.coach_owns_athlete(ap.id)
      )
    )
  );

DROP POLICY IF EXISTS "profiles_update_own" ON public.profiles;
CREATE POLICY "profiles_update_own" ON public.profiles
  FOR UPDATE USING (id = auth.uid() OR public.is_super_admin())
  WITH CHECK (
    public.is_super_admin()
    OR (
      id = auth.uid()
      AND primary_role = (SELECT p.primary_role FROM public.profiles p WHERE p.id = auth.uid())
      AND status = (SELECT p.status FROM public.profiles p WHERE p.id = auth.uid())
    )
  );

DROP POLICY IF EXISTS "profiles_admin_insert_delete" ON public.profiles;
CREATE POLICY "profiles_admin_insert_delete" ON public.profiles
  FOR INSERT WITH CHECK (public.is_super_admin());

DROP POLICY IF EXISTS "profiles_admin_delete" ON public.profiles;
CREATE POLICY "profiles_admin_delete" ON public.profiles
  FOR DELETE USING (public.is_super_admin());

DROP POLICY IF EXISTS "user_roles_select" ON public.user_roles;
CREATE POLICY "user_roles_select" ON public.user_roles
  FOR SELECT USING (public.is_super_admin() OR user_id = auth.uid());
DROP POLICY IF EXISTS "user_roles_admin" ON public.user_roles;
CREATE POLICY "user_roles_admin" ON public.user_roles
  FOR ALL USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());

DROP POLICY IF EXISTS "super_admin_profiles_select" ON public.super_admin_profiles;
CREATE POLICY "super_admin_profiles_select" ON public.super_admin_profiles
  FOR SELECT USING (public.is_super_admin() OR profile_id = auth.uid());
DROP POLICY IF EXISTS "super_admin_profiles_admin" ON public.super_admin_profiles;
CREATE POLICY "super_admin_profiles_admin" ON public.super_admin_profiles
  FOR ALL USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());

DROP POLICY IF EXISTS "coach_profiles_select" ON public.coach_profiles;
CREATE POLICY "coach_profiles_select" ON public.coach_profiles
  FOR SELECT USING (public.is_active_member_or_staff());
DROP POLICY IF EXISTS "coach_profiles_admin" ON public.coach_profiles;
CREATE POLICY "coach_profiles_admin" ON public.coach_profiles
  FOR ALL USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());

DROP POLICY IF EXISTS "athlete_profiles_select" ON public.athlete_profiles;
CREATE POLICY "athlete_profiles_select" ON public.athlete_profiles
  FOR SELECT USING (
    public.is_super_admin()
    OR profile_id = auth.uid()
    OR (public.is_coach() AND public.coach_owns_athlete(id))
  );

DROP POLICY IF EXISTS "athlete_profiles_insert" ON public.athlete_profiles;
CREATE POLICY "athlete_profiles_insert" ON public.athlete_profiles
  FOR INSERT WITH CHECK (public.is_super_admin() OR public.is_coach());

DROP POLICY IF EXISTS "athlete_profiles_update" ON public.athlete_profiles;
CREATE POLICY "athlete_profiles_update" ON public.athlete_profiles
  FOR UPDATE USING (
    public.is_super_admin()
    OR profile_id = auth.uid()
    OR (public.is_coach() AND public.coach_owns_athlete(id))
  )
  WITH CHECK (
    public.is_super_admin()
    OR (public.is_coach() AND public.coach_owns_athlete(id))
    OR (
      profile_id = auth.uid()
      AND member_code = (SELECT ap.member_code FROM public.athlete_profiles ap WHERE ap.id = athlete_profiles.id)
      AND membership_status = (SELECT ap.membership_status FROM public.athlete_profiles ap WHERE ap.id = athlete_profiles.id)
    )
  );

DROP POLICY IF EXISTS "athlete_profiles_delete" ON public.athlete_profiles;
CREATE POLICY "athlete_profiles_delete" ON public.athlete_profiles
  FOR DELETE USING (public.is_super_admin());

DROP POLICY IF EXISTS "coach_athletes_select" ON public.coach_athletes;
CREATE POLICY "coach_athletes_select" ON public.coach_athletes
  FOR SELECT USING (
    public.is_super_admin()
    OR EXISTS (SELECT 1 FROM public.coach_profiles cp WHERE cp.id = coach_id AND cp.profile_id = auth.uid())
    OR public.owns_athlete_profile(athlete_id)
  );
DROP POLICY IF EXISTS "coach_athletes_admin" ON public.coach_athletes;
CREATE POLICY "coach_athletes_admin" ON public.coach_athletes
  FOR ALL USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());

DROP POLICY IF EXISTS "training_sessions_select" ON public.training_sessions;
CREATE POLICY "training_sessions_select" ON public.training_sessions
  FOR SELECT USING (public.is_active_member_or_staff());
DROP POLICY IF EXISTS "training_sessions_manage" ON public.training_sessions;
CREATE POLICY "training_sessions_manage" ON public.training_sessions
  FOR INSERT WITH CHECK (public.is_super_admin() OR public.is_coach());
DROP POLICY IF EXISTS "training_sessions_update" ON public.training_sessions;
CREATE POLICY "training_sessions_update" ON public.training_sessions
  FOR UPDATE USING (public.is_super_admin() OR public.is_coach());
DROP POLICY IF EXISTS "training_sessions_delete" ON public.training_sessions;
CREATE POLICY "training_sessions_delete" ON public.training_sessions
  FOR DELETE USING (public.is_super_admin());

DROP POLICY IF EXISTS "training_participants_select" ON public.training_participants;
CREATE POLICY "training_participants_select" ON public.training_participants
  FOR SELECT USING (
    public.is_super_admin()
    OR public.is_coach()
    OR public.owns_athlete_profile(athlete_id)
  );
DROP POLICY IF EXISTS "training_participants_manage" ON public.training_participants;
CREATE POLICY "training_participants_manage" ON public.training_participants
  FOR ALL USING (public.is_super_admin() OR public.is_coach())
  WITH CHECK (public.is_super_admin() OR public.is_coach());

DROP POLICY IF EXISTS "latber_events_select" ON public.latber_events;
CREATE POLICY "latber_events_select" ON public.latber_events
  FOR SELECT USING (public.is_active_member_or_staff());
DROP POLICY IF EXISTS "latber_events_manage" ON public.latber_events;
CREATE POLICY "latber_events_manage" ON public.latber_events
  FOR ALL USING (public.is_super_admin() OR public.is_coach())
  WITH CHECK (public.is_super_admin() OR public.is_coach());

DROP POLICY IF EXISTS "latber_participants_select" ON public.latber_participants;
CREATE POLICY "latber_participants_select" ON public.latber_participants
  FOR SELECT USING (public.is_active_member_or_staff());
DROP POLICY IF EXISTS "latber_participants_manage" ON public.latber_participants;
CREATE POLICY "latber_participants_manage" ON public.latber_participants
  FOR ALL USING (public.is_super_admin() OR public.is_coach())
  WITH CHECK (public.is_super_admin() OR public.is_coach());

DROP POLICY IF EXISTS "competitions_select" ON public.competitions;
CREATE POLICY "competitions_select" ON public.competitions
  FOR SELECT USING (public.is_active_member_or_staff());
DROP POLICY IF EXISTS "competitions_insert_update" ON public.competitions;
CREATE POLICY "competitions_insert_update" ON public.competitions
  FOR INSERT WITH CHECK (public.is_super_admin() OR public.is_coach());
DROP POLICY IF EXISTS "competitions_update" ON public.competitions;
CREATE POLICY "competitions_update" ON public.competitions
  FOR UPDATE USING (public.is_super_admin() OR public.is_coach());
DROP POLICY IF EXISTS "competitions_delete" ON public.competitions;
CREATE POLICY "competitions_delete" ON public.competitions
  FOR DELETE USING (public.is_super_admin());

DROP POLICY IF EXISTS "competition_participants_select" ON public.competition_participants;
CREATE POLICY "competition_participants_select" ON public.competition_participants
  FOR SELECT USING (public.is_active_member_or_staff());
DROP POLICY IF EXISTS "competition_participants_manage" ON public.competition_participants;
CREATE POLICY "competition_participants_manage" ON public.competition_participants
  FOR ALL USING (public.is_super_admin() OR public.is_coach())
  WITH CHECK (public.is_super_admin() OR public.is_coach());

DROP POLICY IF EXISTS "scoring_rules_select" ON public.scoring_rules;
CREATE POLICY "scoring_rules_select" ON public.scoring_rules
  FOR SELECT USING (public.is_active_member_or_staff());
DROP POLICY IF EXISTS "scoring_rules_admin" ON public.scoring_rules;
CREATE POLICY "scoring_rules_admin" ON public.scoring_rules
  FOR ALL USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());

DROP POLICY IF EXISTS "scoring_sessions_select" ON public.scoring_sessions;
CREATE POLICY "scoring_sessions_select" ON public.scoring_sessions
  FOR SELECT USING (
    public.is_super_admin()
    OR recorded_by = auth.uid()
    OR (athlete_id IS NOT NULL AND public.owns_athlete_profile(athlete_id))
    OR (public.is_coach() AND athlete_id IS NOT NULL AND public.coach_owns_athlete(athlete_id))
    OR (public.is_active_member_or_staff() AND competition_id IS NOT NULL)
  );

DROP POLICY IF EXISTS "scoring_sessions_insert" ON public.scoring_sessions;
CREATE POLICY "scoring_sessions_insert" ON public.scoring_sessions
  FOR INSERT WITH CHECK (
    public.is_super_admin()
    OR (public.is_coach() AND (recorded_by = auth.uid() OR (athlete_id IS NOT NULL AND public.coach_owns_athlete(athlete_id))))
    OR (public.is_active_member_or_staff() AND recorded_by = auth.uid() AND (athlete_id IS NULL OR public.owns_athlete_profile(athlete_id)))
  );

DROP POLICY IF EXISTS "scoring_sessions_update" ON public.scoring_sessions;
CREATE POLICY "scoring_sessions_update" ON public.scoring_sessions
  FOR UPDATE
  USING (
    public.is_super_admin()
    OR (public.is_coach() AND (recorded_by = auth.uid() OR (athlete_id IS NOT NULL AND public.coach_owns_athlete(athlete_id))))
    OR (public.is_active_member_or_staff() AND ((athlete_id IS NOT NULL AND public.owns_athlete_profile(athlete_id)) OR (athlete_id IS NULL AND recorded_by = auth.uid())) AND status = 'in_progress')
  )
  WITH CHECK (
    public.is_super_admin()
    OR (public.is_coach() AND (recorded_by = auth.uid() OR (athlete_id IS NOT NULL AND public.coach_owns_athlete(athlete_id))))
    OR (public.is_active_member_or_staff() AND ((athlete_id IS NOT NULL AND public.owns_athlete_profile(athlete_id)) OR (athlete_id IS NULL AND recorded_by = auth.uid())) AND status IN ('in_progress', 'completed', 'cancelled'))
  );

DROP POLICY IF EXISTS "scoring_sessions_delete" ON public.scoring_sessions;
CREATE POLICY "scoring_sessions_delete" ON public.scoring_sessions
  FOR DELETE USING (public.is_super_admin());

DROP POLICY IF EXISTS "scoring_session_participants_select" ON public.scoring_session_participants;
CREATE POLICY "scoring_session_participants_select" ON public.scoring_session_participants
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.scoring_sessions ss
      WHERE ss.id = scoring_session_id
        AND (
          public.is_super_admin()
          OR ss.recorded_by = auth.uid()
          OR (ss.athlete_id IS NOT NULL AND public.owns_athlete_profile(ss.athlete_id))
          OR (public.is_coach() AND ss.athlete_id IS NOT NULL AND public.coach_owns_athlete(ss.athlete_id))
          OR (public.is_active_member_or_staff() AND ss.competition_id IS NOT NULL)
        )
    )
  );

DROP POLICY IF EXISTS "scoring_session_participants_manage" ON public.scoring_session_participants;
CREATE POLICY "scoring_session_participants_manage" ON public.scoring_session_participants
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.scoring_sessions ss
      WHERE ss.id = scoring_session_id
        AND (
          public.is_super_admin()
          OR (public.is_coach() AND (ss.recorded_by = auth.uid() OR (ss.athlete_id IS NOT NULL AND public.coach_owns_athlete(ss.athlete_id))))
          OR (public.is_active_member_or_staff() AND ((ss.athlete_id IS NOT NULL AND public.owns_athlete_profile(ss.athlete_id)) OR (ss.athlete_id IS NULL AND ss.recorded_by = auth.uid())) AND ss.status = 'in_progress')
        )
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.scoring_sessions ss
      WHERE ss.id = scoring_session_id
        AND (
          public.is_super_admin()
          OR (public.is_coach() AND (ss.recorded_by = auth.uid() OR (ss.athlete_id IS NOT NULL AND public.coach_owns_athlete(ss.athlete_id))))
          OR (public.is_active_member_or_staff() AND ((ss.athlete_id IS NOT NULL AND public.owns_athlete_profile(ss.athlete_id)) OR (ss.athlete_id IS NULL AND ss.recorded_by = auth.uid())) AND ss.status = 'in_progress')
        )
    )
  );

DROP POLICY IF EXISTS "scoring_ends_select" ON public.scoring_ends;
CREATE POLICY "scoring_ends_select" ON public.scoring_ends
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.scoring_sessions ss
      WHERE ss.id = scoring_session_id
        AND (
          public.is_super_admin()
          OR ss.recorded_by = auth.uid()
          OR (ss.athlete_id IS NOT NULL AND public.owns_athlete_profile(ss.athlete_id))
          OR (public.is_coach() AND ss.athlete_id IS NOT NULL AND public.coach_owns_athlete(ss.athlete_id))
          OR (public.is_active_member_or_staff() AND ss.competition_id IS NOT NULL)
        )
    )
  );

DROP POLICY IF EXISTS "scoring_ends_manage" ON public.scoring_ends;
CREATE POLICY "scoring_ends_manage" ON public.scoring_ends
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.scoring_sessions ss
      WHERE ss.id = scoring_session_id
        AND (
          public.is_super_admin()
          OR (public.is_coach() AND (ss.recorded_by = auth.uid() OR (ss.athlete_id IS NOT NULL AND public.coach_owns_athlete(ss.athlete_id))))
          OR (public.is_active_member_or_staff() AND ((ss.athlete_id IS NOT NULL AND public.owns_athlete_profile(ss.athlete_id)) OR (ss.athlete_id IS NULL AND ss.recorded_by = auth.uid())) AND ss.status = 'in_progress')
        )
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.scoring_sessions ss
      WHERE ss.id = scoring_session_id
        AND (
          public.is_super_admin()
          OR (public.is_coach() AND (ss.recorded_by = auth.uid() OR (ss.athlete_id IS NOT NULL AND public.coach_owns_athlete(ss.athlete_id))))
          OR (public.is_active_member_or_staff() AND ((ss.athlete_id IS NOT NULL AND public.owns_athlete_profile(ss.athlete_id)) OR (ss.athlete_id IS NULL AND ss.recorded_by = auth.uid())) AND ss.status = 'in_progress')
        )
    )
  );

DROP POLICY IF EXISTS "arrow_scores_select" ON public.arrow_scores;
CREATE POLICY "arrow_scores_select" ON public.arrow_scores
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.scoring_sessions ss
      WHERE ss.id = scoring_session_id
        AND (
          public.is_super_admin()
          OR ss.recorded_by = auth.uid()
          OR (ss.athlete_id IS NOT NULL AND public.owns_athlete_profile(ss.athlete_id))
          OR (public.is_coach() AND ss.athlete_id IS NOT NULL AND public.coach_owns_athlete(ss.athlete_id))
          OR (public.is_active_member_or_staff() AND ss.competition_id IS NOT NULL)
        )
    )
  );

DROP POLICY IF EXISTS "arrow_scores_manage" ON public.arrow_scores;
CREATE POLICY "arrow_scores_manage" ON public.arrow_scores
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.scoring_sessions ss
      WHERE ss.id = scoring_session_id
        AND (
          public.is_super_admin()
          OR (public.is_coach() AND (ss.recorded_by = auth.uid() OR (ss.athlete_id IS NOT NULL AND public.coach_owns_athlete(ss.athlete_id))))
          OR (public.is_active_member_or_staff() AND ((ss.athlete_id IS NOT NULL AND public.owns_athlete_profile(ss.athlete_id)) OR (ss.athlete_id IS NULL AND ss.recorded_by = auth.uid())) AND ss.status = 'in_progress')
        )
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.scoring_sessions ss
      WHERE ss.id = scoring_session_id
        AND (
          public.is_super_admin()
          OR (public.is_coach() AND (ss.recorded_by = auth.uid() OR (ss.athlete_id IS NOT NULL AND public.coach_owns_athlete(ss.athlete_id))))
          OR (public.is_active_member_or_staff() AND ((ss.athlete_id IS NOT NULL AND public.owns_athlete_profile(ss.athlete_id)) OR (ss.athlete_id IS NULL AND ss.recorded_by = auth.uid())) AND ss.status = 'in_progress')
        )
    )
  );

DROP POLICY IF EXISTS "club_contents_public_read" ON public.club_contents;
CREATE POLICY "club_contents_public_read" ON public.club_contents
  FOR SELECT USING (status = 'published' OR public.is_super_admin() OR public.is_coach());
DROP POLICY IF EXISTS "club_contents_manage" ON public.club_contents;
CREATE POLICY "club_contents_manage" ON public.club_contents
  FOR ALL USING (
    public.is_super_admin()
    OR (public.is_coach() AND content_type IN ('news', 'announcement', 'event', 'achievement'))
  )
  WITH CHECK (
    public.is_super_admin()
    OR (public.is_coach() AND content_type IN ('news', 'announcement', 'event', 'achievement'))
  );

DROP POLICY IF EXISTS "club_gallery_public_read" ON public.club_gallery;
CREATE POLICY "club_gallery_public_read" ON public.club_gallery
  FOR SELECT USING (status = 'published' OR public.is_super_admin() OR public.is_coach());
DROP POLICY IF EXISTS "club_gallery_manage" ON public.club_gallery;
CREATE POLICY "club_gallery_manage" ON public.club_gallery
  FOR ALL USING (public.is_super_admin() OR public.is_coach())
  WITH CHECK (public.is_super_admin() OR public.is_coach());

DROP POLICY IF EXISTS "product_categories_select" ON public.product_categories;
CREATE POLICY "product_categories_select" ON public.product_categories
  FOR SELECT USING (public.is_active_member_or_staff());
DROP POLICY IF EXISTS "product_categories_admin" ON public.product_categories;
CREATE POLICY "product_categories_admin" ON public.product_categories
  FOR ALL USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());

DROP POLICY IF EXISTS "products_select" ON public.products;
CREATE POLICY "products_select" ON public.products
  FOR SELECT USING (
    public.is_super_admin()
    OR (public.is_active_member_or_staff() AND is_active = TRUE)
  );
DROP POLICY IF EXISTS "products_admin" ON public.products;
CREATE POLICY "products_admin" ON public.products
  FOR ALL USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());

DROP POLICY IF EXISTS "product_variants_select" ON public.product_variants;
CREATE POLICY "product_variants_select" ON public.product_variants
  FOR SELECT USING (
    public.is_super_admin()
    OR (public.is_active_member_or_staff() AND is_active = TRUE)
  );
DROP POLICY IF EXISTS "product_variants_admin" ON public.product_variants;
CREATE POLICY "product_variants_admin" ON public.product_variants
  FOR ALL USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());

DROP POLICY IF EXISTS "carts_own" ON public.carts;
CREATE POLICY "carts_own" ON public.carts
  FOR ALL USING (public.is_active_member_or_staff() AND user_id = auth.uid())
  WITH CHECK (public.is_active_member_or_staff() AND user_id = auth.uid());

DROP POLICY IF EXISTS "cart_items_own" ON public.cart_items;
CREATE POLICY "cart_items_own" ON public.cart_items
  FOR ALL USING (
    EXISTS (SELECT 1 FROM public.carts c WHERE c.id = cart_id AND c.user_id = auth.uid())
  )
  WITH CHECK (
    EXISTS (SELECT 1 FROM public.carts c WHERE c.id = cart_id AND c.user_id = auth.uid())
  );

DROP POLICY IF EXISTS "orders_select" ON public.orders;
CREATE POLICY "orders_select" ON public.orders
  FOR SELECT USING (public.is_super_admin() OR (public.is_active_member_or_staff() AND user_id = auth.uid()));
DROP POLICY IF EXISTS "orders_owner_submit_proof" ON public.orders;
CREATE POLICY "orders_owner_submit_proof" ON public.orders
  FOR UPDATE
  USING (public.is_active_member_or_staff() AND user_id = auth.uid() AND payment_status IN ('unpaid', 'rejected'))
  WITH CHECK (user_id = auth.uid() AND order_status = 'awaiting_verification' AND payment_status = 'pending_verification');
DROP POLICY IF EXISTS "orders_admin_manage" ON public.orders;
CREATE POLICY "orders_admin_manage" ON public.orders
  FOR ALL USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());

DROP POLICY IF EXISTS "order_items_select" ON public.order_items;
CREATE POLICY "order_items_select" ON public.order_items
  FOR SELECT USING (
    public.is_super_admin()
    OR EXISTS (SELECT 1 FROM public.orders o WHERE o.id = order_id AND o.user_id = auth.uid())
  );
DROP POLICY IF EXISTS "order_items_admin" ON public.order_items;
CREATE POLICY "order_items_admin" ON public.order_items
  FOR ALL USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());

DROP POLICY IF EXISTS "payments_select" ON public.payments;
CREATE POLICY "payments_select" ON public.payments
  FOR SELECT USING (public.is_super_admin() OR (public.is_active_member_or_staff() AND user_id = auth.uid()));
DROP POLICY IF EXISTS "payments_owner_submit_proof" ON public.payments;
CREATE POLICY "payments_owner_submit_proof" ON public.payments
  FOR UPDATE USING (user_id = auth.uid() AND status IN ('pending', 'rejected'))
  WITH CHECK (user_id = auth.uid() AND status IN ('pending', 'pending_verification'));
DROP POLICY IF EXISTS "payments_admin" ON public.payments;
CREATE POLICY "payments_admin" ON public.payments
  FOR ALL USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());

DROP POLICY IF EXISTS "activity_logs_admin_select" ON public.activity_logs;
CREATE POLICY "activity_logs_admin_select" ON public.activity_logs
  FOR SELECT USING (public.is_super_admin());
DROP POLICY IF EXISTS "activity_logs_insert_auth" ON public.activity_logs;
CREATE POLICY "activity_logs_insert_auth" ON public.activity_logs
  FOR INSERT WITH CHECK (public.is_active_member_or_staff());

-- -----------------------------------------------------------------------------
-- 7. SUPABASE STORAGE BUCKETS & ACCESS POLICIES
-- -----------------------------------------------------------------------------

INSERT INTO storage.buckets (id, name, public)
VALUES
  ('avatars', 'avatars', TRUE),
  ('gallery', 'gallery', TRUE),
  ('products', 'products', TRUE),
  ('payment-proofs', 'payment-proofs', FALSE)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "ptm_public_read_assets" ON storage.objects;
CREATE POLICY "ptm_public_read_assets" ON storage.objects
  FOR SELECT USING (bucket_id IN ('avatars', 'gallery', 'products'));

DROP POLICY IF EXISTS "ptm_admin_manage_assets" ON storage.objects;
CREATE POLICY "ptm_admin_manage_assets" ON storage.objects
  FOR ALL USING (bucket_id IN ('avatars', 'gallery', 'products') AND public.is_super_admin())
  WITH CHECK (bucket_id IN ('avatars', 'gallery', 'products') AND public.is_super_admin());

DROP POLICY IF EXISTS "ptm_user_upload_own_avatar" ON storage.objects;
CREATE POLICY "ptm_user_upload_own_avatar" ON storage.objects
  FOR INSERT WITH CHECK (
    bucket_id = 'avatars'
    AND public.is_active_member_or_staff()
    AND (storage.foldername(name))[1] = auth.uid()::TEXT
  );

DROP POLICY IF EXISTS "ptm_payment_proof_owner_or_admin" ON storage.objects;
CREATE POLICY "ptm_payment_proof_owner_or_admin" ON storage.objects
  FOR SELECT USING (
    bucket_id = 'payment-proofs'
    AND (public.is_super_admin() OR (storage.foldername(name))[1] = auth.uid()::TEXT)
  );

DROP POLICY IF EXISTS "ptm_payment_proof_upload" ON storage.objects;
CREATE POLICY "ptm_payment_proof_upload" ON storage.objects
  FOR INSERT WITH CHECK (
    bucket_id = 'payment-proofs'
    AND public.is_active_member_or_staff()
    AND (storage.foldername(name))[1] = auth.uid()::TEXT
  );

-- =============================================================================
-- PesanTrendManah â€” Initial Seed Data (001_dev_seed.sql)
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
    'Olympic Recurve Â· 30m (5 Rambahan x 3 Panah)',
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
    'Lapangan Utama & Indoor PesanTrendManah â€” Bandung, Indonesia.',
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
    ('busur', 'BUSUR', 'Recurve Start 24', 'recurve-start-24', 'PTM-BOW-024', 'Kidal / Kanan Â· 20â€“24 lbs', 'Busur recurve seimbang untuk atlet pemula hingga menengah dengan riser ringan dan tarikan halus.', 1450000, 10, '/images/figma/product-recurve-start-24.png', TRUE),
    ('anak-panah', 'ANAK PANAH', 'Arrow Carbon 600', 'arrow-carbon-600', 'PTM-ARW-600', 'Spine 600 Â· Set 6', 'Set 6 anak panah karbon spine 600 dengan kelurusan presisi untuk latihan jarak 30mâ€“50m.', 780000, 16, '/images/figma/product-arrow-carbon-600.png', TRUE),
    ('aksesori', 'AKSESORI', 'Quiver Field Pro', 'quiver-field-pro', 'PTM-QVR-001', 'Hitam / Olive', 'Quiver pinggang lapangan berbahan kanvas tahan cuaca dengan pembagi tabung anak panah.', 325000, 2, '/images/figma/product-quiver-field-pro.png', TRUE),
    ('busur', 'BUSUR', 'Barebow Core 25', 'barebow-core-25', 'PTM-BOW-025', 'Kanan Â· Riser 25 inci', 'Riser CNC aluminium 25 inci khusus divisi Barebow dengan keseimbangan bobot bawah.', 1850000, 7, '/images/figma/product-barebow-core-25.png', FALSE),
    ('anak-panah', 'ANAK PANAH', 'Arrow Practice 800', 'arrow-practice-800', 'PTM-ARW-800', 'Spine 800 Â· Set 6', 'Anak panah latihan harian spine 800 dengan vane hijau terang agar mudah ditemukan di lapangan.', 420000, 24, '/images/figma/product-arrow-practice-800.png', FALSE),
    ('aksesori', 'AKSESORI', 'Arm Guard Flex', 'arm-guard-flex', 'PTM-ARM-001', 'Hitam Â· S / M / L', 'Pelindung lengan ergonomis dengan ventilasi udara dan tali velcro yang nyaman dipakai lama.', 125000, 18, '/images/figma/product-arm-guard-flex.png', FALSE)
) AS p(cat_slug, category_label, name, slug, sku, subtitle, description, price_idr, stock_quantity, image_url, is_featured)
JOIN public.product_categories c ON c.slug = p.cat_slug
ON CONFLICT (slug) DO UPDATE
SET category_label = EXCLUDED.category_label,
    subtitle = EXCLUDED.subtitle,
    price_idr = EXCLUDED.price_idr,
    image_url = EXCLUDED.image_url,
    is_featured = EXCLUDED.is_featured;


-- =============================================================================
-- BACKFILL OTOMATIS AKUN TERDAFTAR KE TABEL ROLE MASING-MASING
-- Menjamin seluruh akun lama maupun baru di auth.users / profiles langsung masuk ke:
--   - public.super_admin_profiles (Super Admin)
--   - public.coach_profiles       (Pelatih)
--   - public.athlete_profiles     (Anggota)
-- =============================================================================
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

-- Picu sinkronisasi trigger pada semua akun yang sudah ada agar tabel role-nya terisi penuh
UPDATE public.profiles
SET full_name = full_name;


-- =============================================================================
-- HELPER BOOTSTRAP SUPER ADMIN (HANYA BISA DIJALANKAN DARI SUPABASE SQL EDITOR)
-- Fungsi ini di-REVOKE dari PUBLIC, anon, dan authenticated demi keamanan.
-- =============================================================================
CREATE OR REPLACE FUNCTION public.bootstrap_set_user_role(
  p_email TEXT,
  p_role TEXT DEFAULT 'super_admin'
)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $fn$
DECLARE
  v_user_id UUID;
BEGIN
  IF p_role NOT IN ('super_admin', 'coach', 'member') THEN
    RAISE EXCEPTION 'Role tidak valid: %', p_role;
  END IF;

  SELECT id INTO v_user_id FROM public.profiles WHERE LOWER(email) = LOWER(TRIM(p_email)) LIMIT 1;
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Pengguna dengan email % belum terdaftar di auth.users / profiles.', p_email;
  END IF;

  -- Trigger trg_profiles_sync_role_tables otomatis memindahkan & mengisi tabel role-spesifik
  -- (super_admin_profiles / coach_profiles / athlete_profiles) + user_roles.
  UPDATE public.profiles
  SET primary_role = p_role,
      status = 'active'
  WHERE id = v_user_id;

  RETURN format('Berhasil menetapkan %s sebagai %s dan menyinkronkan ke tabel role-nya.', p_email, p_role);
END;
$fn$;

-- =============================================================================
-- 8. POSTGRES SCHEMA & TABLE GRANTS (WAJIB UNTUK SUPABASE + RLS)
-- =============================================================================
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;

-- Guest (anon) tidak diberi akses tabel langsung; hanya via RPC publik aman
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon;
GRANT EXECUTE ON FUNCTION public.get_public_home_showcase() TO anon;

-- User login (authenticated) melewati GRANT agar RLS yang menyaring akses per baris
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO authenticated;

-- Backend admin (service_role)
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO service_role;
GRANT ALL PRIVILEGES ON ALL FUNCTIONS IN SCHEMA public TO service_role;

-- Supabase Auth trigger role (supabase_auth_admin)
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'supabase_auth_admin') THEN
    GRANT USAGE ON SCHEMA public TO supabase_auth_admin;
    GRANT EXECUTE ON FUNCTION public.handle_new_user() TO supabase_auth_admin;
    GRANT EXECUTE ON FUNCTION public.sync_profile_to_role_table() TO supabase_auth_admin;
  END IF;
END $$;

ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  GRANT USAGE, SELECT ON SEQUENCES TO authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  GRANT ALL PRIVILEGES ON TABLES TO service_role;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  GRANT ALL PRIVILEGES ON SEQUENCES TO service_role;

REVOKE ALL ON FUNCTION public.bootstrap_set_user_role(TEXT, TEXT) FROM PUBLIC, anon, authenticated, service_role;

-- Contoh pemakaian setelah mendaftar/membuat akun di Supabase Auth:
-- SELECT public.bootstrap_set_user_role('admin@pesantrendmanah.id', 'super_admin');
-- SELECT public.bootstrap_set_user_role('pelatih@pesantrendmanah.id', 'coach');
