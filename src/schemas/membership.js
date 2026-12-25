import { z } from "zod";
import { ARCHERY_DISCIPLINES, DEFAULT_ARCHERY_DISCIPLINE } from "@/lib/config/club";

export const membershipPackageSchema = z.object({
  code: z
    .string()
    .trim()
    .min(2, "Kode paket minimal 2 karakter.")
    .max(32)
    .optional()
    .nullable(),
  name: z.string().trim().min(3, "Nama paket minimal 3 karakter.").max(120),
  tagline: z.string().trim().max(260).optional().nullable().default(""),
  priceLabel: z
    .string()
    .trim()
    .min(2, "Keterangan biaya wajib diisi.")
    .max(120)
    .default("Konsultasi via WhatsApp Admin"),
  benefits: z
    .union([
      z.array(z.string().trim().min(1).max(200)).min(1, "Minimal 1 fasilitas paket."),
      z.string().trim().min(1, "Fasilitas paket wajib diisi."),
    ])
    .transform((val) => {
      if (Array.isArray(val)) return val.map((v) => v.trim()).filter(Boolean);
      return val
        .split(/\r?\n/)
        .map((line) => line.replace(/^[-•*]\s*/, "").trim())
        .filter(Boolean);
    }),
  sortOrder: z.coerce.number().int().min(0).max(100).default(1),
  isActive: z.boolean().default(true),
});

export const membershipPackageUpdateSchema = membershipPackageSchema.partial();

export const membershipApplicationSchema = z.object({
  packageId: z.string().trim().min(1, "Pilih salah satu paket pendaftaran klub.").max(64),
  fullName: z.string().trim().min(3, "Nama lengkap minimal 3 karakter.").max(120),
  phone: z.string().trim().min(8, "Nomor WhatsApp minimal 8 digit.").max(24),
  address: z.string().trim().min(5, "Alamat lengkap wajib diisi.").max(400),
  ageYears: z.coerce
    .number()
    .int("Usia harus berupa angka bulat.")
    .min(4, "Usia minimal 4 tahun.")
    .max(100, "Usia maksimal 100 tahun."),
  dateOfBirth: z
    .union([
      z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal lahir YYYY-MM-DD."),
      z.literal(""),
      z.null(),
    ])
    .optional()
    .transform((v) => (v ? v : null)),
  schoolOrigin: z
    .string()
    .trim()
    .min(2, "Asal sekolah atau instansi wajib diisi.")
    .max(160),
  gender: z.enum(["male", "female"], {
    message: "Pilih jenis kelamin.",
  }),
  preferredDiscipline: z
    .enum(ARCHERY_DISCIPLINES)
    .default(DEFAULT_ARCHERY_DISCIPLINE),
  notes: z.string().trim().max(600).optional().nullable(),
});

export const membershipReviewSchema = z.object({
  decision: z.enum(["approved", "rejected"]),
  adminNotes: z.string().trim().max(600).optional().nullable(),
  coachId: z.string().trim().max(64).optional().nullable(),
});
