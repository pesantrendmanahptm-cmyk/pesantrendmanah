import { z } from "zod";
import { ARCHERY_DISCIPLINES, DEFAULT_ARCHERY_DISCIPLINE } from "@/lib/config/club";

const trainingSessionBaseSchema = z.object({
  title: z.string().trim().min(3, "Judul latihan minimal 3 karakter.").max(140),
  description: z.string().trim().max(1000).optional().nullable(),
  sessionType: z.enum(["regular", "latber", "private", "assessment"]).default("regular"),
  discipline: z.enum(ARCHERY_DISCIPLINES).default(DEFAULT_ARCHERY_DISCIPLINE),
  sessionDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal harus YYYY-MM-DD."),
  startTime: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/, "Format jam mulai tidak valid."),
  endTime: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/, "Format jam selesai tidak valid."),
  location: z.string().trim().min(2, "Lokasi latihan wajib diisi.").max(160),
  coachId: z.string().trim().min(1).max(64).optional().nullable(),
  maxParticipants: z.coerce.number().int().min(1).max(200).optional().nullable(),
  status: z.enum(["scheduled", "ongoing", "completed", "cancelled"]).default("scheduled"),
  notes: z.string().trim().max(1000).optional().nullable(),
});

export const trainingSessionSchema = trainingSessionBaseSchema.refine(
  (data) => data.endTime > data.startTime,
  {
    message: "Jam selesai harus lebih lambat dari jam mulai.",
    path: ["endTime"],
  }
);

export const trainingUpdateSchema = trainingSessionBaseSchema
  .partial()
  .refine(
    (data) => {
      if (data.startTime && data.endTime) {
        return data.endTime > data.startTime;
      }
      return true;
    },
    {
      message: "Jam selesai harus lebih lambat dari jam mulai.",
      path: ["endTime"],
    }
  );

export const latberEventSchema = z
  .object({
    title: z.string().trim().min(3, "Judul Latber minimal 3 karakter.").max(140),
    description: z.string().trim().max(1000).optional().nullable(),
    eventDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal harus YYYY-MM-DD."),
    startTime: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/, "Format jam mulai tidak valid."),
    endTime: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/, "Format jam selesai tidak valid."),
    location: z.string().trim().min(2, "Lokasi Latber wajib diisi.").max(160),
    discipline: z.string().trim().min(2).max(40).default("Semua Kategori"),
    distanceMeters: z.coerce.number().int().min(5).max(120).optional().nullable(),
    organizerCoachId: z.string().trim().min(1).max(64).optional().nullable(),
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
    discipline: z.enum(ARCHERY_DISCIPLINES).default(DEFAULT_ARCHERY_DISCIPLINE),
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

export const clubContentSchema = z.object({
  id: z.string().trim().min(1).max(64).optional().nullable(),
  contentType: z
    .enum(["club_profile", "vision_mission", "news", "announcement", "event", "achievement", "contact"])
    .default("news"),
  title: z.string().trim().min(3, "Judul konten minimal 3 karakter.").max(160),
  slug: z.string().trim().min(3).max(180).optional().nullable(),
  summary: z.string().trim().max(500).optional().nullable(),
  body: z.string().trim().min(3, "Isi konten wajib diisi.").max(8000),
  metadata: z
    .object({
      whatsappNumber: z.string().trim().max(32).optional().nullable(),
      instagramUrl: z.string().trim().max(400).optional().nullable(),
      youtubeUrl: z.string().trim().max(400).optional().nullable(),
      tiktokUrl: z.string().trim().max(400).optional().nullable(),
    })
    .optional()
    .nullable(),
  status: z.enum(["draft", "published", "archived"]).default("draft"),
});
