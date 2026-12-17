"use client";

import { useSyncExternalStore } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

const emptySubscribe = () => () => {};

/**
 * Grafik area performa mingguan mengikuti warna dan skala Figma (02 · Dasbor Super Admin).
 */
export function WeeklyPerformanceChart({
  data,
  dataKey = "avgScore",
  xKey = "day",
  domain = [200, 300],
  height = 220,
}) {
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  if (!mounted) {
    return <div style={{ height }} className="w-full animate-pulse rounded-[10px] bg-[#f6f5f2]" />;
  }

  if (!Array.isArray(data) || data.length === 0) {
    return (
      <div
        style={{ height }}
        className="flex w-full items-center justify-center rounded-[10px] bg-[#f6f5f2] text-[12px] font-semibold text-[#62675d]"
      >
        Belum ada data performa untuk ditampilkan.
      </div>
    );
  }

  return (
    <div style={{ width: "100%", height }}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 12, left: -18, bottom: 0 }}>
          <defs>
            <linearGradient id="ptmScoreFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#d96426" stopOpacity={0.22} />
              <stop offset="95%" stopColor="#d96426" stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#eceae3" />
          <XAxis
            dataKey={xKey}
            axisLine={false}
            tickLine={false}
            tick={{ fill: "#62675d", fontSize: 11, fontWeight: 600 }}
          />
          <YAxis
            domain={domain}
            axisLine={false}
            tickLine={false}
            tick={{ fill: "#62675d", fontSize: 10, fontWeight: 600 }}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: "#ffffff",
              borderColor: "#e7e6e0",
              borderRadius: "10px",
              fontSize: "12px",
              fontWeight: 700,
              color: "#1d221e",
            }}
          />
          <Area
            type="monotone"
            dataKey={dataKey}
            name="Rata-rata skor"
            stroke="#d96426"
            strokeWidth={2.5}
            fill="url(#ptmScoreFill)"
            dot={{ r: 3.5, fill: "#ffffff", stroke: "#d96426", strokeWidth: 2 }}
            activeDot={{ r: 5, fill: "#ffda42", stroke: "#1d221e", strokeWidth: 2 }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
