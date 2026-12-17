/**
 * PesanTrendManah — Archery Scoring Calculation Engine
 * Pure, deterministic functions shared across client interactive UI & server validation.
 */

export const DEFAULT_RING_VALUES_10 = Object.freeze([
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
]);

export const DEFAULT_RING_VALUES_6 = Object.freeze([
  "X",
  "10",
  "9",
  "8",
  "7",
  "6",
  "5",
  "M",
]);

const TEN_RING_BANDS = Object.freeze([
  { label: "X", maxRadius: 0.05 },
  { label: "10", maxRadius: 0.1 },
  { label: "9", maxRadius: 0.2 },
  { label: "8", maxRadius: 0.3 },
  { label: "7", maxRadius: 0.4 },
  { label: "6", maxRadius: 0.5 },
  { label: "5", maxRadius: 0.6 },
  { label: "4", maxRadius: 0.7 },
  { label: "3", maxRadius: 0.8 },
  { label: "2", maxRadius: 0.9 },
  { label: "1", maxRadius: 1.0 },
]);

const SIX_RING_BANDS = Object.freeze([
  { label: "X", maxRadius: 1 / 12 },
  { label: "10", maxRadius: 1 / 6 },
  { label: "9", maxRadius: 2 / 6 },
  { label: "8", maxRadius: 3 / 6 },
  { label: "7", maxRadius: 4 / 6 },
  { label: "6", maxRadius: 5 / 6 },
  { label: "5", maxRadius: 1.0 },
]);

export const TARGET_GEOMETRIES = Object.freeze({
  Perpatri_10ring: TEN_RING_BANDS,
  WA_122cm_10ring: TEN_RING_BANDS,
  WA_80cm_10ring: TEN_RING_BANDS,
  Indonesian_Traditional: TEN_RING_BANDS,
  Field_Target: TEN_RING_BANDS,
  Custom: TEN_RING_BANDS,
  WA_80cm_6ring: SIX_RING_BANDS,
  WA_40cm_3spot: SIX_RING_BANDS,
});

export function buildEffectiveRule(sessionOrRule = {}) {
  const targetFace =
    sessionOrRule?.targetFace || sessionOrRule?.target_face || "Perpatri_10ring";
  const isSixRing = targetFace === "WA_80cm_6ring" || targetFace === "WA_40cm_3spot";
  return {
    ...sessionOrRule,
    targetFace,
    arrowsPerEnd: Number(
      sessionOrRule?.arrowsPerEnd ?? sessionOrRule?.arrows_per_end ?? 6
    ),
    totalEnds: Number(
      sessionOrRule?.totalEnds ?? sessionOrRule?.plannedEnds ?? sessionOrRule?.total_ends ?? sessionOrRule?.planned_ends ?? 5
    ),
    scoreFormat:
      sessionOrRule?.scoreFormat ||
      sessionOrRule?.score_format ||
      (isSixRing ? "10_to_5_m" : "x_10_to_1_m"),
    xValue: Number(sessionOrRule?.xValue ?? sessionOrRule?.x_value ?? 10),
    allowTargetTap: sessionOrRule?.allowTargetTap ?? sessionOrRule?.allow_target_tap ?? true,
    ringValues:
      Array.isArray(sessionOrRule?.ringValues) && sessionOrRule.ringValues.length > 0
        ? sessionOrRule.ringValues
        : Array.isArray(sessionOrRule?.ring_values) && sessionOrRule.ring_values.length > 0
        ? sessionOrRule.ring_values
        : isSixRing
        ? [...DEFAULT_RING_VALUES_6]
        : [...DEFAULT_RING_VALUES_10],
  };
}

/**
 * Mengambil daftar nilai ring yang valid dari sebuah konfigurasi aturan scoring.
 * @param {object} rule
 * @returns {string[]}
 */
export function getAllowedRings(rule) {
  if (Array.isArray(rule?.ringValues) && rule.ringValues.length > 0) {
    return rule.ringValues;
  }
  if (Array.isArray(rule?.ring_values) && rule.ring_values.length > 0) {
    return rule.ring_values;
  }
  if (rule?.scoreFormat === "10_to_5_m" || rule?.score_format === "10_to_5_m") {
    return [...DEFAULT_RING_VALUES_6];
  }
  return [...DEFAULT_RING_VALUES_10];
}

/**
 * Mengonversi label panah ('X', '10'..'1', 'M') menjadi data skor resmi berdasarkan aturan scoring.
 * @param {object} params
 * @param {string} params.label
 * @param {object} params.rule
 * @returns {{ label: string, numericValue: number, isX: boolean, isMiss: boolean }}
 */
export function resolveArrowValue({ label, rule }) {
  const normalizedLabel = String(label || "").trim().toUpperCase();
  const allowedRings = getAllowedRings(rule);

  if (!allowedRings.includes(normalizedLabel)) {
    throw new Error(
      `Nilai panah "${normalizedLabel}" tidak diizinkan oleh aturan "${rule?.name || rule?.code || "scoring"}".`
    );
  }

  if (normalizedLabel === "M") {
    return { label: "M", numericValue: 0, isX: false, isMiss: true };
  }

  if (normalizedLabel === "X") {
    const xVal = Number(rule?.xValue ?? rule?.x_value ?? 10);
    return {
      label: "X",
      numericValue: Number.isFinite(xVal) && xVal >= 10 ? xVal : 10,
      isX: true,
      isMiss: false,
    };
  }

  const parsed = Number.parseInt(normalizedLabel, 10);
  if (!Number.isInteger(parsed) || parsed < 1 || parsed > 10) {
    throw new Error(`Label skor panah tidak valid: ${normalizedLabel}`);
  }

  return {
    label: String(parsed),
    numericValue: parsed,
    isX: false,
    isMiss: false,
  };
}

/**
 * Menentukan skor panah dari koordinat tap target ternormalisasi [-1..1].
 * Pusat target adalah (0, 0) dan tepi ring terluar berjari-jari 1.0.
 * @param {object} params
 * @param {number} params.coordX
 * @param {number} params.coordY
 * @param {object} params.rule
 * @returns {{ label: string, numericValue: number, isX: boolean, isMiss: boolean, radius: number }}
 */
export function evaluateTargetTap({ coordX, coordY, rule }) {
  const allowTap = rule?.allowTargetTap ?? rule?.allow_target_tap ?? true;
  if (!allowTap) {
    throw new Error("Input posisi target tidak diaktifkan untuk aturan scoring ini.");
  }

  const x = Number(coordX);
  const y = Number(coordY);
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    throw new Error("Koordinat target harus berupa angka valid.");
  }

  const radius = Math.sqrt(x * x + y * y);
  const targetFace = rule?.targetFace || rule?.target_face || "WA_122cm_10ring";
  const bands = TARGET_GEOMETRIES[targetFace] || TEN_RING_BANDS;
  const allowedRings = getAllowedRings(rule);
  const scoreFormat = rule?.scoreFormat || rule?.score_format || "x_10_to_1_m";

  let matchedLabel = "M";
  for (const band of bands) {
    if (radius <= band.maxRadius) {
      matchedLabel = band.label;
      break;
    }
  }

  // Jika aturan tidak memakai ring X (mis. 10_to_1_m), konversi X menjadi 10
  if (matchedLabel === "X" && (scoreFormat === "10_to_1_m" || !allowedRings.includes("X"))) {
    matchedLabel = "10";
  }

  // Jika nilai ring tidak termasuk daftar ring_values aturan tersebut, anggap Miss (M)
  if (!allowedRings.includes(matchedLabel)) {
    matchedLabel = "M";
  }

  const resolved = resolveArrowValue({ label: matchedLabel, rule });
  return {
    ...resolved,
    radius: Number(radius.toFixed(4)),
  };
}

/**
 * Menghitung ringkasan skor untuk satu end.
 * @param {Array<{label: string, numericValue?: number, numeric_value?: number}>} arrows
 * @param {object} rule
 */
export function calculateEndSummary(arrows, rule) {
  const maxArrows = Number(rule?.arrowsPerEnd ?? rule?.arrows_per_end ?? 6);
  const safeArrows = Array.isArray(arrows) ? arrows : [];

  if (safeArrows.length > maxArrows) {
    throw new Error(`Jumlah panah dalam 1 end maksimal ${maxArrows} anak panah.`);
  }

  let endTotal = 0;
  let xCount = 0;
  let tenCount = 0;
  let missCount = 0;

  const normalizedArrows = safeArrows.map((arrow, index) => {
    const resolved = resolveArrowValue({ label: arrow.label, rule });
    endTotal += resolved.numericValue;
    if (resolved.isX) {
      xCount += 1;
      tenCount += 1; // Sesuai standar World Archery: X dihitung dalam jumlah 10+X
    } else if (resolved.label === "10") {
      tenCount += 1;
    } else if (resolved.isMiss) {
      missCount += 1;
    }

    return {
      ...arrow,
      arrowNumber: arrow.arrowNumber ?? arrow.arrow_number ?? index + 1,
      label: resolved.label,
      numericValue: resolved.numericValue,
      isX: resolved.isX,
      isMiss: resolved.isMiss,
    };
  });

  return {
    arrows: normalizedArrows,
    endTotal,
    xCount,
    tenCount,
    missCount,
  };
}

/**
 * Menghitung ulang seluruh end dan total akumulasi sesi scoring secara konsisten.
 * @param {object} params
 * @param {Array<{endNumber: number, arrows: Array}>} params.ends
 * @param {object} params.rule
 */
export function recalculateScoringSession({ ends, rule }) {
  const plannedEnds = Number(rule?.totalEnds ?? rule?.total_ends ?? 6);
  const arrowsPerEnd = Number(rule?.arrowsPerEnd ?? rule?.arrows_per_end ?? 6);
  const sortedEnds = [...(Array.isArray(ends) ? ends : [])].sort(
    (a, b) => a.endNumber - b.endNumber
  );

  if (sortedEnds.length > plannedEnds) {
    throw new Error(`Jumlah end melebihi batas aturan (${plannedEnds} end).`);
  }

  let runningTotal = 0;
  let totalX = 0;
  let totalTen = 0;
  let totalMiss = 0;
  let totalArrowsRecorded = 0;

  const computedEnds = sortedEnds.map((end) => {
    if (end.endNumber < 1 || end.endNumber > plannedEnds) {
      throw new Error(`Nomor end ${end.endNumber} di luar rentang 1..${plannedEnds}.`);
    }
    const summary = calculateEndSummary(end.arrows, rule);
    runningTotal += summary.endTotal;
    totalX += summary.xCount;
    totalTen += summary.tenCount;
    totalMiss += summary.missCount;
    totalArrowsRecorded += summary.arrows.length;

    return {
      endNumber: end.endNumber,
      arrows: summary.arrows,
      endTotal: summary.endTotal,
      runningTotal,
      xCount: summary.xCount,
      tenCount: summary.tenCount,
      missCount: summary.missCount,
    };
  });

  const maxPossibleArrows = plannedEnds * arrowsPerEnd;
  const averageArrow =
    totalArrowsRecorded > 0
      ? Number((runningTotal / totalArrowsRecorded).toFixed(2))
      : 0;

  const isComplete =
    computedEnds.length === plannedEnds &&
    computedEnds.every((end) => end.arrows.length === arrowsPerEnd);

  return {
    ends: computedEnds,
    totalScore: runningTotal,
    xCount: totalX,
    tenCount: totalTen,
    missCount: totalMiss,
    totalArrowsRecorded,
    maxPossibleArrows,
    averageArrow,
    isComplete,
  };
}

/**
 * Menambahkan 1 anak panah (via tombol skor atau tap target) lalu menghitung ulang sesi.
 */
export function addArrowToEnds({ ends, endNumber, arrowInput, rule }) {
  const arrowsPerEnd = Number(rule?.arrowsPerEnd ?? rule?.arrows_per_end ?? 6);
  const plannedEnds = Number(rule?.totalEnds ?? rule?.total_ends ?? 6);

  if (endNumber < 1 || endNumber > plannedEnds) {
    throw new Error(`Nomor end harus antara 1 dan ${plannedEnds}.`);
  }

  const evaluated =
    arrowInput.inputMethod === "target_tap"
      ? evaluateTargetTap({
          coordX: arrowInput.coordX,
          coordY: arrowInput.coordY,
          rule,
        })
      : resolveArrowValue({ label: arrowInput.label, rule });

  const nextEnds = (Array.isArray(ends) ? ends : []).map((end) => ({
    ...end,
    arrows: [...(end.arrows || [])],
  }));

  let targetEnd = nextEnds.find((e) => e.endNumber === endNumber);
  if (!targetEnd) {
    targetEnd = { endNumber, arrows: [] };
    nextEnds.push(targetEnd);
  }

  if (targetEnd.arrows.length >= arrowsPerEnd) {
    throw new Error(`End ${endNumber} sudah penuh (${arrowsPerEnd} anak panah).`);
  }

  targetEnd.arrows.push({
    arrowNumber: targetEnd.arrows.length + 1,
    label: evaluated.label,
    numericValue: evaluated.numericValue,
    isX: evaluated.isX,
    isMiss: evaluated.isMiss,
    inputMethod: arrowInput.inputMethod || "button",
    coordX: arrowInput.inputMethod === "target_tap" ? Number(arrowInput.coordX) : null,
    coordY: arrowInput.inputMethod === "target_tap" ? Number(arrowInput.coordY) : null,
  });

  return recalculateScoringSession({ ends: nextEnds, rule });
}

/**
 * Membatalkan (undo) anak panah terakhir yang dimasukkan pada sesi.
 */
export function undoLastArrow({ ends, rule }) {
  const nextEnds = [...(Array.isArray(ends) ? ends : [])]
    .sort((a, b) => a.endNumber - b.endNumber)
    .map((end) => ({
      ...end,
      arrows: [...(end.arrows || [])],
    }));

  for (let i = nextEnds.length - 1; i >= 0; i -= 1) {
    if (nextEnds[i].arrows.length > 0) {
      nextEnds[i].arrows.pop();
      break;
    }
  }

  const cleanedEnds = nextEnds.filter((end) => end.arrows.length > 0);
  return recalculateScoringSession({ ends: cleanedEnds, rule });
}

/**
 * Mengubah nilai anak panah tertentu dan menghitung ulang seluruh skor.
 */
export function editArrowInEnds({ ends, endNumber, arrowNumber, arrowInput, rule }) {
  const nextEnds = (Array.isArray(ends) ? ends : []).map((end) => ({
    ...end,
    arrows: [...(end.arrows || [])],
  }));

  const targetEnd = nextEnds.find((e) => e.endNumber === endNumber);
  if (!targetEnd) {
    throw new Error(`End ${endNumber} tidak ditemukan.`);
  }

  const idx = targetEnd.arrows.findIndex(
    (a, index) => (a.arrowNumber ?? a.arrow_number ?? index + 1) === arrowNumber
  );
  if (idx === -1) {
    throw new Error(`Anak panah ke-${arrowNumber} pada End ${endNumber} tidak ditemukan.`);
  }

  const evaluated =
    arrowInput.inputMethod === "target_tap"
      ? evaluateTargetTap({
          coordX: arrowInput.coordX,
          coordY: arrowInput.coordY,
          rule,
        })
      : resolveArrowValue({ label: arrowInput.label, rule });

  targetEnd.arrows[idx] = {
    arrowNumber,
    label: evaluated.label,
    numericValue: evaluated.numericValue,
    isX: evaluated.isX,
    isMiss: evaluated.isMiss,
    inputMethod: arrowInput.inputMethod || "button",
    coordX: arrowInput.inputMethod === "target_tap" ? Number(arrowInput.coordX) : null,
    coordY: arrowInput.inputMethod === "target_tap" ? Number(arrowInput.coordY) : null,
  };

  return recalculateScoringSession({ ends: nextEnds, rule });
}

/**
 * Menyimpan seluruh anak panah untuk 1 rambahan (mendukung tombol maupun tap target)
 * dan menghitung ulang seluruh skor sesi secara atomik.
 */
export function saveEndToEnds({ ends, endNumber, arrows, rule }) {
  const effectiveRule = buildEffectiveRule(rule);
  const arrowsPerEnd = effectiveRule.arrowsPerEnd;
  const plannedEnds = effectiveRule.totalEnds;

  if (endNumber < 1 || endNumber > plannedEnds) {
    throw new Error(`Nomor rambahan harus antara 1 dan ${plannedEnds}.`);
  }

  if (!Array.isArray(arrows) || arrows.length !== arrowsPerEnd) {
    throw new Error(
      `Rambahan ke-${endNumber} harus berisi tepat ${arrowsPerEnd} anak panah.`
    );
  }

  const evaluatedArrows = arrows.map((arrowInput, idx) => {
    const evaluated =
      arrowInput.inputMethod === "target_tap"
        ? evaluateTargetTap({
            coordX: arrowInput.coordX,
            coordY: arrowInput.coordY,
            rule: effectiveRule,
          })
        : resolveArrowValue({ label: arrowInput.label, rule: effectiveRule });

    return {
      arrowNumber: idx + 1,
      label: evaluated.label,
      numericValue: evaluated.numericValue,
      isX: evaluated.isX,
      isMiss: evaluated.isMiss,
      inputMethod: arrowInput.inputMethod || "button",
      coordX:
        arrowInput.inputMethod === "target_tap" &&
        arrowInput.coordX !== null &&
        arrowInput.coordX !== undefined
          ? Number(arrowInput.coordX)
          : null,
      coordY:
        arrowInput.inputMethod === "target_tap" &&
        arrowInput.coordY !== null &&
        arrowInput.coordY !== undefined
          ? Number(arrowInput.coordY)
          : null,
    };
  });

  const nextEnds = (Array.isArray(ends) ? ends : [])
    .filter((e) => e.endNumber !== endNumber)
    .map((e) => ({ ...e, arrows: [...(e.arrows || [])] }));

  nextEnds.push({ endNumber, arrows: evaluatedArrows });
  return recalculateScoringSession({ ends: nextEnds, rule: effectiveRule });
}
