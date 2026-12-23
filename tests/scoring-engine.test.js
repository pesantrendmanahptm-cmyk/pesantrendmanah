import { describe, expect, it } from "vitest";
import {
  addArrowToEnds,
  editArrowInEnds,
  evaluateTargetTap,
  recalculateScoringSession,
  resolveArrowValue,
  undoLastArrow,
} from "../src/features/scoring/engine.js";

const recurveRule = {
  code: "PTM-PERPANI-70M",
  name: "Busur Perpani Outdoor 70m",
  discipline: "Busur Perpani",
  targetFace: "WA_122cm_10ring",
  distanceMeters: 70,
  arrowsPerEnd: 6,
  totalEnds: 6,
  scoreFormat: "x_10_to_1_m",
  xValue: 10,
  allowTargetTap: true,
  ringValues: ["X", "10", "9", "8", "7", "6", "5", "4", "3", "2", "1", "M"],
};

const compound6RingRule = {
  code: "PTM-JEMP-30M",
  name: "Jemparingan 30m 6-Ring",
  discipline: "Jemparingan",
  targetFace: "WA_80cm_6ring",
  distanceMeters: 30,
  arrowsPerEnd: 3,
  totalEnds: 2,
  scoreFormat: "10_to_5_m",
  xValue: 10,
  allowTargetTap: true,
  ringValues: ["X", "10", "9", "8", "7", "6", "5", "M"],
};

describe("Archery Scoring Engine", () => {
  it("resolves X, 10..1, and M according to rule configuration", () => {
    expect(resolveArrowValue({ label: "x", rule: recurveRule })).toEqual({
      label: "X",
      numericValue: 10,
      isX: true,
      isMiss: false,
    });
    expect(resolveArrowValue({ label: "9", rule: recurveRule })).toEqual({
      label: "9",
      numericValue: 9,
      isX: false,
      isMiss: false,
    });
    expect(resolveArrowValue({ label: "M", rule: recurveRule })).toEqual({
      label: "M",
      numericValue: 0,
      isX: false,
      isMiss: true,
    });
  });

  it("rejects arrow values not permitted by a discipline's scoring rule", () => {
    expect(() => resolveArrowValue({ label: "4", rule: compound6RingRule })).toThrow();
    expect(() => resolveArrowValue({ label: "11", rule: recurveRule })).toThrow();
  });

  it("maps concentric target tap coordinates accurately for 10-ring and 6-ring targets", () => {
    expect(evaluateTargetTap({ coordX: 0.01, coordY: 0.02, rule: recurveRule }).label).toBe("X");
    expect(evaluateTargetTap({ coordX: 0.08, coordY: 0.0, rule: recurveRule }).label).toBe("10");
    expect(evaluateTargetTap({ coordX: 0.25, coordY: 0.0, rule: recurveRule }).label).toBe("8");
    expect(evaluateTargetTap({ coordX: 1.05, coordY: 0.0, rule: recurveRule }).label).toBe("M");

    // On 6-ring target, radius 0.90 is inside ring 5; radius 1.02 is M
    expect(evaluateTargetTap({ coordX: 0.9, coordY: 0.0, rule: compound6RingRule }).label).toBe("5");
    expect(evaluateTargetTap({ coordX: 1.02, coordY: 0.0, rule: compound6RingRule }).label).toBe("M");
  });

  it("accumulates end totals, running totals, X/10/M counts, undo, and edit accurately", () => {
    let session = recalculateScoringSession({ ends: [], rule: compound6RingRule });

    session = addArrowToEnds({
      ends: session.ends,
      endNumber: 1,
      arrowInput: { inputMethod: "button", label: "X" },
      rule: compound6RingRule,
    });
    session = addArrowToEnds({
      ends: session.ends,
      endNumber: 1,
      arrowInput: { inputMethod: "button", label: "10" },
      rule: compound6RingRule,
    });
    session = addArrowToEnds({
      ends: session.ends,
      endNumber: 1,
      arrowInput: { inputMethod: "target_tap", coordX: 0.35, coordY: 0 },
      rule: compound6RingRule,
    });

    expect(session.totalScore).toBe(28); // X(10) + 10 + 8
    expect(session.xCount).toBe(1);
    expect(session.tenCount).toBe(2); // X + 10
    expect(session.isComplete).toBe(false);

    // Undo last arrow (8)
    session = undoLastArrow({ ends: session.ends, rule: compound6RingRule });
    expect(session.totalScore).toBe(20);
    expect(session.totalArrowsRecorded).toBe(2);

    // Finish End 1 with M, then complete End 2
    session = addArrowToEnds({
      ends: session.ends,
      endNumber: 1,
      arrowInput: { inputMethod: "button", label: "M" },
      rule: compound6RingRule,
    });
    session = addArrowToEnds({
      ends: session.ends,
      endNumber: 2,
      arrowInput: { inputMethod: "button", label: "9" },
      rule: compound6RingRule,
    });
    session = addArrowToEnds({
      ends: session.ends,
      endNumber: 2,
      arrowInput: { inputMethod: "button", label: "9" },
      rule: compound6RingRule,
    });
    session = addArrowToEnds({
      ends: session.ends,
      endNumber: 2,
      arrowInput: { inputMethod: "button", label: "10" },
      rule: compound6RingRule,
    });

    expect(session.totalScore).toBe(48);
    expect(session.ends[0].endTotal).toBe(20);
    expect(session.ends[1].endTotal).toBe(28);
    expect(session.ends[1].runningTotal).toBe(48);
    expect(session.missCount).toBe(1);
    expect(session.isComplete).toBe(true);
    expect(session.averageArrow).toBe(8);

    // Edit End 1 Arrow 3 from M -> 9
    session = editArrowInEnds({
      ends: session.ends,
      endNumber: 1,
      arrowNumber: 3,
      arrowInput: { inputMethod: "button", label: "9" },
      rule: compound6RingRule,
    });

    expect(session.totalScore).toBe(57);
    expect(session.missCount).toBe(0);
    expect(session.ends[0].endTotal).toBe(29);
    expect(session.ends[1].runningTotal).toBe(57);
  });

  it("prevents adding more arrows than arrowsPerEnd", () => {
    let session = recalculateScoringSession({ ends: [], rule: compound6RingRule });
    for (let i = 0; i < 3; i += 1) {
      session = addArrowToEnds({
        ends: session.ends,
        endNumber: 1,
        arrowInput: { inputMethod: "button", label: "10" },
        rule: compound6RingRule,
      });
    }

    expect(() =>
      addArrowToEnds({
        ends: session.ends,
        endNumber: 1,
        arrowInput: { inputMethod: "button", label: "10" },
        rule: compound6RingRule,
      })
    ).toThrow();
  });
});
