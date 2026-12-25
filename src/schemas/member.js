import { z } from "zod";
import { ARCHERY_DISCIPLINES, DEFAULT_ARCHERY_DISCIPLINE } from "@/lib/config/club";

export { ARCHERY_DISCIPLINES };

const emptyStringToNull = (schema) =>
  z
    .union([schema, z.literal(""), z.null()])
    .optional()
    .transform((val) => (val === "" ? null : val));

const optionalDateSchema = emptyStringToNull(
  z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal harus YYYY-MM-DD.")
);

const optionalEmailSchema = emptyStringToNull(
  z.string().trim().email("Format email tidak valid.")
);

const optionalIdSchema = emptyStringToNull(z.string().trim().min(1).max(64));

const optionalPasswordSchema = z
  .union([
    z
      .string()
      .min(8, "Password minimal 8 karakter.")
      .max(72, "Password maksimal 72 karakter."),
    z.literal(""),
    z.null(),
  ])
  .optional()
  .transform((val) => (val ? val : undefined));

export const athleteProfileSchema = z.object({
  memberCode: z.string().trim().min(3, "Member ID wajib diisi.").max(32),
  fullName: z.string().trim().min(3, "Nama lengkap minimal 3 karakter.").max(120),
  gender: emptyStringToNull(z.enum(["male", "female"])),
  dateOfBirth: optionalDateSchema,
  ageYears: z
    .union([z.coerce.number().int().min(4).max(100), z.literal(""), z.null()])
    .optional()
    .transform((val) => (val === "" ? null : val)),
  schoolOrigin: emptyStringToNull(z.string().trim().max(160)),
  phone: emptyStringToNull(z.string().trim().max(24)),
  email: optionalEmailSchema,
  address: emptyStringToNull(z.string().trim().max(300)),
  joinDate: optionalDateSchema,
  membershipStatus: z.enum(["active", "inactive", "suspended", "alumni"]).default("active"),
  primaryDiscipline: z.enum(ARCHERY_DISCIPLINES).default(DEFAULT_ARCHERY_DISCIPLINE),
  coachId: optionalIdSchema,
  notes: emptyStringToNull(z.string().trim().max(1000)),
});

export const athleteSelfUpdateSchema = z.object({
  fullName: z.string().trim().min(3, "Nama lengkap minimal 3 karakter.").max(120).optional(),
  phone: emptyStringToNull(z.string().trim().max(24)),
  address: emptyStringToNull(z.string().trim().max(300)),
  dateOfBirth: optionalDateSchema,
  ageYears: z
    .union([z.coerce.number().int().min(4).max(100), z.literal(""), z.null()])
    .optional()
    .transform((val) => (val === "" ? null : val)),
  schoolOrigin: emptyStringToNull(z.string().trim().max(160)),
  gender: emptyStringToNull(z.enum(["male", "female"])),
  primaryDiscipline: z.enum(ARCHERY_DISCIPLINES).optional(),
});

export const athleteAdminUpdateSchema = athleteProfileSchema.omit({ memberCode: true }).partial();

export const coachProfileSchema = z.object({
  coachCode: z.string().trim().min(3, "Kode pelatih wajib diisi.").max(32),
  specialization: z.string().trim().min(2, "Spesialisasi wajib diisi.").max(80),
  certificationLevel: emptyStringToNull(z.string().trim().max(100)),
  experienceYears: z.coerce.number().int().min(0).max(60).default(0),
  bio: emptyStringToNull(z.string().trim().max(1000)),
  status: z.enum(["active", "inactive", "on_leave"]).default("active"),
  password: optionalPasswordSchema,
});

export const coachAdminUpdateSchema = coachProfileSchema
  .omit({ password: true })
  .partial()
  .extend({
    fullName: z.string().trim().min(3, "Nama lengkap minimal 3 karakter.").max(120).optional(),
    phone: emptyStringToNull(z.string().trim().max(24)),
  });

export const userManagementSchema = z.object({
  fullName: z.string().trim().min(3, "Nama lengkap minimal 3 karakter.").max(120),
  email: z.string().trim().email("Format email tidak valid."),
  phone: emptyStringToNull(z.string().trim().max(24)),
  primaryRole: z.enum(["super_admin", "coach", "member", "guest"]),
  status: z.enum(["active", "inactive", "suspended"]).default("active"),
  password: optionalPasswordSchema,
});

export const userAdminUpdateSchema = z
  .object({
    fullName: z.string().trim().min(3, "Nama lengkap minimal 3 karakter.").max(120),
    phone: emptyStringToNull(z.string().trim().max(24)),
    primaryRole: z.enum(["super_admin", "coach", "member", "guest"]),
    status: z.enum(["active", "inactive", "suspended"]),
  })
  .partial()
  .refine((obj) => Object.keys(obj).length > 0, {
    message: "Minimal satu kolom pengguna harus diperbarui.",
  });
