-- =============================================================================
-- PesanTrendManah — Migration 005: Fix E-Commerce Cart RPC (upsert_cart_item)
-- Mengatasi bug PL/pgSQL di mana SELECT ... INTO mengembalikan NULL saat cart_items
-- masih kosong sehingga v_next_qty menjadi NULL dan melanggar NOT NULL quantity.
-- Aman dijalankan ulang (idempotent) langsung di Supabase SQL Editor.
-- =============================================================================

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

GRANT USAGE ON SCHEMA public TO authenticated, service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
  public.product_categories,
  public.products,
  public.product_variants,
  public.carts,
  public.cart_items,
  public.orders,
  public.order_items,
  public.payments
TO authenticated;
GRANT ALL PRIVILEGES ON TABLE
  public.product_categories,
  public.products,
  public.product_variants,
  public.carts,
  public.cart_items,
  public.orders,
  public.order_items,
  public.payments
TO service_role;
GRANT EXECUTE ON FUNCTION public.upsert_cart_item(UUID, UUID, INTEGER, TEXT) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.create_order_from_cart(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, BIGINT) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.verify_order_payment(UUID, TEXT, TEXT) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.cancel_order_and_restore_stock(UUID) TO authenticated, service_role;
