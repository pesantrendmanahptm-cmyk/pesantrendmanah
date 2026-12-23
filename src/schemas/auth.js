import { z } from "zod";
import { ARCHERY_DISCIPLINES, DEFAULT_ARCHERY_DISCIPLINE } from "@/lib/config/club";

export const loginSchema = z.object({
  email: z.string().trim().email("Format email tidak valid."),
  password: z.string().min(6, "Password minimal 6 karakter."),
});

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
      .min(8, "Nomor telepon minimal 8 digit.")
      .max(20, "Nomor telepon maksimal 20 digit.")
      .optional()
      .or(z.literal("")),
    primaryDiscipline: z
      .enum(ARCHERY_DISCIPLINES)
      .default(DEFAULT_ARCHERY_DISCIPLINE),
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
