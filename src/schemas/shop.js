import { z } from "zod";

export const productCategorySchema = z.object({
  name: z.string().trim().min(2, "Nama kategori minimal 2 karakter.").max(64),
  description: z.string().trim().max(240).optional().nullable(),
});

export const productSchema = z.object({
  categoryId: z.string().trim().min(1).max(64).optional().nullable(),
  name: z.string().trim().min(3, "Nama produk minimal 3 karakter.").max(140),
  slug: z.string().trim().min(3).max(160),
  sku: z.string().trim().min(2, "SKU wajib diisi.").max(64),
  subtitle: z.string().trim().max(200).optional().nullable(),
  description: z.string().trim().max(3000).optional().nullable(),
  priceIdr: z.coerce.number().int().min(0, "Harga tidak boleh negatif."),
  stockQuantity: z.coerce.number().int().min(0, "Stok tidak boleh negatif."),
  imageUrl: z.string().trim().max(500).optional().nullable(),
  isFeatured: z.boolean().default(false),
  isActive: z.boolean().default(true),
});

export const productUpdateSchema = productSchema.partial().refine(
  (obj) => Object.keys(obj).length > 0,
  { message: "Minimal satu kolom produk harus diperbarui." }
);

export const cartItemSchema = z.object({
  productId: z.string().trim().min(1, "ID produk wajib diisi.").max(64),
  variantId: z.string().trim().min(1).max(64).optional().nullable(),
  quantity: z.coerce.number().int().min(1, "Jumlah minimal 1.").max(99),
});

export const cartMutationSchema = z.object({
  productId: z.string().trim().min(1, "ID produk wajib diisi.").max(64),
  variantId: z.string().trim().min(1).max(64).optional().nullable(),
  quantity: z.coerce.number().int().min(0, "Jumlah tidak valid.").max(99),
  mode: z.enum(["increment", "set"]).default("increment"),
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

export const paymentProofSchema = z.object({
  transferReference: z.string().trim().min(3, "Nomor referensi / nama pengirim minimal 3 karakter.").max(160),
  notes: z.string().trim().max(400).optional().nullable(),
});
