import { z } from "zod";
import { ARCHERY_DISCIPLINES } from "./member.js";

export const trainingSessionSchema = z
  .object({
    title: z.string().trim().min(3, "Judul latihan minimal 3 karakter.").max(140),
    description: z.string().trim().max(1000).optional().nullable(),
    sessionType: z.enum(["regular", "latber", "private", "assessment"]).default("regular"),
    discipline: z.enum(ARCHERY_DISCIPLINES).default("Recurve"),
    sessionDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal harus YYYY-MM-DD."),
    startTime: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/, "Format jam mulai tidak valid."),
    endTime: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/, "Format jam selesai tidak valid."),
    location: z.string().trim().min(2, "Lokasi latihan wajib diisi.").max(160),
    coachId: z.string().uuid("ID pelatih tidak valid.").optional().nullable(),
    maxParticipants: z.coerce.number().int().min(1).max(200).optional().nullable(),
    status: z.enum(["scheduled", "ongoing", "completed", "cancelled"]).default("scheduled"),
    notes: z.string().trim().max(1000).optional().nullable(),
  })
  .refine((data) => data.endTime > data.startTime, {
    message: "Jam selesai harus lebih lambat dari jam mulai.",
    path: ["endTime"],
  });

export const latberEventSchema = z
  .object({
    title: z.string().trim().min(3, "Judul Latber minimal 3 karakter.").max(140),
    description: z.string().trim().max(1000).optional().nullable(),
    eventDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal harus YYYY-MM-DD."),
    startTime: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/, "Format jam mulai tidak valid."),
    endTime: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/, "Format jam selesai tidak valid."),
    location: z.string().trim().min(2, "Lokasi Latber wajib diisi.").max(160),
    discipline: z.string().trim().min(2).max(40).default("All"),
    distanceMeters: z.coerce.number().int().min(5).max(120).optional().nullable(),
    organizerCoachId: z.string().uuid().optional().nullable(),
    status: z.enum(["upcoming", "ongoing", "completed", "cancelled"]).default("upcoming"),
    notes: z.string().trim().max(1000).optional().nullable(),
  })
  .refine((data) => data.endTime > data.startTime, {
    message: "Jam selesai harus lebih lambat dari jam mulai.",
    path: ["endTime"],
  });

export const competitionSchema = z
  .object({
    title: z.string().trim().min(3, "Nama kompetisi minimal 3 karakter.").max(150),
    slug: z.string().trim().min(3).max(160),
    description: z.string().trim().max(2000).optional().nullable(),
    level: z.enum(["internal", "regional", "national", "open"]).default("internal"),
    discipline: z.enum(ARCHERY_DISCIPLINES).default("Recurve"),
    startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal mulai tidak valid."),
    endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal selesai tidak valid."),
    registrationDeadline: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().nullable(),
    location: z.string().trim().min(2, "Lokasi wajib diisi.").max(160),
    rulesSummary: z.string().trim().max(2000).optional().nullable(),
    status: z.enum(["draft", "upcoming", "ongoing", "completed", "cancelled"]).default("upcoming"),
  })
  .refine((data) => data.endDate >= data.startDate, {
    message: "Tanggal selesai tidak boleh lebih awal dari tanggal mulai.",
    path: ["endDate"],
  });
