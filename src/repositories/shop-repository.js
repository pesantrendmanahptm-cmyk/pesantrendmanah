import crypto from "node:crypto";
import { PERMISSIONS, ROLES } from "@/lib/permissions/constants";
import { assertPermission, canAccessOrder } from "@/lib/permissions/guard";
import { getDummyStore } from "@/lib/store/dummy-store";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { mapOrderRow, mapProductRow } from "@/lib/supabase/mappers";
import {
  calculateCartSummary,
  validateOrderStatusTransition,
} from "@/features/shop/cart-calculator";

export async function listShopCatalog(
  actor,
  { category = "", search = "", includeInactive = false } = {}
) {
  assertPermission(actor, PERMISSIONS.SHOP_CATALOG_READ);

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const [
      { data: categoriesData, error: catError },
      { data: productsData, error: prodError },
    ] = await Promise.all([
      supabase.from("product_categories").select("*").order("sort_order", { ascending: true }),
      supabase.from("products").select("*").order("created_at", { ascending: false }),
    ]);
    if (catError) throw new Error(catError.message);
    if (prodError) throw new Error(prodError.message);

    const categories = (categoriesData || []).map((c) => ({
      id: c.id,
      name: c.name,
      slug: c.slug,
      description: c.description,
    }));

    const q = search.trim().toLowerCase();
    const products = (productsData || [])
      .map(mapProductRow)
      .filter((prod) => {
        if (!includeInactive && !prod.isActive) return false;
        if (includeInactive && actor.role !== ROLES.SUPER_ADMIN && !prod.isActive) return false;
        if (category && category !== "all") {
          const matchedCat = categories.find((c) => c.slug === category || c.id === category);
          if (matchedCat && prod.categoryId !== matchedCat.id) return false;
        }
        if (
          q &&
          !prod.name.toLowerCase().includes(q) &&
          !prod.sku.toLowerCase().includes(q) &&
          !prod.subtitle.toLowerCase().includes(q)
        ) {
          return false;
        }
        return true;
      });

    return { categories, products };
  }

  const store = getDummyStore();
  const q = search.trim().toLowerCase();

  const categories = store.productCategories;
  const products = store.products.filter((prod) => {
    if (!includeInactive && !prod.isActive) return false;
    if (includeInactive && actor.role !== ROLES.SUPER_ADMIN && !prod.isActive) return false;
    if (category && category !== "all") {
      const matchedCat = categories.find((c) => c.slug === category || c.id === category);
      if (matchedCat && prod.categoryId !== matchedCat.id) return false;
    }
    if (
      q &&
      !prod.name.toLowerCase().includes(q) &&
      !prod.sku.toLowerCase().includes(q) &&
      !(prod.subtitle || "").toLowerCase().includes(q)
    ) {
      return false;
    }
    return true;
  });

  return { categories, products };
}

export async function getProductDetail(actor, productId) {
  assertPermission(actor, PERMISSIONS.SHOP_CATALOG_READ);

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const { data: prod } = await supabase
      .from("products")
      .select("*, category:product_categories(*)")
      .eq("id", productId)
      .maybeSingle();
    if (!prod) return null;
    if (!prod.is_active && actor.role !== ROLES.SUPER_ADMIN) return null;
    return { ...mapProductRow(prod), category: prod.category };
  }

  const store = getDummyStore();
  const product = store.products.find((p) => p.id === productId || p.slug === productId);
  if (!product) return null;
  if (!product.isActive && actor.role !== ROLES.SUPER_ADMIN) return null;
  const category = store.productCategories.find((c) => c.id === product.categoryId);
  return { ...product, category };
}

export async function createProductByAdmin(actor, payload) {
  assertPermission(actor, PERMISSIONS.SHOP_PRODUCTS_MANAGE);

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const { data: cat } = payload.categoryId
      ? await supabase
          .from("product_categories")
          .select("name")
          .eq("id", payload.categoryId)
          .maybeSingle()
      : { data: null };

    const { data, error } = await supabase
      .from("products")
      .insert({
        category_id: payload.categoryId || null,
        category_label: (cat?.name || "PERLENGKAPAN").toUpperCase(),
        name: payload.name,
        slug: payload.slug,
        sku: payload.sku,
        subtitle: payload.subtitle || "Perlengkapan Klub PesanTrendManah",
        description: payload.description || "",
        price_idr: Number(payload.priceIdr),
        stock_quantity: Number(payload.stockQuantity),
        image_url: payload.imageUrl || "/images/figma/product-quiver-field-pro.png",
        is_featured: Boolean(payload.isFeatured),
        is_active: payload.isActive ?? true,
        created_by: actor.userId,
      })
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return mapProductRow(data);
  }

  const store = getDummyStore();
  const cat = store.productCategories.find((c) => c.id === payload.categoryId);
  const newProd = {
    id: `prod-${crypto.randomUUID().slice(0, 8)}`,
    categoryId: payload.categoryId || "cat-aksesori",
    categoryLabel: (cat?.name || "PERLENGKAPAN").toUpperCase(),
    name: payload.name,
    slug: payload.slug,
    sku: payload.sku,
    subtitle: payload.subtitle || "Perlengkapan Klub PesanTrendManah",
    description: payload.description || "",
    priceIdr: Number(payload.priceIdr),
    stockQuantity: Number(payload.stockQuantity),
    imageUrl: payload.imageUrl || "/images/figma/product-quiver-field-pro.png",
    isFeatured: Boolean(payload.isFeatured),
    isActive: payload.isActive ?? true,
  };
  store.products.unshift(newProd);
  return newProd;
}

export async function updateProductByAdmin(actor, productId, payload) {
  assertPermission(actor, PERMISSIONS.SHOP_PRODUCTS_MANAGE);

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const patch = {};
    if (payload.categoryId !== undefined) {
      patch.category_id = payload.categoryId || null;
      if (payload.categoryId) {
        const { data: cat } = await supabase
          .from("product_categories")
          .select("name")
          .eq("id", payload.categoryId)
          .maybeSingle();
        if (cat?.name) {
          patch.category_label = cat.name.toUpperCase();
        }
      } else {
        patch.category_label = "PERLENGKAPAN";
      }
    }
    if (payload.name !== undefined) patch.name = payload.name;
    if (payload.sku !== undefined) patch.sku = payload.sku;
    if (payload.subtitle !== undefined) patch.subtitle = payload.subtitle;
    if (payload.description !== undefined) patch.description = payload.description;
    if (payload.priceIdr !== undefined) patch.price_idr = Number(payload.priceIdr);
    if (payload.stockQuantity !== undefined) patch.stock_quantity = Number(payload.stockQuantity);
    if (payload.imageUrl !== undefined) {
      patch.image_url = payload.imageUrl || "/images/figma/product-quiver-field-pro.png";
    }
    if (payload.isFeatured !== undefined) patch.is_featured = Boolean(payload.isFeatured);
    if (payload.isActive !== undefined) patch.is_active = Boolean(payload.isActive);

    const { data, error } = await supabase
      .from("products")
      .update(patch)
      .eq("id", productId)
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return mapProductRow(data);
  }

  const store = getDummyStore();
  const product = store.products.find((p) => p.id === productId);
  if (!product) throw new Error("Produk tidak ditemukan.");

  if (payload.categoryId) {
    const cat = store.productCategories.find((c) => c.id === payload.categoryId);
    if (cat) {
      product.categoryId = cat.id;
      product.categoryLabel = cat.name.toUpperCase();
    }
  }

  Object.assign(product, {
    name: payload.name ?? product.name,
    sku: payload.sku ?? product.sku,
    subtitle: payload.subtitle ?? product.subtitle,
    description: payload.description ?? product.description,
    priceIdr: payload.priceIdr !== undefined ? Number(payload.priceIdr) : product.priceIdr,
    stockQuantity:
      payload.stockQuantity !== undefined ? Number(payload.stockQuantity) : product.stockQuantity,
    imageUrl:
      payload.imageUrl !== undefined
        ? payload.imageUrl || "/images/figma/product-quiver-field-pro.png"
        : product.imageUrl,
    isFeatured: payload.isFeatured !== undefined ? Boolean(payload.isFeatured) : product.isFeatured,
    isActive: payload.isActive !== undefined ? Boolean(payload.isActive) : product.isActive,
  });

  return product;
}

export async function getCartForUser(actor) {
  assertPermission(actor, PERMISSIONS.SHOP_CART_MANAGE);

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const { data: cartRow, error: cartErr } = await supabase
      .from("carts")
      .select("id")
      .eq("user_id", actor.userId)
      .maybeSingle();
    if (cartErr) throw new Error(cartErr.message);

    if (!cartRow) return calculateCartSummary([]);

    const { data: itemRows, error } = await supabase
      .from("cart_items")
      .select("*, product:products(*), variant:product_variants(*)")
      .eq("cart_id", cartRow.id)
      .order("created_at", { ascending: true });
    if (error) throw new Error(error.message);

    const enriched = (itemRows || [])
      .filter((ci) => ci.product)
      .map((ci) => ({
        productId: ci.product.id,
        variantId: ci.variant_id || null,
        quantity: ci.quantity,
        productName: ci.product.name,
        variantName: ci.variant?.variant_name || ci.product.subtitle || null,
        imageUrl: ci.product.image_url || "/images/figma/product-quiver-field-pro.png",
        unitPriceIdr: Number(ci.variant?.price_idr ?? ci.product.price_idr),
        availableStock: Number(ci.variant?.stock_quantity ?? ci.product.stock_quantity),
        isActive: Boolean(ci.product.is_active && (ci.variant ? ci.variant.is_active : true)),
      }));

    return calculateCartSummary(enriched);
  }

  const store = getDummyStore();
  const rawItems = store.carts[actor.userId] || [];

  const enriched = rawItems
    .map((ci) => {
      const prod = store.products.find((p) => p.id === ci.productId);
      if (!prod) return null;
      return {
        productId: prod.id,
        variantId: ci.variantId || null,
        quantity: ci.quantity,
        productName: prod.name,
        variantName: ci.variantName || prod.subtitle || null,
        imageUrl: prod.imageUrl,
        unitPriceIdr: prod.priceIdr,
        availableStock: prod.stockQuantity,
        isActive: prod.isActive,
      };
    })
    .filter(Boolean);

  return calculateCartSummary(enriched);
}

export async function addOrUpdateCartItem(actor, { productId, variantId = null, quantity, mode = "increment" }) {
  assertPermission(actor, PERMISSIONS.SHOP_CART_MANAGE);

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.rpc("upsert_cart_item", {
      p_product_id: productId,
      p_variant_id: variantId,
      p_quantity: Number(quantity),
      p_mode: mode,
    });
    if (error) throw new Error(error.message);
    return getCartForUser(actor);
  }

  const store = getDummyStore();
  const product = store.products.find((p) => p.id === productId);
  if (!product || !product.isActive) {
    throw new Error("Produk tidak ditemukan atau sudah dinonaktifkan.");
  }

  if (!store.carts[actor.userId]) {
    store.carts[actor.userId] = [];
  }

  const cartList = store.carts[actor.userId];
  const existingIdx = cartList.findIndex((i) => i.productId === productId);

  if (mode === "set" && quantity <= 0) {
    if (existingIdx !== -1) cartList.splice(existingIdx, 1);
    return getCartForUser(actor);
  }

  const nextQty =
    mode === "set"
      ? quantity
      : (existingIdx !== -1 ? cartList[existingIdx].quantity : 0) + quantity;

  if (nextQty > product.stockQuantity) {
    throw new Error(`Stok "${product.name}" tersisa ${product.stockQuantity}.`);
  }

  if (existingIdx !== -1) {
    cartList[existingIdx].quantity = nextQty;
  } else {
    cartList.push({ productId, variantId: null, quantity: nextQty });
  }

  return getCartForUser(actor);
}

export async function checkoutUserCart(actor, payload) {
  assertPermission(actor, PERMISSIONS.SHOP_CHECKOUT_CREATE);

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const { data: orderId, error } = await supabase.rpc("create_order_from_cart", {
      p_customer_name: payload.customerName,
      p_customer_phone: payload.customerPhone,
      p_customer_email: payload.customerEmail,
      p_shipping_address: payload.shippingAddress,
      p_shipping_notes: payload.shippingNotes || null,
      p_payment_method: payload.paymentMethod || "bank_transfer_manual",
      p_shipping_cost_idr: 0,
    });
    if (error) throw new Error(error.message);
    return getOrderByIdForActor(actor, orderId);
  }

  const store = getDummyStore();
  const summary = await getCartForUser(actor);

  if (summary.items.length === 0) {
    throw new Error("Keranjang belanja masih kosong.");
  }
  if (summary.hasStockIssues) {
    throw new Error(summary.stockErrors[0] || "Stok produk tidak mencukupi.");
  }

  for (const item of summary.items) {
    const product = store.products.find((p) => p.id === item.productId);
    if (!product || product.stockQuantity < item.quantity) {
      throw new Error(`Stok "${item.productName}" tidak mencukupi saat memproses checkout.`);
    }
  }

  for (const item of summary.items) {
    const product = store.products.find((p) => p.id === item.productId);
    product.stockQuantity -= item.quantity;
  }

  const orderId = `ord-${crypto.randomUUID().slice(0, 8)}`;
  const orderNumber = `ORD-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}-${crypto
    .randomUUID()
    .slice(0, 5)
    .toUpperCase()}`;

  const newOrder = {
    id: orderId,
    orderNumber,
    userId: actor.userId,
    customerName: payload.customerName,
    customerPhone: payload.customerPhone,
    customerEmail: payload.customerEmail,
    shippingAddress: payload.shippingAddress,
    shippingNotes: payload.shippingNotes || "",
    subtotalIdr: summary.subtotalIdr,
    shippingCostIdr: 0,
    totalIdr: summary.subtotalIdr,
    orderStatus: "pending_payment",
    paymentStatus: "unpaid",
    paymentMethod: payload.paymentMethod || "bank_transfer_manual",
    items: summary.items.map((item) => ({
      productId: item.productId,
      productName: item.productName,
      unitPriceIdr: item.unitPriceIdr,
      quantity: item.quantity,
      lineTotalIdr: item.lineTotalIdr,
    })),
    createdAt: new Date().toISOString(),
  };

  store.orders.unshift(newOrder);
  store.carts[actor.userId] = [];

  store.activityLogs.unshift({
    id: `log-${crypto.randomUUID().slice(0, 8)}`,
    actorId: actor.userId,
    actorRole: actor.role,
    action: "ORDER_CREATED",
    entityType: "order",
    entityId: newOrder.id,
    details: {
      athleteName: newOrder.customerName,
      category: "Toko Klub",
      result: newOrder.orderNumber,
    },
    statusLabel: "Menunggu Bayar",
    statusTone: "yellow",
    createdAt: new Date().toISOString(),
  });

  return newOrder;
}

export async function listOrdersForActor(actor) {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    let query = supabase
      .from("orders")
      .select("*, order_items(*)")
      .order("created_at", { ascending: false });

    if (actor.role !== ROLES.SUPER_ADMIN) {
      assertPermission(actor, PERMISSIONS.SHOP_ORDERS_READ_OWN);
      query = query.eq("user_id", actor.userId);
    } else {
      assertPermission(actor, PERMISSIONS.SHOP_ORDERS_READ_ALL);
    }

    const { data, error } = await query;
    if (error) throw new Error(error.message);
    return (data || []).map(mapOrderRow);
  }

  const store = getDummyStore();
  if (actor.role === ROLES.SUPER_ADMIN) {
    assertPermission(actor, PERMISSIONS.SHOP_ORDERS_READ_ALL);
    return store.orders;
  }
  assertPermission(actor, PERMISSIONS.SHOP_ORDERS_READ_OWN);
  return store.orders.filter((o) => o.user_id === actor.userId || o.userId === actor.userId);
}

export async function getOrderByIdForActor(actor, orderId) {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const { data: order } = await supabase
      .from("orders")
      .select("*, order_items(*)")
      .eq("id", orderId)
      .maybeSingle();

    if (!order) return null;
    if (!canAccessOrder({ actor, order, mode: "read" })) {
      return { forbidden: true };
    }
    return mapOrderRow(order);
  }

  const store = getDummyStore();
  const order = store.orders.find((o) => o.id === orderId);
  if (!order) return null;

  const allowed = canAccessOrder({
    actor,
    order: { user_id: order.userId },
    mode: "read",
  });
  if (!allowed) return { forbidden: true };
  return order;
}

export async function submitManualPaymentConfirmation(actor, orderId, { transferReference = "", notes = "" }) {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const existing = await getOrderByIdForActor(actor, orderId);
    if (!existing) throw new Error("Pesanan tidak ditemukan.");
    if (existing.forbidden) throw new Error("Anda tidak berwenang mengakses pesanan ini.");
    if (!["unpaid", "rejected"].includes(existing.paymentStatus)) {
      throw new Error("Konfirmasi pembayaran untuk pesanan ini sudah tercatat atau terverifikasi.");
    }

    const { data: updatedRows, error } = await supabase
      .from("orders")
      .update({
        payment_status: "pending_verification",
        order_status: "awaiting_verification",
        payment_reference: transferReference || "Konfirmasi manual anggota",
        payment_notes: notes || "",
      })
      .eq("id", orderId)
      .select("id");
    if (error) throw new Error(error.message);
    if (!updatedRows || updatedRows.length === 0) {
      throw new Error("Tidak dapat memperbarui status pembayaran pesanan ini.");
    }

    const { error: paymentError } = await supabase
      .from("payments")
      .update({
        transfer_reference: transferReference || "Konfirmasi manual anggota",
        notes: notes || "",
        status: "pending_verification",
      })
      .eq("order_id", orderId);
    if (paymentError) throw new Error(paymentError.message);

    return getOrderByIdForActor(actor, orderId);
  }

  const store = getDummyStore();
  const order = store.orders.find((o) => o.id === orderId);
  if (!order) throw new Error("Pesanan tidak ditemukan.");

  if (!canAccessOrder({ actor, order: { user_id: order.userId }, mode: "read" })) {
    throw new Error("Anda tidak berwenang mengakses pesanan ini.");
  }
  if (!["unpaid", "rejected"].includes(order.paymentStatus)) {
    throw new Error("Konfirmasi pembayaran untuk pesanan ini sudah tercatat atau terverifikasi.");
  }

  order.paymentStatus = "pending_verification";
  order.orderStatus = "awaiting_verification";
  order.paymentReference = transferReference || "Konfirmasi manual anggota";
  order.paymentNotes = notes || "";
  return order;
}

export async function verifyOrderPaymentByAdmin(actor, orderId, { decision, notes = "" }) {
  assertPermission(actor, PERMISSIONS.SHOP_PAYMENTS_VERIFY);

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.rpc("verify_order_payment", {
      p_order_id: orderId,
      p_decision: decision,
      p_notes: notes || null,
    });
    if (error) throw new Error(error.message);
    return getOrderByIdForActor(actor, orderId);
  }

  const store = getDummyStore();
  const order = store.orders.find((o) => o.id === orderId);
  if (!order) throw new Error("Pesanan tidak ditemukan.");

  if (decision === "verified") {
    order.paymentStatus = "verified";
    order.orderStatus = "paid";
    order.verificationNotes = notes;
  } else {
    order.paymentStatus = "rejected";
    order.orderStatus = "pending_payment";
    order.verificationNotes = notes;
  }

  return order;
}

export async function updateOrderStatusByAdmin(actor, orderId, nextOrderStatus) {
  assertPermission(actor, PERMISSIONS.SHOP_ORDERS_UPDATE_STATUS);

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const existing = await getOrderByIdForActor(actor, orderId);
    if (!existing) throw new Error("Pesanan tidak ditemukan.");

    validateOrderStatusTransition({
      paymentStatus: existing.paymentStatus,
      nextOrderStatus,
    });

    if (nextOrderStatus === "cancelled") {
      const { error } = await supabase.rpc("cancel_order_and_restore_stock", {
        p_order_id: orderId,
      });
      if (error) throw new Error(error.message);
    } else {
      const { error } = await supabase
        .from("orders")
        .update({ order_status: nextOrderStatus })
        .eq("id", orderId);
      if (error) throw new Error(error.message);
    }

    return getOrderByIdForActor(actor, orderId);
  }

  const store = getDummyStore();
  const order = store.orders.find((o) => o.id === orderId);
  if (!order) throw new Error("Pesanan tidak ditemukan.");

  validateOrderStatusTransition({
    paymentStatus: order.paymentStatus,
    nextOrderStatus,
  });

  if (nextOrderStatus === "cancelled" && order.orderStatus !== "cancelled") {
    for (const item of order.items) {
      const prod = store.products.find((p) => p.id === item.productId);
      if (prod) prod.stockQuantity += item.quantity;
    }
  }

  order.orderStatus = nextOrderStatus;
  return order;
}

export async function createProductCategoryByAdmin(actor, { name, description = "" }) {
  assertPermission(actor, PERMISSIONS.SHOP_CATEGORIES_MANAGE);

  const cleanName = String(name || "").trim();
  const baseSlug = cleanName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  const slug = `${baseSlug || "kategori"}-${crypto.randomUUID().slice(0, 4)}`;

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("product_categories")
      .insert({
        name: cleanName,
        slug,
        description: description?.trim() || null,
        is_active: true,
      })
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return {
      id: data.id,
      name: data.name,
      slug: data.slug,
      description: data.description,
    };
  }

  const store = getDummyStore();
  const created = {
    id: `cat-${crypto.randomUUID().slice(0, 8)}`,
    name: cleanName,
    slug,
    description: description?.trim() || "",
  };
  store.productCategories.push(created);
  return created;
}

export async function deleteProductCategoryByAdmin(actor, categoryId) {
  assertPermission(actor, PERMISSIONS.SHOP_CATEGORIES_MANAGE);

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase
      .from("product_categories")
      .delete()
      .eq("id", categoryId);
    if (error) throw new Error(error.message);
    return { id: categoryId };
  }

  const store = getDummyStore();
  const idx = store.productCategories.findIndex((c) => c.id === categoryId);
  if (idx === -1) throw new Error("Kategori tidak ditemukan.");
  store.productCategories.splice(idx, 1);
  return { id: categoryId };
}
