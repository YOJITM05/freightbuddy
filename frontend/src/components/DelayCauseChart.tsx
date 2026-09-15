import React from "react";
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { HaltReasonBreakdownEntry } from "../types/analytics";

interface DelayCauseChartProps {
  data: HaltReasonBreakdownEntry[];
}

const CATEGORY_COLOR: Record<string, string> = {
  Operating: "#fbbf24",
  Traffic: "#38bdf8",
  "S&T Division": "#a78bfa",
  "Electrical Traction": "#f472b6",
  Mechanical: "#ef4444",
  Engineering: "#34d399",
  Operational: "#fbbf24",
  Technical: "#ef4444",
  Infrastructure: "#38bdf8",
};

export function DelayCauseChart({ data }: DelayCauseChartProps) {
  const chartData = data.map((entry) => {
    // Truncate long labels for Y-axis display
    const shortLabel =
      entry.label.length > 42 ? entry.label.substring(0, 40) + "…" : entry.label;
    return {
      fullLabel: entry.label,
      label: shortLabel,
      delay_hours: Math.round((entry.total_delay_minutes / 60) * 10) / 10,
      category: entry.category || "Operational",
      halt_count: entry.halt_count,
    };
  });

  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5 shadow-xl">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="font-bold text-sm text-slate-100">Delay Cause Analysis (Hours)</h3>
          <p className="text-xs text-slate-400">Total accumulated halt duration by Indian Railways operational category</p>
        </div>
      </div>

      <ResponsiveContainer width="100%" height={380}>
        <BarChart data={chartData} layout="vertical" margin={{ left: 10, right: 30, top: 10, bottom: 10 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" horizontal={false} />
          <XAxis type="number" stroke="#64748b" fontSize={11} tickLine={false} axisLine={{ stroke: '#334155' }} />
          <YAxis
            type="category"
            dataKey="label"
            stroke="#94a3b8"
            fontSize={11}
            width={240}
            tickLine={false}
            axisLine={{ stroke: '#334155' }}
          />
          <Tooltip
            contentStyle={{ background: "#0f172a", border: "1px solid #334155", borderRadius: "0.75rem", fontSize: 12 }}
            formatter={(value: number, _name: any, item: any) => [
              `${value} hrs (${item.payload.halt_count} halts logged)`,
              `Category: ${item.payload.category}`,
            ]}
            labelFormatter={(_label, items) => items[0]?.payload?.fullLabel || _label}
          />
          <Bar dataKey="delay_hours" radius={[0, 6, 6, 0]} barSize={22}>
            {chartData.map((entry, idx) => (
              <Cell key={idx} fill={CATEGORY_COLOR[entry.category] ?? "#38bdf8"} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
