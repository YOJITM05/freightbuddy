import React from 'react';
import type { KPISummary } from "../types/analytics";
import { Train, Clock, AlertTriangle, CheckCircle2, Timer, StopCircle } from "lucide-react";

interface KpiCardsProps {
  kpi: KPISummary;
}

/**
 * Renders the fleet-wide KPI row at the top of the Analytics screen —
 * styled with rich glassmorphism cards and neon glowing telemetry indicators.
 */
export function KpiCards({ kpi }: KpiCardsProps) {
  const tiles = [
    { 
      label: "Active Journeys", 
      value: String(kpi.total_active_journeys), 
      icon: Train, 
      accentColor: "text-sky-400", 
      bgColor: "bg-sky-500/10 border-sky-500/20",
      glow: "hover:shadow-glow-sky"
    },
    { 
      label: "On-Time %", 
      value: `${kpi.on_time_performance_pct}%`, 
      icon: CheckCircle2, 
      accentColor: "text-emerald-400", 
      bgColor: "bg-emerald-500/10 border-emerald-500/20",
      glow: "hover:shadow-glow-emerald"
    },
    { 
      label: "Delayed", 
      value: String(kpi.delayed_count), 
      icon: Clock, 
      accentColor: "text-amber-400", 
      bgColor: "bg-amber-500/10 border-amber-500/20",
      glow: "hover:shadow-glow-amber"
    },
    { 
      label: "Critical / Halted", 
      value: String(kpi.critical_count), 
      icon: AlertTriangle, 
      accentColor: "text-rose-400", 
      bgColor: "bg-rose-500/10 border-rose-500/20",
      glow: "hover:shadow-glow-amber"
    },
    { 
      label: "Avg Delay", 
      value: `${kpi.average_delay_minutes} min`, 
      icon: Timer, 
      accentColor: "text-purple-400", 
      bgColor: "bg-purple-500/10 border-purple-500/20",
      glow: "hover:shadow-glow-purple"
    },
    { 
      label: "Halts Today", 
      value: String(kpi.halts_logged_today), 
      icon: StopCircle, 
      accentColor: "text-slate-300", 
      bgColor: "bg-slate-800/40 border-slate-700/30",
      glow: "hover:border-slate-600/40"
    },
  ];

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
      {tiles.map((tile) => {
        const Icon = tile.icon;
        return (
          <div
            key={tile.label}
            className={`glass-card rounded-2xl p-4 flex flex-col justify-between border ${tile.glow} transition-all duration-300 relative overflow-hidden group`}
          >
            {/* Subtle background glow circle */}
            <div className="absolute -right-4 -bottom-4 w-16 h-16 rounded-full bg-white/5 blur-xl group-hover:bg-white/10 transition-all pointer-events-none" />

            <div className="flex items-center justify-between space-x-2">
              <span className="font-mono text-[10px] uppercase font-bold tracking-wider text-slate-400 truncate">
                {tile.label}
              </span>
              <div className={`p-1.5 rounded-lg border ${tile.bgColor}`}>
                <Icon className={`w-3.5 h-3.5 ${tile.accentColor}`} />
              </div>
            </div>

            <div className="mt-3 flex items-baseline justify-between">
              <span className="font-display text-2xl font-extrabold tracking-tight text-white">
                {tile.value}
              </span>
            </div>
          </div>
        );
      })}
    </div>
  );
}
