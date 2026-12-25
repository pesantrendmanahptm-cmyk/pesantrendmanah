-- =============================================================================
-- PesanTrendManah — Migration 007: Akun Tamu Terdaftar, Paket Klub, Verifikasi Anggota & Sosmed
-- Target: Supabase PostgreSQL 15+ (Aman dijalankan ulang / idempoten)
-- =============================================================================

-- 1. Izinkan role 'guest' pada public.profiles.primary_role & jadikan default 'guest'
ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_primary_role_check;
ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_primary_role_check
  CHECK (primary_role IN ('super_admin', 'coach', 'member', 'guest'));

ALTER TABLE public.profiles
  ALTER COLUMN primary_role SET DEFAULT 'guest';

INSERT INTO public.roles (code, name, description)
VALUES (
  'guest',
  'Tamu',
  'Akun tamu terdaftar untuk akses umum, skoring uji coba, toko klub, dan pengajuan menjadi anggota.'
)
ON CONFLICT (code) DO UPDATE
SET name = EXCLUDED.name,
    description = EXCLUDED.description;

-- 2. Tabel Paket Pendaftaran Klub (dapat diedit / ditambah oleh Super Admin)
CREATE TABLE IF NOT EXISTS public.membership_packages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  tagline TEXT,
  price_label TEXT NOT NULL DEFAULT 'Konsultasi via WhatsApp Admin',
  benefits JSONB NOT NULL DEFAULT '[]'::JSONB,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS trg_membership_packages_updated_at ON public.membership_packages;
CREATE TRIGGER trg_membership_packages_updated_at
  BEFORE UPDATE ON public.membership_packages
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- 3. Tabel Pengajuan Keanggotaan Klub (Tamu -> Verifikasi Super Admin -> Anggota)
CREATE TABLE IF NOT EXISTS public.membership_applications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  package_id UUID REFERENCES public.membership_packages(id) ON DELETE SET NULL,
  package_name TEXT NOT NULL,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT NOT NULL,
  address TEXT NOT NULL,
  age_years INTEGER NOT NULL CHECK (age_years BETWEEN 4 AND 100),
  date_of_birth DATE,
  school_origin TEXT NOT NULL,
  gender TEXT CHECK (gender IN ('male', 'female')),
  preferred_discipline TEXT NOT NULL DEFAULT 'Barebow Standart'
    CHECK (preferred_discipline IN ('Barebow Standart', 'Barebow Tradisi', 'Horsebow', 'Jemparingan', 'Busur Perpani')),
  notes TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  admin_notes TEXT,
  reviewed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_membership_app_user ON public.membership_applications(user_id);
CREATE INDEX IF NOT EXISTS idx_membership_app_status ON public.membership_applications(status);
CREATE UNIQUE INDEX IF NOT EXISTS uq_membership_app_pending_user
  ON public.membership_applications(user_id)
  WHERE status = 'pending';

DROP TRIGGER IF EXISTS trg_membership_applications_updated_at ON public.membership_applications;
CREATE TRIGGER trg_membership_applications_updated_at
  BEFORE UPDATE ON public.membership_applications
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- 4. Tambah kolom asal sekolah, usia & paket pada athlete_profiles
ALTER TABLE public.athlete_profiles ADD COLUMN IF NOT EXISTS school_origin TEXT;
ALTER TABLE public.athlete_profiles ADD COLUMN IF NOT EXISTS age_years INTEGER;
ALTER TABLE public.athlete_profiles
  ADD COLUMN IF NOT EXISTS registration_package_id UUID REFERENCES public.membership_packages(id) ON DELETE SET NULL;

-- 5. Pisahkan ruang lingkup skor Tamu (guest_trial) vs Anggota Klub (club)
ALTER TABLE public.scoring_sessions
  ADD COLUMN IF NOT EXISTS account_scope TEXT NOT NULL DEFAULT 'club';

ALTER TABLE public.scoring_sessions DROP CONSTRAINT IF EXISTS scoring_sessions_account_scope_check;
ALTER TABLE public.scoring_sessions
  ADD CONSTRAINT scoring_sessions_account_scope_check
  CHECK (account_scope IN ('club', 'guest_trial'));

CREATE INDEX IF NOT EXISTS idx_scoring_sessions_scope ON public.scoring_sessions(account_scope);

-- 6. Helper fungsi RLS: bedakan staf/anggota klub vs semua user login aktif (termasuk tamu terdaftar)
CREATE OR REPLACE FUNCTION public.is_active_registered_user()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT auth.uid() IS NOT NULL
    AND public.current_user_role() IN ('super_admin', 'coach', 'member', 'guest');
$$;

CREATE OR REPLACE FUNCTION public.is_active_guest()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT auth.uid() IS NOT NULL AND public.current_user_role() = 'guest';
$$;

-- 7. Perbarui sync role & pendaftaran user baru agar default = 'guest'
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

  ELSIF NEW.primary_role = 'guest' THEN
    DELETE FROM public.super_admin_profiles WHERE profile_id = NEW.id;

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

  -- Pendaftaran publik standar wajib masuk sebagai 'guest' (Tamu) dahulu.
  -- Hanya pembuatan user via Super Admin server-side yang menetapkan initial_role lain.
  v_initial_role := COALESCE(NULLIF(TRIM(NEW.raw_app_meta_data ->> 'initial_role'), ''), 'guest');
  IF v_initial_role NOT IN ('super_admin', 'coach', 'member', 'guest') THEN
    v_initial_role := 'guest';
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

-- 8. Pastikan get_public_home_showcase hanya menampilkan skor resmi klub (account_scope = 'club')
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
      AND ss.account_scope = 'club'
      AND ss.athlete_id IS NOT NULL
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

-- 9. Perbarui fungsi E-Commerce RPC agar Tamu Terdaftar juga dapat berbelanja dengan aman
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
  IF v_user_id IS NULL OR NOT public.is_active_registered_user() THEN
    RAISE EXCEPTION 'Autentikasi aktif diperlukan untuk mengelola keranjang.';
  END IF;

  IF p_quantity IS NULL THEN
    RAISE EXCEPTION 'Jumlah produk tidak valid.';
  END IF;

  SELECT id, name, stock_quantity, is_active
  INTO v_product
  FROM public.products
  WHERE id = p_product_id;

  IF NOT FOUND OR v_product.id IS NULL OR NOT v_product.is_active THEN
    RAISE EXCEPTION 'Produk tidak ditemukan atau sudah dinonaktifkan.';
  END IF;

  IF p_variant_id IS NOT NULL THEN
    SELECT id, stock_quantity, is_active
    INTO v_variant
    FROM public.product_variants
    WHERE id = p_variant_id AND product_id = p_product_id;

    IF NOT FOUND OR v_variant.id IS NULL OR NOT v_variant.is_active THEN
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

  SELECT COALESCE(
    (
      SELECT quantity
      FROM public.cart_items
      WHERE cart_id = v_cart_id
        AND product_id = p_product_id
        AND COALESCE(variant_id, '00000000-0000-0000-0000-000000000000'::UUID)
          = COALESCE(p_variant_id, '00000000-0000-0000-0000-000000000000'::UUID)
      LIMIT 1
    ),
    0
  )
  INTO v_existing_qty;
  v_existing_qty := COALESCE(v_existing_qty, 0);

  IF COALESCE(p_mode, 'increment') = 'set' THEN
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
  IF v_user_id IS NULL OR NOT public.is_active_registered_user() THEN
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

-- 10. RLS untuk tabel baru & penyesuaian akses Tamu Terdaftar (tanpa data internal atlet)
ALTER TABLE public.membership_packages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.membership_applications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "membership_packages_select" ON public.membership_packages;
CREATE POLICY "membership_packages_select" ON public.membership_packages
  FOR SELECT USING (
    public.is_super_admin()
    OR (public.is_active_registered_user() AND is_active = TRUE)
  );

DROP POLICY IF EXISTS "membership_packages_admin" ON public.membership_packages;
CREATE POLICY "membership_packages_admin" ON public.membership_packages
  FOR ALL USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());

DROP POLICY IF EXISTS "membership_applications_select" ON public.membership_applications;
CREATE POLICY "membership_applications_select" ON public.membership_applications
  FOR SELECT USING (
    public.is_super_admin() OR user_id = auth.uid()
  );

DROP POLICY IF EXISTS "membership_applications_insert" ON public.membership_applications;
CREATE POLICY "membership_applications_insert" ON public.membership_applications
  FOR INSERT WITH CHECK (
    public.is_active_registered_user()
    AND user_id = auth.uid()
    AND status = 'pending'
    AND reviewed_by IS NULL
    AND reviewed_at IS NULL
  );

DROP POLICY IF EXISTS "membership_applications_update_own" ON public.membership_applications;
CREATE POLICY "membership_applications_update_own" ON public.membership_applications
  FOR UPDATE
  USING (
    public.is_super_admin()
    OR (user_id = auth.uid() AND status IN ('pending', 'rejected'))
  )
  WITH CHECK (
    public.is_super_admin()
    OR (
      user_id = auth.uid()
      AND status = 'pending'
      AND reviewed_by IS NULL
      AND reviewed_at IS NULL
    )
  );

DROP POLICY IF EXISTS "membership_applications_admin" ON public.membership_applications;
CREATE POLICY "membership_applications_admin" ON public.membership_applications
  FOR ALL USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());

-- Pembaruan policy membaca jadwal umum (tanpa membocorkan daftar peserta anggota)
DROP POLICY IF EXISTS "training_sessions_select" ON public.training_sessions;
CREATE POLICY "training_sessions_select" ON public.training_sessions
  FOR SELECT USING (public.is_active_registered_user());

DROP POLICY IF EXISTS "latber_events_select" ON public.latber_events;
CREATE POLICY "latber_events_select" ON public.latber_events
  FOR SELECT USING (public.is_active_registered_user());

DROP POLICY IF EXISTS "competitions_select" ON public.competitions;
CREATE POLICY "competitions_select" ON public.competitions
  FOR SELECT USING (public.is_active_registered_user());

DROP POLICY IF EXISTS "scoring_rules_select" ON public.scoring_rules;
CREATE POLICY "scoring_rules_select" ON public.scoring_rules
  FOR SELECT USING (public.is_active_registered_user());

-- Scoring untuk Tamu Terdaftar: hanya sesi guest_trial milik sendiri (athlete_id IS NULL)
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
    OR (public.is_active_guest() AND recorded_by = auth.uid() AND athlete_id IS NULL AND competition_id IS NULL AND training_session_id IS NULL AND latber_event_id IS NULL AND account_scope = 'guest_trial')
  );

DROP POLICY IF EXISTS "scoring_sessions_update" ON public.scoring_sessions;
CREATE POLICY "scoring_sessions_update" ON public.scoring_sessions
  FOR UPDATE
  USING (
    public.is_super_admin()
    OR (public.is_coach() AND (recorded_by = auth.uid() OR (athlete_id IS NOT NULL AND public.coach_owns_athlete(athlete_id))))
    OR (public.is_active_member_or_staff() AND ((athlete_id IS NOT NULL AND public.owns_athlete_profile(athlete_id)) OR (athlete_id IS NULL AND recorded_by = auth.uid())) AND status = 'in_progress')
    OR (public.is_active_guest() AND recorded_by = auth.uid() AND athlete_id IS NULL AND account_scope = 'guest_trial' AND status = 'in_progress')
  )
  WITH CHECK (
    public.is_super_admin()
    OR (public.is_coach() AND (recorded_by = auth.uid() OR (athlete_id IS NOT NULL AND public.coach_owns_athlete(athlete_id))))
    OR (public.is_active_member_or_staff() AND ((athlete_id IS NOT NULL AND public.owns_athlete_profile(athlete_id)) OR (athlete_id IS NULL AND recorded_by = auth.uid())) AND status IN ('in_progress', 'completed', 'cancelled'))
    OR (public.is_active_guest() AND recorded_by = auth.uid() AND athlete_id IS NULL AND account_scope = 'guest_trial' AND status IN ('in_progress', 'completed', 'cancelled'))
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
          OR (public.is_active_guest() AND ss.athlete_id IS NULL AND ss.recorded_by = auth.uid() AND ss.account_scope = 'guest_trial' AND ss.status = 'in_progress')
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
          OR (public.is_active_guest() AND ss.athlete_id IS NULL AND ss.recorded_by = auth.uid() AND ss.account_scope = 'guest_trial' AND ss.status = 'in_progress')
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
          OR (public.is_active_guest() AND ss.athlete_id IS NULL AND ss.recorded_by = auth.uid() AND ss.account_scope = 'guest_trial' AND ss.status = 'in_progress')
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
          OR (public.is_active_guest() AND ss.athlete_id IS NULL AND ss.recorded_by = auth.uid() AND ss.account_scope = 'guest_trial' AND ss.status = 'in_progress')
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
          OR (public.is_active_guest() AND ss.athlete_id IS NULL AND ss.recorded_by = auth.uid() AND ss.account_scope = 'guest_trial' AND ss.status = 'in_progress')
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
          OR (public.is_active_guest() AND ss.athlete_id IS NULL AND ss.recorded_by = auth.uid() AND ss.account_scope = 'guest_trial' AND ss.status = 'in_progress')
        )
    )
  );

-- Toko & Pesanan dapat diakses oleh semua pengguna login aktif (termasuk Tamu Terdaftar)
DROP POLICY IF EXISTS "product_categories_select" ON public.product_categories;
CREATE POLICY "product_categories_select" ON public.product_categories
  FOR SELECT USING (public.is_active_registered_user());

DROP POLICY IF EXISTS "products_select" ON public.products;
CREATE POLICY "products_select" ON public.products
  FOR SELECT USING (
    public.is_super_admin()
    OR (public.is_active_registered_user() AND is_active = TRUE)
  );

DROP POLICY IF EXISTS "product_variants_select" ON public.product_variants;
CREATE POLICY "product_variants_select" ON public.product_variants
  FOR SELECT USING (
    public.is_super_admin()
    OR (public.is_active_registered_user() AND is_active = TRUE)
  );

DROP POLICY IF EXISTS "carts_own" ON public.carts;
CREATE POLICY "carts_own" ON public.carts
  FOR ALL USING (public.is_active_registered_user() AND user_id = auth.uid())
  WITH CHECK (public.is_active_registered_user() AND user_id = auth.uid());

DROP POLICY IF EXISTS "orders_select" ON public.orders;
CREATE POLICY "orders_select" ON public.orders
  FOR SELECT USING (
    public.is_super_admin() OR (public.is_active_registered_user() AND user_id = auth.uid())
  );

DROP POLICY IF EXISTS "orders_owner_submit_proof" ON public.orders;
CREATE POLICY "orders_owner_submit_proof" ON public.orders
  FOR UPDATE
  USING (public.is_active_registered_user() AND user_id = auth.uid() AND payment_status IN ('unpaid', 'rejected'))
  WITH CHECK (user_id = auth.uid() AND order_status = 'awaiting_verification' AND payment_status = 'pending_verification');

DROP POLICY IF EXISTS "payments_select" ON public.payments;
CREATE POLICY "payments_select" ON public.payments
  FOR SELECT USING (
    public.is_super_admin() OR (public.is_active_registered_user() AND user_id = auth.uid())
  );

DROP POLICY IF EXISTS "activity_logs_insert_auth" ON public.activity_logs;
CREATE POLICY "activity_logs_insert_auth" ON public.activity_logs
  FOR INSERT WITH CHECK (public.is_active_registered_user());

-- 11. Seed 2 Paket Pendaftaran Awal (dapat diubah oleh Super Admin) & Sosial Media Footer
INSERT INTO public.membership_packages (code, name, tagline, price_label, benefits, sort_order, is_active)
VALUES
  (
    'PKG-PELAJAR',
    'Paket Pelajar / Pemula',
    'Program pembinaan dasar panahan untuk pelajar, santri, dan pemula.',
    'Konsultasi biaya via WhatsApp Admin',
    '["Latihan rutin terjadwal bersama pelatih klub", "Peminjaman perlengkapan busur dasar selama sesi latihan", "Akses skoring 10 Ring PERPATRI & pantauan grafik progres", "Konsultasi pemilihan busur sesuai kategori resmi"]'::JSONB,
    1,
    TRUE
  ),
  (
    'PKG-REGULER',
    'Paket Reguler / Prestasi',
    'Keanggotaan penuh untuk pemanah umum yang ingin latihan rutin, Latber, dan kompetisi.',
    'Konsultasi biaya via WhatsApp Admin',
    '["Akses seluruh jadwal latihan rutin & kegiatan Latber klub", "Pendampingan intensif pelatih sesuai kategori busur pilihan", "Keikutsertaan kompetisi internal, seleksi, dan leaderboard klub", "Kartu ID Anggota PesanTrendManah & statistik performa lengkap"]'::JSONB,
    2,
    TRUE
  )
ON CONFLICT (code) DO UPDATE
SET name = EXCLUDED.name,
    tagline = EXCLUDED.tagline,
    price_label = EXCLUDED.price_label,
    benefits = EXCLUDED.benefits,
    sort_order = EXCLUDED.sort_order;

INSERT INTO public.club_contents (content_type, title, slug, summary, body, metadata, status, published_at)
VALUES (
  'contact',
  'Sekretariat & Lapangan PesanTrendManah',
  'kontak-pesantrendmanah-pasuruan',
  'Jl. Veteran No. 9a, Kel. Bugul Lor, Kec. Panggungrejo, Kota Pasuruan, Jawa Timur 67129.',
  'Jl. Veteran No. 9a, Kelurahan Bugul Lor, Kecamatan Panggungrejo, Kota Pasuruan, Jawa Timur 67129.',
  jsonb_build_object(
    'whatsappNumber', '0895632343447',
    'instagramUrl', 'https://www.instagram.com/pesantrendmanah.klub?jplx=dzZnZnZ2OGNmdXdj',
    'youtubeUrl', 'https://youtube.com/@pesantrendmanah?si=sTFmTubt1buyY2CJ',
    'tiktokUrl', 'https://www.tiktok.com/@pesantrendmanah?_r=1&_t=ZS-9CSyrD712sG'
  ),
  'published',
  NOW()
)
ON CONFLICT (slug) DO UPDATE
SET metadata = EXCLUDED.metadata,
    body = EXCLUDED.body,
    summary = EXCLUDED.summary,
    status = 'published';

GRANT SELECT, INSERT, UPDATE, DELETE ON public.membership_packages TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.membership_applications TO authenticated;
GRANT ALL PRIVILEGES ON public.membership_packages TO service_role;
GRANT ALL PRIVILEGES ON public.membership_applications TO service_role;
