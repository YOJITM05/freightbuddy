import type { CorridorPerformanceEntry } from "../types/analytics";

interface CorridorPerformanceTableProps {
  data: CorridorPerformanceEntry[];
}

/**
 * Corridor-by-corridor performance table (Chapter 3, Section 3.2 —
 * Admin requirements), sorted worst-average-delay-first by the backend
 * so the corridor most worth investigating is always row one.
 */
export function CorridorPerformanceTable({ data }: CorridorPerformanceTableProps) {
  return (
    <div className="rounded-lg border border-slate-800 bg-slate-900">
      <p className="border-b border-slate-800 px-4 py-3 font-mono text-sm font-semibold text-slate-100">
        Corridor Performance
      </p>
      <table className="w-full text-left text-sm text-slate-300">
        <thead className="border-b border-slate-800 font-mono text-[11px] uppercase tracking-wide text-slate-500">
          <tr>
            <th className="px-4 py-2">Corridor</th>
            <th className="px-4 py-2">Journeys</th>
            <th className="px-4 py-2">Avg Delay</th>
            <th className="px-4 py-2">On-Time %</th>
          </tr>
        </thead>
        <tbody>
          {data.map((row) => (
            <tr key={row.route_id} className="border-b border-slate-900 last:border-0">
              <td className="px-4 py-2">{row.corridor_name}</td>
              <td className="px-4 py-2">{row.journey_count}</td>
              <td className="px-4 py-2">{row.average_delay_minutes} min</td>
              <td className="px-4 py-2">
                <span
                  className={
                    row.on_time_performance_pct >= 80
                      ? "text-emerald-300"
                      : row.on_time_performance_pct >= 50
                      ? "text-amber-300"
                      : "text-red-300"
                  }
                >
                  {row.on_time_performance_pct}%
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {data.length === 0 && (
        <p className="px-4 py-6 text-center text-sm text-slate-500">No corridor data yet.</p>
      )}
    </div>
  );
}
