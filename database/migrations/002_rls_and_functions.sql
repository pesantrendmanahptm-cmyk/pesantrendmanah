-- =============================================================================
-- PesanTrendManah — Migration 002: Security Functions, Triggers, RPC & RLS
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

    -- Bersihkan profil role lama yang kosong/tidak memiliki riwayat aktivitas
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

  -- raw_app_meta_data hanya bisa ditulis via service_role / SQL Editor.
  -- Pendaftaran publik melalui auth.signUp() selalu dipaksa menjadi 'member'.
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

-- -----------------------------------------------------------------------------
-- 3. PUBLIC HOME SHOWCASE RPC (SAFE FOR GUEST — ZERO PRIVATE/PII DATA)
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

-- -----------------------------------------------------------------------------
-- 8. POSTGRES SCHEMA & TABLE GRANTS (WAJIB UNTUK SUPABASE + RLS)
-- -----------------------------------------------------------------------------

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
