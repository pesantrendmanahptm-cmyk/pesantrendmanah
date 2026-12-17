"use client";

import { useSyncExternalStore } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

const emptySubscribe = () => () => {};

function useIsMounted() {
  return useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
}

const GROUP_LINE_COLORS = [
  "#e6a800",
  "#2563eb",
  "#dc2626",
  "#16a34a",
  "#ea580c",
  "#7c3aed",
  "#0f172a",
  "#db2777",
];

function IndividualTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  const row = payload[0]?.payload;
  return (
    <div className="rounded-[12px] border border-[#eaeaea] bg-white px-[12px] py-[9px] text-[12px] shadow-[0_10px_28px_rgba(0,0,0,0.08)]">
      <p className="font-extrabold text-[#171717]">{row?.fullLabel || label}</p>
      <p className="mt-[2px] font-bold text-[#c28700]">Skor Rambahan: {row?.endScore ?? 0}</p>
      <p className="text-[#555]">Total Akumulasi: {row?.cumulativeScore ?? 0}</p>
    </div>
  );
}

function GroupTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-[12px] border border-[#eaeaea] bg-white px-[12px] py-[9px] text-[12px] shadow-[0_10px_28px_rgba(0,0,0,0.08)]">
      <p className="mb-[4px] font-extrabold text-[#171717]">{label}</p>
      <div className="space-y-[2px]">
        {payload.map((entry) => (
          <p key={entry.dataKey} className="flex items-center justify-between gap-[14px]">
            <span className="font-semibold" style={{ color: entry.color }}>
              {entry.name}
            </span>
            <span className="font-extrabold text-[#171717]">{entry.value} poin</span>
          </p>
        ))}
      </div>
    </div>
  );
}

/**
 * Grafik progres skor per rambahan untuk Scoring Individu dan Skoring Bersama.
 */
export function ScoringProgressChart({
  scoringMode = "individual",
  ends = [],
  participants = [],
  arrowsPerEnd = 6,
  height = 240,
}) {
  const mounted = useIsMounted();
  const maxEndScore = Math.max(10, Number(arrowsPerEnd || 6) * 10);

  if (!mounted) {
    return (
      <div
        className="w-full animate-pulse rounded-[14px] bg-[#f7f7f5]"
        style={{ height }}
      />
    );
  }

  if (scoringMode === "group" && participants.length > 0) {
    const endNumbersSet = new Set();
    for (const p of participants) {
      for (const end of p.ends || []) {
        if ((end.arrows || []).length > 0 || Number(end.endTotal ?? end.endScore ?? 0) > 0) {
          endNumbersSet.add(end.endNumber);
        }
      }
    }
    const endNumbers = Array.from(endNumbersSet).sort((a, b) => a - b);

    if (endNumbers.length === 0) {
      return (
        <div
          className="flex items-center justify-center rounded-[14px] border border-dashed border-[#e2e2dd] bg-[#fafaf8] px-[16px] text-center text-[13px] text-[#777]"
          style={{ height }}
        >
          Grafik perbandingan skor antar peserta akan muncul setelah rambahan pertama disimpan.
        </div>
      );
    }

    const chartData = endNumbers.map((endNum) => {
      const point = {
        label: `R${endNum}`,
        fullLabel: `Rambahan ke-${endNum}`,
      };
      for (const p of participants) {
        const end = (p.ends || []).find((e) => e.endNumber === endNum);
        const key = p.id || `p-${p.participantOrder}`;
        point[key] = end ? Number(end.endTotal ?? end.endScore ?? 0) : 0;
      }
      return point;
    });

    return (
      <div className="w-full" style={{ height }}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={chartData} margin={{ top: 10, right: 16, left: -14, bottom: 4 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#efefef" />
            <XAxis
              dataKey="label"
              tick={{ fill: "#666", fontSize: 12, fontWeight: 600 }}
              axisLine={{ stroke: "#e5e5e0" }}
            />
            <YAxis
              domain={[0, maxEndScore]}
              tick={{ fill: "#666", fontSize: 11 }}
              axisLine={{ stroke: "#e5e5e0" }}
            />
            <Tooltip content={<GroupTooltip />} />
            <Legend wrapperStyle={{ fontSize: 12, paddingTop: 6 }} />
            {participants.map((p, idx) => (
              <Line
                key={p.id || `p-${p.participantOrder}`}
                type="monotone"
                dataKey={p.id || `p-${p.participantOrder}`}
                name={p.participantName || p.displayName || `Peserta ${idx + 1}`}
                stroke={GROUP_LINE_COLORS[idx % GROUP_LINE_COLORS.length]}
                strokeWidth={2.5}
                dot={{ r: 4.5, strokeWidth: 2, fill: "#ffffff" }}
                activeDot={{ r: 6 }}
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
    );
  }

  const populatedEnds = [...(ends || [])]
    .filter((end) => (end.arrows || []).length > 0 || Number(end.endTotal ?? end.endScore ?? 0) > 0)
    .sort((a, b) => a.endNumber - b.endNumber);

  if (populatedEnds.length === 0) {
    return (
      <div
        className="flex items-center justify-center rounded-[14px] border border-dashed border-[#e2e2dd] bg-[#fafaf8] px-[16px] text-center text-[13px] text-[#777]"
        style={{ height }}
      >
        Grafik skor per rambahan akan tampil di sini setelah rambahan pertama disimpan.
      </div>
    );
  }

  const individualData = populatedEnds.reduce((acc, end) => {
    const prevRunning = acc.length > 0 ? acc[acc.length - 1].cumulativeScore : 0;
    const score = Number(end.endTotal ?? end.endScore ?? 0);
    return [
      ...acc,
      {
        label: `R${end.endNumber}`,
        fullLabel: `Rambahan ke-${end.endNumber}`,
        endScore: score,
        cumulativeScore: prevRunning + score,
      },
    ];
  }, []);

  return (
    <div className="w-full" style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={individualData} margin={{ top: 10, right: 16, left: -14, bottom: 4 }}>
          <defs>
            <linearGradient id="ptmScoringFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#ffc928" stopOpacity={0.42} />
              <stop offset="95%" stopColor="#ffc928" stopOpacity={0.04} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="#efefef" />
          <XAxis
            dataKey="label"
            tick={{ fill: "#666", fontSize: 12, fontWeight: 600 }}
            axisLine={{ stroke: "#e5e5e0" }}
          />
          <YAxis
            domain={[0, maxEndScore]}
            tick={{ fill: "#666", fontSize: 11 }}
            axisLine={{ stroke: "#e5e5e0" }}
          />
          <Tooltip content={<IndividualTooltip />} />
          <Area
            type="monotone"
            dataKey="endScore"
            name="Skor Rambahan"
            stroke="#e6a800"
            strokeWidth={2.5}
            fill="url(#ptmScoringFill)"
            dot={{ r: 5, fill: "#171717", stroke: "#ffc928", strokeWidth: 2 }}
            activeDot={{ r: 6.5 }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
