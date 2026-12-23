import { z } from "zod";
import { ARCHERY_DISCIPLINES } from "./member.js";

export const VALID_ARROW_LABELS = [
  "X",
  "10",
  "9",
  "8",
  "7",
  "6",
  "5",
  "4",
  "3",
  "2",
  "1",
  "M",
];

export const TARGET_FACE_TYPES = [
  "Perpatri_10ring",
  "WA_122cm_10ring",
  "WA_80cm_10ring",
  "WA_80cm_6ring",
  "WA_40cm_3spot",
  "Indonesian_Traditional",
  "Field_Target",
  "Custom",
];

export const scoringRuleSchema = z.object({
  code: z.string().trim().min(2).max(40),
  name: z.string().trim().min(3, "Nama aturan scoring wajib diisi.").max(120),
  discipline: z.enum(ARCHERY_DISCIPLINES),
  targetFace: z.enum(TARGET_FACE_TYPES),
  distanceMeters: z.coerce.number().int().min(5).max(120),
  arrowsPerEnd: z.coerce.number().int().min(1).max(12),
  totalEnds: z.coerce.number().int().min(1).max(24),
  scoreFormat: z.enum(["x_10_to_1_m", "10_to_1_m", "10_to_5_m", "custom"]).default("x_10_to_1_m"),
  xValue: z.coerce.number().int().min(10).max(12).default(10),
  allowTargetTap: z.boolean().default(true),
  ringValues: z.array(z.enum(VALID_ARROW_LABELS)).min(2),
  competitionRuleNotes: z.string().trim().max(1000).optional().nullable(),
  isActive: z.boolean().default(true),
});

export const scoringRuleUpdateSchema = scoringRuleSchema
  .partial()
  .extend({
    id: z.string().trim().min(1, "ID aturan scoring wajib diisi.").max(64),
  });

export const createScoringSessionSchema = z
  .object({
    scoringMode: z.enum(["individual", "group"]).default("individual"),
    sessionTitle: z.string().trim().min(2, "Judul sesi minimal 2 karakter.").max(120).optional(),
    athleteId: z.string().min(1).optional().nullable(),
    scoringRuleId: z.string().min(1).optional().nullable(),
    activityType: z.enum(["training", "latber", "competition", "practice"]).default("practice"),
    discipline: z.enum(ARCHERY_DISCIPLINES).optional(),
    distanceMeters: z.coerce.number().int().min(5, "Jarak minimal 5 meter.").max(120, "Jarak maksimal 120 meter.").optional(),
    arrowsPerEnd: z.coerce.number().int().min(1, "Minimal 1 arrow per rambahan.").max(12, "Maksimal 12 arrow per rambahan.").optional(),
    totalEnds: z.coerce.number().int().min(1, "Minimal 1 rambahan.").max(24, "Maksimal 24 rambahan.").optional(),
    targetFace: z.enum(TARGET_FACE_TYPES).default("Perpatri_10ring"),
    participantNames: z.array(z.string().trim().min(1, "Nama peserta tidak boleh kosong.").max(80)).max(20).optional(),
    trainingSessionId: z.string().min(1).optional().nullable(),
    latberEventId: z.string().min(1).optional().nullable(),
    competitionId: z.string().min(1).optional().nullable(),
    sessionDate: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal sesi harus YYYY-MM-DD.")
      .optional(),
    notes: z.string().trim().max(500).optional().nullable(),
  })
  .superRefine((data, ctx) => {
    if (!data.scoringRuleId) {
      if (!data.sessionTitle || data.sessionTitle.trim().length < 2) {
        ctx.addIssue({
          code: "custom",
          path: ["sessionTitle"],
          message: "Judul sesi wajib diisi.",
        });
      }
      if (!data.distanceMeters) {
        ctx.addIssue({
          code: "custom",
          path: ["distanceMeters"],
          message: "Jarak tembakan wajib diisi.",
        });
      }
      if (!data.arrowsPerEnd) {
        ctx.addIssue({
          code: "custom",
          path: ["arrowsPerEnd"],
          message: "Jumlah arrow per rambahan wajib diisi.",
        });
      }
      if (!data.totalEnds) {
        ctx.addIssue({
          code: "custom",
          path: ["totalEnds"],
          message: "Total rambahan wajib diisi.",
        });
      }
      if (!data.discipline) {
        ctx.addIssue({
          code: "custom",
          path: ["discipline"],
          message: "Kategori busur wajib diisi.",
        });
      }
    }

    if (data.scoringMode === "group") {
      const cleanNames = (data.participantNames || []).filter((n) => n.trim().length > 0);
      if (cleanNames.length < 2) {
        ctx.addIssue({
          code: "custom",
          path: ["participantNames"],
          message: "Skoring Bersama minimal diikuti oleh 2 nama peserta.",
        });
      }
    }
  });

export const arrowInputSchema = z.object({
  endNumber: z.coerce.number().int().min(1).max(24),
  participantId: z.string().optional().nullable(),
  inputMethod: z.enum(["button", "target_tap"]).default("button"),
  label: z.enum(VALID_ARROW_LABELS).optional(),
  coordX: z.coerce.number().min(-2).max(2).optional().nullable(),
  coordY: z.coerce.number().min(-2).max(2).optional().nullable(),
});

export const saveEndArrowSchema = z.object({
  inputMethod: z.enum(["button", "target_tap"]).default("button"),
  label: z.enum(VALID_ARROW_LABELS).optional(),
  coordX: z.coerce.number().min(-2).max(2).optional().nullable(),
  coordY: z.coerce.number().min(-2).max(2).optional().nullable(),
});

export const saveEndSchema = z.object({
  endNumber: z.coerce.number().int().min(1).max(24),
  participantId: z.string().optional().nullable(),
  arrows: z.array(saveEndArrowSchema).min(1).max(12).optional(),
  participantsEnds: z
    .array(
      z.object({
        participantId: z.string().min(1),
        arrows: z.array(saveEndArrowSchema).min(1).max(12),
      })
    )
    .optional(),
});
