import React from "react";
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import type { CommoditySplitEntry } from "../types/analytics";

interface CommoditySplitChartProps {
  data: CommoditySplitEntry[];
}

const SLICE_COLORS = ["#38bdf8", "#fbbf24", "#34d399", "#f472b6", "#a78bfa", "#94a3b8"];

export function CommoditySplitChart({ data }: CommoditySplitChartProps) {
  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5 shadow-xl flex flex-col justify-between">
      <div>
        <h3 className="font-bold text-sm text-slate-100 mb-0.5">Commodity Distribution</h3>
        <p className="text-xs text-slate-400 mb-3">Freight cargo composition across active Indian Railways rake fleet</p>
      </div>

      <div className="flex flex-col md:flex-row items-center gap-4">
        <div className="w-full md:w-1/2 h-64">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={data}
                dataKey="percentage_of_fleet"
                nameKey="commodity"
                cx="50%"
                cy="50%"
                innerRadius={55}
                outerRadius={85}
                paddingAngle={4}
                label={({ percentage_of_fleet }) => `${percentage_of_fleet}%`}
                labelLine={false}
              >
                {data.map((entry, index) => (
                  <Cell key={entry.commodity} fill={SLICE_COLORS[index % SLICE_COLORS.length]} stroke="#0f172a" strokeWidth={2} />
                ))}
              </Pie>
              <Tooltip
                contentStyle={{ background: "#0f172a", border: "1px solid #334155", borderRadius: "0.75rem", fontSize: 12 }}
                formatter={(value: number, _name: any, item: any) => [
                  `${value}% (${item.payload.journey_count} Rakes)`,
                  item.payload.commodity,
                ]}
              />
            </PieChart>
          </ResponsiveContainer>
        </div>

        {/* Clean Side Legend Cards */}
        <div className="w-full md:w-1/2 space-y-2">
          {data.map((entry, idx) => (
            <div
              key={entry.commodity}
              className="flex items-center justify-between p-2.5 rounded-xl bg-slate-950/60 border border-slate-800/80 text-xs"
            >
              <div className="flex items-center space-x-2 min-w-0">
                <span
                  className="w-3 h-3 rounded-full shrink-0"
                  style={{ backgroundColor: SLICE_COLORS[idx % SLICE_COLORS.length] }}
                />
                <span className="font-medium text-slate-200 truncate">{entry.commodity}</span>
              </div>
              <div className="flex items-center space-x-3 shrink-0 font-mono">
                <span className="text-slate-400">
                  {entry.journey_count} {entry.journey_count === 1 ? 'rake' : 'rakes'}
                </span>
                <span className="font-extrabold text-white px-2 py-0.5 rounded bg-slate-800 border border-slate-700">
                  {entry.percentage_of_fleet}%
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
