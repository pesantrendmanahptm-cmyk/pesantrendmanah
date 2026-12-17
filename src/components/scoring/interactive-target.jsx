"use client";

import { useState } from "react";

const PERPATRI_RINGS = [
  { label: "1", r: 100, fill: "#00a6eb", stroke: "#0f172a", strokeWidth: 0.7, textColor: "#0f172a", labelRadius: 95 },
  { label: "2", r: 90, fill: "#00a6eb", stroke: "#ffffff", strokeWidth: 0.65, textColor: "#0f172a", labelRadius: 85 },
  { label: "3", r: 80, fill: "#ffffff", stroke: "#171717", strokeWidth: 0.7, textColor: "#171717", labelRadius: 75 },
  { label: "4", r: 70, fill: "#ffffff", stroke: "#171717", strokeWidth: 0.6, textColor: "#171717", labelRadius: 65 },
  { label: "5", r: 60, fill: "#e61e2a", stroke: "#171717", strokeWidth: 0.7, textColor: "#111312", labelRadius: 55 },
  { label: "6", r: 50, fill: "#e61e2a", stroke: "#171717", strokeWidth: 0.6, textColor: "#111312", labelRadius: 45 },
  { label: "7", r: 40, fill: "#111312", stroke: "#ffffff", strokeWidth: 0.6, textColor: "#ffffff", labelRadius: 35 },
  { label: "8", r: 30, fill: "#111312", stroke: "#ffffff", strokeWidth: 0.6, textColor: "#ffffff", labelRadius: 25 },
  { label: "9", r: 20, fill: "#fff200", stroke: "#171717", strokeWidth: 0.6, textColor: "#111312", labelRadius: 15 },
  { label: "10", r: 10, fill: "#fff200", stroke: "#171717", strokeWidth: 0.6, textColor: "#111312", labelRadius: 7.4 },
  { label: "X", r: 5, fill: "#fff200", stroke: "#171717", strokeWidth: 0.55, textColor: "#111312", labelRadius: 0 },
];

const WA_TEN_RINGS = [
  { label: "1", r: 100, fill: "#ffffff", stroke: "#171717", strokeWidth: 0.7, textColor: "#171717", labelRadius: 95 },
  { label: "2", r: 90, fill: "#ffffff", stroke: "#171717", strokeWidth: 0.6, textColor: "#171717", labelRadius: 85 },
  { label: "3", r: 80, fill: "#111312", stroke: "#ffffff", strokeWidth: 0.6, textColor: "#ffffff", labelRadius: 75 },
  { label: "4", r: 70, fill: "#111312", stroke: "#ffffff", strokeWidth: 0.6, textColor: "#ffffff", labelRadius: 65 },
  { label: "5", r: 60, fill: "#00a6eb", stroke: "#171717", strokeWidth: 0.6, textColor: "#0f172a", labelRadius: 55 },
  { label: "6", r: 50, fill: "#00a6eb", stroke: "#171717", strokeWidth: 0.6, textColor: "#0f172a", labelRadius: 45 },
  { label: "7", r: 40, fill: "#e61e2a", stroke: "#171717", strokeWidth: 0.6, textColor: "#ffffff", labelRadius: 35 },
  { label: "8", r: 30, fill: "#e61e2a", stroke: "#171717", strokeWidth: 0.6, textColor: "#ffffff", labelRadius: 25 },
  { label: "9", r: 20, fill: "#fff200", stroke: "#171717", strokeWidth: 0.6, textColor: "#111312", labelRadius: 15 },
  { label: "10", r: 10, fill: "#fff200", stroke: "#171717", strokeWidth: 0.6, textColor: "#111312", labelRadius: 7.4 },
  { label: "X", r: 5, fill: "#fff200", stroke: "#171717", strokeWidth: 0.55, textColor: "#111312", labelRadius: 0 },
];

const WA_SIX_RINGS = [
  { label: "5", r: 100, fill: "#00a6eb", stroke: "#171717", strokeWidth: 0.7, textColor: "#0f172a", labelRadius: 91 },
  { label: "6", r: 83.33, fill: "#00a6eb", stroke: "#171717", strokeWidth: 0.6, textColor: "#0f172a", labelRadius: 75 },
  { label: "7", r: 66.67, fill: "#e61e2a", stroke: "#171717", strokeWidth: 0.6, textColor: "#ffffff", labelRadius: 58 },
  { label: "8", r: 50, fill: "#e61e2a", stroke: "#171712", strokeWidth: 0.6, textColor: "#ffffff", labelRadius: 41 },
  { label: "9", r: 33.33, fill: "#fff200", stroke: "#171717", strokeWidth: 0.6, textColor: "#111312", labelRadius: 25 },
  { label: "10", r: 16.67, fill: "#fff200", stroke: "#171717", strokeWidth: 0.6, textColor: "#111312", labelRadius: 12 },
  { label: "X", r: 8.33, fill: "#fff200", stroke: "#171717", strokeWidth: 0.55, textColor: "#111312", labelRadius: 0 },
];

function getRingsForTarget(targetFace) {
  if (targetFace === "WA_80cm_6ring" || targetFace === "WA_40cm_3spot") {
    return WA_SIX_RINGS;
  }
  if (targetFace === "WA_80cm_10ring" || targetFace === "WA_122cm_10ring") {
    return WA_TEN_RINGS;
  }
  return PERPATRI_RINGS;
}

export function getTargetFaceLabel(targetFace) {
  if (targetFace === "Perpatri_10ring") return "10 Ring PERPATRI";
  if (targetFace === "WA_80cm_6ring") return "6 Ring WA 80cm";
  if (targetFace === "WA_40cm_3spot") return "3-Spot WA 40cm";
  if (targetFace === "WA_80cm_10ring") return "10 Ring WA 80cm";
  if (targetFace === "WA_122cm_10ring") return "10 Ring WA 122cm";
  return "10 Ring PERPATRI";
}

export function InteractiveArcheryTarget({
  targetFace = "Perpatri_10ring",
  allowTargetTap = true,
  arrows = [],
  disabled = false,
  onTargetTap,
}) {
  const [hoverPoint, setHoverPoint] = useState(null);
  const rings = getRingsForTarget(targetFace);
  const isPerpatri =
    targetFace === "Perpatri_10ring" ||
    (!targetFace?.startsWith("WA_") && targetFace !== "Field_Target");
  const canClick = allowTargetTap && !disabled && typeof onTargetTap === "function";

  function toNormalizedCoords(event) {
    const rect = event.currentTarget.getBoundingClientRect();
    const px = ((event.clientX - rect.left) / rect.width) * 224 - 112;
    const py = ((event.clientY - rect.top) / rect.height) * 224 - 112;
    const coordX = Number(Math.max(-1.12, Math.min(1.12, px / 100)).toFixed(4));
    const coordY = Number(Math.max(-1.12, Math.min(1.12, py / 100)).toFixed(4));
    return { coordX, coordY, px, py };
  }

  function handlePointerDown(event) {
    if (!canClick) return;
    const { coordX, coordY } = toNormalizedCoords(event);
    onTargetTap({ coordX, coordY });
  }

  function handlePointerMove(event) {
    if (!canClick) {
      if (hoverPoint) setHoverPoint(null);
      return;
    }
    const { px, py } = toNormalizedCoords(event);
    setHoverPoint({ x: px, y: py });
  }

  return (
    <div className="flex flex-col items-center gap-[10px]">
      <div className="relative w-full max-w-[340px] sm:max-w-[380px] aspect-square rounded-[20px] border border-[#eaeaea] bg-white p-[10px] shadow-[0_6px_24px_rgba(0,0,0,0.06)]">
        <svg
          viewBox="-112 -112 224 224"
          className={`h-full w-full select-none touch-manipulation ${
            canClick ? "cursor-crosshair" : "cursor-default opacity-85"
          }`}
          role="img"
          aria-label={`Target face ${getTargetFaceLabel(targetFace)}`}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerLeave={() => setHoverPoint(null)}
        >
          {/* Area Miss (M) di luar lingkaran ring 1 */}
          <rect x="-112" y="-112" width="224" height="224" rx="10" fill="#ffffff" />

          {rings.map((ring) => (
            <g key={ring.label}>
              <circle
                cx="0"
                cy="0"
                r={ring.r}
                fill={ring.fill}
                stroke={ring.stroke}
                strokeWidth={ring.strokeWidth}
              />
              {ring.label !== "X" ? (
                <text
                  x={ring.labelRadius}
                  y="1.6"
                  textAnchor="middle"
                  fontSize={ring.label === "10" ? "4.6" : "5.4"}
                  fontWeight="800"
                  fill={ring.textColor}
                  pointerEvents="none"
                >
                  {ring.label}
                </text>
              ) : null}
            </g>
          ))}

          {/* Crosshair pusat (X) */}
          <line x1="-2.3" y1="0" x2="2.3" y2="0" stroke="#171717" strokeWidth="0.55" pointerEvents="none" />
          <line x1="0" y1="-2.3" x2="0" y2="2.3" stroke="#171717" strokeWidth="0.55" pointerEvents="none" />

          {/* Preview posisi kursor saat hover */}
          {hoverPoint ? (
            <circle
              cx={hoverPoint.x}
              cy={hoverPoint.y}
              r="3.8"
              fill="none"
              stroke="#ff9b24"
              strokeWidth="1.2"
              strokeDasharray="1.8 1.5"
              pointerEvents="none"
            />
          ) : null}

          {/* Pin panah yang sudah diinput */}
          {arrows
            .filter((arrow) => arrow.coordX != null && arrow.coordY != null)
            .map((arrow) => {
              const cx = Number(arrow.coordX) * 100;
              const cy = Number(arrow.coordY) * 100;
              return (
                <g key={arrow.id || arrow.arrowNumber} pointerEvents="none">
                  <circle cx={cx} cy={cy} r="5.2" fill="#171717" stroke="#ffc928" strokeWidth="1.4" />
                  <text
                    x={cx}
                    y={cy + 1.8}
                    textAnchor="middle"
                    fontSize="4.8"
                    fontWeight="800"
                    fill="#ffc928"
                  >
                    {arrow.arrowNumber}
                  </text>
                </g>
              );
            })}
        </svg>

        <span className="pointer-events-none absolute right-[14px] top-[12px] rounded-[7px] bg-[#171717]/8 px-[7px] py-[2px] text-[10px] font-bold text-[#171717]">
          M (Luar Ring)
        </span>
      </div>

      {/* Keterangan zona warna PERPATRI */}
      <div className="flex flex-wrap items-center justify-center gap-[6px] text-[11px] font-semibold text-[#666]">
        <span className="rounded-full bg-[#fff200] px-[8px] py-[2px] text-[#111312] ring-1 ring-[#e5d400]">
          X, 10, 9 Kuning
        </span>
        <span
          className={`rounded-full px-[8px] py-[2px] ring-1 ${
            isPerpatri
              ? "bg-[#111312] text-white ring-[#111312]"
              : "bg-[#e61e2a] text-white ring-[#e61e2a]"
          }`}
        >
          {isPerpatri ? "8, 7 Hitam" : "8, 7 Merah"}
        </span>
        <span
          className={`rounded-full px-[8px] py-[2px] ring-1 ${
            isPerpatri
              ? "bg-[#e61e2a] text-white ring-[#e61e2a]"
              : "bg-[#00a6eb] text-white ring-[#00a6eb]"
          }`}
        >
          {isPerpatri ? "6, 5 Merah" : "6, 5 Biru"}
        </span>
        <span
          className={`rounded-full px-[8px] py-[2px] ring-1 ${
            isPerpatri
              ? "bg-white text-[#171717] ring-[#d4d4d4]"
              : "bg-[#111312] text-white ring-[#111312]"
          }`}
        >
          {isPerpatri ? "4, 3 Putih" : "4, 3 Hitam"}
        </span>
        <span
          className={`rounded-full px-[8px] py-[2px] ring-1 ${
            isPerpatri
              ? "bg-[#00a6eb] text-white ring-[#00a6eb]"
              : "bg-white text-[#171717] ring-[#d4d4d4]"
          }`}
        >
          {isPerpatri ? "2, 1 Biru" : "2, 1 Putih"}
        </span>
      </div>
    </div>
  );
}
