import { z } from "zod";

export const productSchema = z.object({
  categoryId: z.string().uuid("Kategori tidak valid.").optional().nullable(),
  name: z.string().trim().min(3, "Nama produk minimal 3 karakter.").max(140),
  slug: z.string().trim().min(3).max(160),
  sku: z.string().trim().min(2, "SKU wajib diisi.").max(64),
  description: z.string().trim().max(3000).optional().nullable(),
  priceIdr: z.coerce.number().int().min(0, "Harga tidak boleh negatif."),
  stockQuantity: z.coerce.number().int().min(0, "Stok tidak boleh negatif."),
  isFeatured: z.boolean().default(false),
  isActive: z.boolean().default(true),
});

export const cartItemSchema = z.object({
  productId: z.string().uuid("ID produk tidak valid."),
  variantId: z.string().uuid("ID varian tidak valid.").optional().nullable(),
  quantity: z.coerce.number().int().min(1, "Jumlah minimal 1.").max(99),
});

export const checkoutSchema = z.object({
  customerName: z.string().trim().min(3, "Nama penerima wajib diisi.").max(120),
  customerPhone: z.string().trim().min(8, "Nomor WhatsApp/telepon wajib diisi.").max(24),
  customerEmail: z.string().trim().email("Email penerima tidak valid."),
  shippingAddress: z.string().trim().min(10, "Alamat pengiriman minimal 10 karakter.").max(400),
  shippingNotes: z.string().trim().max(300).optional().nullable(),
  paymentMethod: z.enum(["bank_transfer_manual", "cash_at_club"]).default("bank_transfer_manual"),
});

export const orderStatusUpdateSchema = z.object({
  orderStatus: z.enum([
    "pending_payment",
    "awaiting_verification",
    "paid",
    "processing",
    "shipped",
    "completed",
    "cancelled",
  ]),
});

export const paymentVerificationSchema = z.object({
  decision: z.enum(["verified", "rejected"]),
  notes: z.string().trim().max(400).optional().nullable(),
});
