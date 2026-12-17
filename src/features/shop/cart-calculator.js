/**
 * PesanTrendManah — Shop Cart & Order Integrity Helpers
 * Semua harga & subtotal dihitung di server dari katalog produk/varian resmi (bukan dari client).
 */

export const VALID_ORDER_STATUSES = Object.freeze([
  "pending_payment",
  "awaiting_verification",
  "paid",
  "processing",
  "shipped",
  "completed",
  "cancelled",
]);

export const VALID_PAYMENT_STATUSES = Object.freeze([
  "unpaid",
  "pending_verification",
  "verified",
  "rejected",
  "refunded",
]);

/**
 * Menghitung ringkasan keranjang sekaligus memvalidasi stok & status aktif produk.
 * @param {Array<{
 *   productId: string,
 *   variantId?: string|null,
 *   quantity: number,
 *   productName: string,
 *   variantName?: string|null,
 *   unitPriceIdr: number,
 *   availableStock: number,
 *   isActive: boolean
 * }>} items
 */
export function calculateCartSummary(items) {
  if (!Array.isArray(items) || items.length === 0) {
    return {
      items: [],
      totalQuantity: 0,
      subtotalIdr: 0,
      hasStockIssues: false,
      stockErrors: ["Keranjang belanja masih kosong."],
    };
  }

  let totalQuantity = 0;
  let subtotalIdr = 0;
  const stockErrors = [];

  const normalized = items.map((item) => {
    const qty = Number(item.quantity);
    const unitPrice = Number(item.unitPriceIdr);
    const stock = Number(item.availableStock);

    if (!Number.isInteger(qty) || qty < 1) {
      stockErrors.push(`Jumlah produk "${item.productName}" tidak valid.`);
    }
    if (!item.isActive) {
      stockErrors.push(`Produk "${item.productName}" sedang tidak tersedia.`);
    } else if (qty > stock) {
      stockErrors.push(
        `Stok "${item.productName}"${item.variantName ? ` (${item.variantName})` : ""} tersisa ${stock}.`
      );
    }

    const safeQty = Math.max(0, Number.isInteger(qty) ? qty : 0);
    const safePrice = Math.max(0, Math.round(Number.isFinite(unitPrice) ? unitPrice : 0));
    const lineTotalIdr = safeQty * safePrice;

    totalQuantity += safeQty;
    subtotalIdr += lineTotalIdr;

    return {
      ...item,
      quantity: safeQty,
      unitPriceIdr: safePrice,
      lineTotalIdr,
    };
  });

  return {
    items: normalized,
    totalQuantity,
    subtotalIdr,
    hasStockIssues: stockErrors.length > 0,
    stockErrors,
  };
}

/**
 * Memastikan tidak ada pesanan yang bisa ditandai "paid", "processing", "shipped",
 * atau "completed" sebelum pembayaran terverifikasi oleh Super Admin.
 * @param {object} params
 * @param {string} params.paymentStatus
 * @param {string} params.nextOrderStatus
 */
export function validateOrderStatusTransition({ paymentStatus, nextOrderStatus }) {
  if (!VALID_ORDER_STATUSES.includes(nextOrderStatus)) {
    throw new Error(`Status pesanan tidak dikenal: ${nextOrderStatus}`);
  }

  const requiresVerifiedPayment = ["paid", "processing", "shipped", "completed"];
  if (
    requiresVerifiedPayment.includes(nextOrderStatus) &&
    paymentStatus !== "verified"
  ) {
    throw new Error(
      `Pesanan belum dapat diubah ke "${nextOrderStatus}" karena pembayaran belum diverifikasi admin.`
    );
  }

  return true;
}
