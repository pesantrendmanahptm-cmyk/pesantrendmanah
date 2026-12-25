import { z } from "zod";

export const loginSchema = z.object({
  email: z.string().trim().email("Format email tidak valid."),
  password: z.string().min(6, "Password minimal 6 karakter."),
});

/**
 * Skema registrasi publik akun Tamu.
 * Tidak meminta pilihan kategori busur pada tahap awal; minat busur diisi saat pengajuan menjadi Anggota.
 */
export const registerSchema = z
  .object({
    fullName: z
      .string()
      .trim()
      .min(3, "Nama lengkap minimal 3 karakter.")
      .max(120, "Nama lengkap maksimal 120 karakter."),
    email: z.string().trim().email("Format email tidak valid."),
    phone: z
      .string()
      .trim()
      .min(8, "Nomor WhatsApp minimal 8 digit.")
      .max(20, "Nomor WhatsApp maksimal 20 digit.")
      .optional()
      .or(z.literal("")),
    password: z
      .string()
      .min(8, "Password minimal 8 karakter.")
      .max(72, "Password maksimal 72 karakter."),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Konfirmasi password tidak cocok.",
    path: ["confirmPassword"],
  });
