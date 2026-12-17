import { z } from "zod";

export const ARCHERY_DISCIPLINES = [
  "Recurve",
  "Compound",
  "Barebow",
  "Horsebow",
  "Traditional",
  "Standard Bow",
];

export const athleteProfileSchema = z.object({
  memberCode: z.string().trim().min(3, "Member ID wajib diisi.").max(32),
  fullName: z.string().trim().min(3, "Nama lengkap minimal 3 karakter.").max(120),
  gender: z.enum(["male", "female"]).optional().nullable(),
  dateOfBirth: z.string().optional().nullable(),
  phone: z.string().trim().max(24).optional().nullable(),
  email: z.string().trim().email("Format email tidak valid.").optional().nullable(),
  address: z.string().trim().max(300).optional().nullable(),
  joinDate: z.string().optional(),
  membershipStatus: z.enum(["active", "inactive", "suspended", "alumni"]).default("active"),
  primaryDiscipline: z.enum(ARCHERY_DISCIPLINES).default("Recurve"),
  coachId: z.string().uuid("ID pelatih tidak valid.").optional().nullable(),
  notes: z.string().trim().max(1000).optional().nullable(),
});

export const coachProfileSchema = z.object({
  coachCode: z.string().trim().min(3, "Kode pelatih wajib diisi.").max(32),
  specialization: z.string().trim().min(2, "Spesialisasi wajib diisi.").max(80),
  certificationLevel: z.string().trim().max(100).optional().nullable(),
  experienceYears: z.coerce.number().int().min(0).max(60).default(0),
  bio: z.string().trim().max(1000).optional().nullable(),
  status: z.enum(["active", "inactive", "on_leave"]).default("active"),
});

export const userManagementSchema = z.object({
  fullName: z.string().trim().min(3, "Nama lengkap minimal 3 karakter.").max(120),
  email: z.string().trim().email("Format email tidak valid."),
  phone: z.string().trim().max(24).optional().nullable(),
  primaryRole: z.enum(["super_admin", "coach", "member"]),
  status: z.enum(["active", "inactive", "suspended"]).default("active"),
});
