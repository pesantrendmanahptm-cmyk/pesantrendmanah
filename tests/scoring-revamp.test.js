import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { ROLES } from "../src/lib/permissions/constants.js";
import { AuthorizationError } from "../src/lib/permissions/guard.js";
import { resetDummyStore } from "../src/lib/store/dummy-store.js";
import {
  buildEffectiveRule,
  evaluateTargetTap,
  saveEndToEnds,
} from "../src/features/scoring/engine.js";
import { createScoringSessionSchema, saveEndSchema } from "../src/schemas/scoring.js";
import {
  createScoringSession,
  getLeaderboardData,
  getScoringSessionById,
  mutateScoringSessionArrows,
} from "../src/repositories/scoring-repository.js";

const memberActor = {
  isAuthenticated: true,
  userId: "user-member-1",
  role: ROLES.MEMBER,
  status: "active",
  athleteId: "ath-1",
  coachId: null,
  fullName: "Rania Putri",
};

const otherMemberActor = {
  isAuthenticated: true,
  userId: "user-member-2",
  role: ROLES.MEMBER,
  status: "active",
  athleteId: "ath-2",
  coachId: null,
  fullName: "Fajar Pratama",
};

let savedUrl;
let savedPub;
let savedAnon;

beforeEach(() => {
  savedUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  savedPub = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  savedAnon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  delete process.env.NEXT_PUBLIC_SUPABASE_URL;
  delete process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  resetDummyStore();
});

afterEach(() => {
  if (savedUrl !== undefined) process.env.NEXT_PUBLIC_SUPABASE_URL = savedUrl;
  if (savedPub !== undefined) process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = savedPub;
  if (savedAnon !== undefined) process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = savedAnon;
});

describe("Target 10 Ring PERPATRI & SaveEnd Engine", () => {
  it("menilai ketukan target face Perpatri_10ring dari pusat X hingga luar M secara akurat", () => {
    const rule = buildEffectiveRule({
      targetFace: "Perpatri_10ring",
      arrowsPerEnd: 3,
      totalEnds: 2,
    });

    expect(evaluateTargetTap({ coordX: 0, coordY: 0.02, rule }).label).toBe("X");
    expect(evaluateTargetTap({ coordX: 0.08, coordY: 0, rule }).label).toBe("10");
    expect(evaluateTargetTap({ coordX: 0.15, coordY: 0, rule }).label).toBe("9");
    expect(evaluateTargetTap({ coordX: 0.35, coordY: 0, rule }).label).toBe("7");
    expect(evaluateTargetTap({ coordX: 0.95, coordY: 0, rule }).label).toBe("1");
    expect(evaluateTargetTap({ coordX: 1.04, coordY: 0, rule }).label).toBe("M");
  });

  it("saveEndToEnds menyimpan dan memperbarui rambahan beserta total akumulasi secara deterministik", () => {
    const rule = buildEffectiveRule({
      targetFace: "Perpatri_10ring",
      arrowsPerEnd: 3,
      totalEnds: 3,
    });

    const step1 = saveEndToEnds({
      ends: [],
      endNumber: 1,
      arrows: [{ label: "X" }, { label: "10" }, { label: "9" }],
      rule,
    });
    expect(step1.ends).toHaveLength(1);
    expect(step1.totalScore).toBe(29);
    expect(step1.xCount).toBe(1);

    const step2 = saveEndToEnds({
      ends: step1.ends,
      endNumber: 2,
      arrows: [{ label: "8" }, { label: "7" }, { label: "M" }],
      rule,
    });
    expect(step2.ends).toHaveLength(2);
    expect(step2.ends[1].endTotal).toBe(15);
    expect(step2.ends[1].runningTotal).toBe(44);
    expect(step2.totalScore).toBe(44);
    expect(step2.missCount).toBe(1);
  });
});

describe("Validasi Skema Skoring Individu & Bersama", () => {
  it("menerima payload sesi kustom Scoring Individu dan menolak Skoring Bersama < 2 peserta", () => {
    const validIndiv = createScoringSessionSchema.safeParse({
      scoringMode: "individual",
      sessionTitle: "Latihan Pagi 18m",
      distanceMeters: 18,
      arrowsPerEnd: 3,
      totalEnds: 2,
      discipline: "Barebow Standart",
      targetFace: "Perpatri_10ring",
    });
    expect(validIndiv.success).toBe(true);

    const invalidGroup = createScoringSessionSchema.safeParse({
      scoringMode: "group",
      sessionTitle: "Latber Kelompok",
      distanceMeters: 20,
      arrowsPerEnd: 3,
      totalEnds: 2,
      discipline: "Barebow Tradisi",
      participantNames: ["Rania Putri"],
    });
    expect(invalidGroup.success).toBe(false);

    const validEndSave = saveEndSchema.safeParse({
      endNumber: 1,
      arrows: [
        { inputMethod: "button", label: "X" },
        { inputMethod: "button", label: "9" },
        { inputMethod: "button", label: "8" },
      ],
    });
    expect(validEndSave.success).toBe(true);
  });
});

describe("Alur Scoring Individu & Skoring Bersama di Repository", () => {
  it("menjalankan alur lengkap Scoring Individu: setup -> simpan rambahan 1 & 2 -> selesaikan + isolasi kepemilikan", async () => {
    const parsed = createScoringSessionSchema.parse({
      scoringMode: "individual",
      sessionTitle: "Sesi Pagi Target PERPATRI",
      distanceMeters: 30,
      arrowsPerEnd: 3,
      totalEnds: 2,
      discipline: "Busur Perpani",
      targetFace: "Perpatri_10ring",
    });

    const created = await createScoringSession(memberActor, parsed);
    expect(created.sessionTitle).toBe("Sesi Pagi Target PERPATRI");
    expect(created.scoringMode).toBe("individual");
    expect(created.targetFace).toBe("Perpatri_10ring");
    expect(created.status).toBe("in_progress");

    const afterEnd1 = await mutateScoringSessionArrows(memberActor, created.id, {
      type: "save_end",
      endNumber: 1,
      arrows: [
        { inputMethod: "button", label: "X" },
        { inputMethod: "button", label: "10" },
        { inputMethod: "button", label: "9" },
      ],
    });
    expect(afterEnd1.ends).toHaveLength(1);
    expect(afterEnd1.totalScore).toBe(29);
    expect(afterEnd1.isComplete).toBe(false);

    const afterEnd2 = await mutateScoringSessionArrows(memberActor, created.id, {
      type: "save_end",
      endNumber: 2,
      arrows: [
        { inputMethod: "target_tap", coordX: 0.35, coordY: 0 },
        { inputMethod: "button", label: "8" },
        { inputMethod: "button", label: "10" },
      ],
    });
    expect(afterEnd2.ends).toHaveLength(2);
    expect(afterEnd2.totalScore).toBe(54);
    expect(afterEnd2.isComplete).toBe(true);

    const completed = await mutateScoringSessionArrows(memberActor, created.id, {
      type: "complete",
    });
    expect(completed.status).toBe("completed");

    // Member lain tidak boleh membaca atau memodifikasi sesi milik member 1
    const otherRead = await getScoringSessionById(otherMemberActor, created.id);
    expect(otherRead).toEqual({ forbidden: true });
    await expect(
      mutateScoringSessionArrows(otherMemberActor, created.id, {
        type: "save_end",
        endNumber: 1,
        arrows: [{ inputMethod: "button", label: "M" }],
      })
    ).rejects.toThrow(AuthorizationError);
  });

  it("menjalankan alur lengkap Skoring Bersama multi-peserta tanpa mencemari leaderboard klub", async () => {
    const parsed = createScoringSessionSchema.parse({
      scoringMode: "group",
      sessionTitle: "Latber Barebow Berdua",
      distanceMeters: 20,
      arrowsPerEnd: 3,
      totalEnds: 2,
      discipline: "Barebow Standart",
      targetFace: "Perpatri_10ring",
      participantNames: ["Rania Putri", "Budi Santoso"],
    });

    const created = await createScoringSession(memberActor, parsed);
    expect(created.scoringMode).toBe("group");
    expect(created.participants).toHaveLength(2);

    const [p1, p2] = created.participants;

    const afterEnd1 = await mutateScoringSessionArrows(memberActor, created.id, {
      type: "save_end",
      endNumber: 1,
      participantsEnds: [
        {
          participantId: p1.id,
          arrows: [
            { inputMethod: "button", label: "10" },
            { inputMethod: "button", label: "9" },
            { inputMethod: "button", label: "8" },
          ],
        },
        {
          participantId: p2.id,
          arrows: [
            { inputMethod: "button", label: "X" },
            { inputMethod: "button", label: "10" },
            { inputMethod: "button", label: "10" },
          ],
        },
      ],
    });

    const p1End1 = afterEnd1.participants.find((p) => p.id === p1.id);
    const p2End1 = afterEnd1.participants.find((p) => p.id === p2.id);
    expect(p1End1.totalScore).toBe(27);
    expect(p2End1.totalScore).toBe(30);
    expect(afterEnd1.totalScore).toBe(30);

    const afterEnd2 = await mutateScoringSessionArrows(memberActor, created.id, {
      type: "save_end",
      endNumber: 2,
      participantsEnds: [
        {
          participantId: p1.id,
          arrows: [
            { inputMethod: "button", label: "9" },
            { inputMethod: "button", label: "9" },
            { inputMethod: "button", label: "9" },
          ],
        },
        {
          participantId: p2.id,
          arrows: [
            { inputMethod: "button", label: "X" },
            { inputMethod: "button", label: "9" },
            { inputMethod: "button", label: "8" },
          ],
        },
      ],
    });
    expect(afterEnd2.isComplete).toBe(true);

    const completed = await mutateScoringSessionArrows(memberActor, created.id, {
      type: "complete",
    });
    expect(completed.status).toBe("completed");
    expect(completed.totalScore).toBe(57);

    // Pastikan sesi group tidak masuk ke leaderboard klub individu
    const leaderboard = await getLeaderboardData(memberActor);
    const leaked = (leaderboard.topSessions || []).find((s) => s.id === created.id);
    expect(leaked).toBeUndefined();
  });
});
