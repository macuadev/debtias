"use client";

import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import { formatGs } from "@/lib/money";

export function SpendChart({
  data,
}: {
  data: { label: string; spent: number; still_to_pay: number }[];
}) {
  if (!data.length) {
    return <p className="text-sm text-[var(--muted)]">Sin historial todavía.</p>;
  }

  const short = data.map((d) => ({
    ...d,
    label: d.label.replace("-20", "-"),
  }));

  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={short}>
          <defs>
            <linearGradient id="spent" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#3d9b7a" stopOpacity={0.55} />
              <stop offset="100%" stopColor="#3d9b7a" stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
          <XAxis dataKey="label" tick={{ fill: "#9bb0a6", fontSize: 11 }} axisLine={false} tickLine={false} />
          <YAxis
            tick={{ fill: "#9bb0a6", fontSize: 11 }}
            axisLine={false}
            tickLine={false}
            tickFormatter={(v) => `${Math.round(Number(v) / 1_000_000)}M`}
          />
          <Tooltip
            contentStyle={{ background: "#15201c", border: "1px solid #2a3d35", borderRadius: 12 }}
            labelStyle={{ color: "#e8f2ec" }}
            formatter={(value) => formatGs(Number(value ?? 0))}
          />
          <Area type="monotone" dataKey="spent" stroke="#4ec89a" fill="url(#spent)" strokeWidth={2} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
