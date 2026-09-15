import React, { useState } from 'react';
import { OperationalBoardEntry, HaltReason } from '../types/halt';
import { LogHaltModal } from './LogHaltModal';
import { Train, AlertOctagon, CheckCircle2, PlayCircle, Clock } from 'lucide-react';

interface Props {
  board: OperationalBoardEntry[];
  reasons: HaltReason[];
  onLogHalt: (journeyId: number, stationCode: string, reasonId: number) => Promise<void>;
  onResolveHalt: (haltId: number) => Promise<void>;
}

export const OperationalBoard: React.FC<Props> = ({ board, reasons, onLogHalt, onResolveHalt }) => {
  const [selectedEntry, setSelectedEntry] = useState<OperationalBoardEntry | null>(null);

  return (
    <div className="space-y-4">
      <div className="glass-panel rounded-2xl border border-slate-800/80 overflow-hidden shadow-glass-panel">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-slate-300">
            <thead className="bg-obsidian-900/90 text-[11px] font-bold uppercase tracking-widest text-slate-400 border-b border-slate-800/80">
              <tr>
                <th className="px-6 py-4">Rake / Commodity</th>
                <th className="px-6 py-4">Corridor Route</th>
                <th className="px-6 py-4">Current Station</th>
                <th className="px-6 py-4">Status & Delay</th>
                <th className="px-6 py-4">Halt Reason</th>
                <th className="px-6 py-4">ETA</th>
                <th className="px-6 py-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/50 font-sans">
              {board.map((row) => {
                const statusLower = row.status ? row.status.toLowerCase() : '';
                const isHalted = statusLower === 'halted' || statusLower === 'critical' || row.active_halt_id !== null;
                const etaTime = new Date(row.predicted_eta).toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                });

                return (
                  <tr key={row.journey_id} className="hover:bg-slate-800/30 transition-all duration-200 group">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 group-hover:border-emerald-400/40 transition-colors">
                          <Train className="w-4 h-4" />
                        </div>
                        <div>
                          <div className="font-display font-bold text-white tracking-wide">#{row.rake_number}</div>
                          <div className="text-xs text-slate-400 font-medium">{row.commodity}</div>
                        </div>
                      </div>
                    </td>

                    <td className="px-6 py-4 font-medium text-slate-300">
                      {row.route_name}
                    </td>

                    <td className="px-6 py-4 font-semibold text-emerald-400 font-mono text-xs">
                      {row.current_station_name} <span className="text-emerald-500/70 font-normal">({row.current_station_code})</span>
                    </td>

                    <td className="px-6 py-4">
                      <div className="flex items-center gap-2">
                        <span
                          className={`px-3 py-1 rounded-lg text-[10px] uppercase font-extrabold tracking-wider ${
                            row.status === 'Critical'
                              ? 'badge-neon-rose'
                              : row.status === 'Delayed' || isHalted
                              ? 'badge-neon-amber'
                              : 'badge-neon-emerald'
                          }`}
                        >
                          {row.status}
                        </span>
                        {row.delay_minutes > 0 && (
                          <span className="text-xs text-slate-400 font-mono font-medium">+{row.delay_minutes}m</span>
                        )}
                      </div>
                    </td>

                    <td className="px-6 py-4 text-xs text-slate-300">
                      {row.halt_reason ? (
                        <span className="text-amber-300 font-medium badge-neon-amber px-2.5 py-1 rounded-md">
                          {row.halt_reason}
                        </span>
                      ) : (
                        <span className="text-slate-500 font-mono">—</span>
                      )}
                    </td>

                    <td className="px-6 py-4 font-mono text-xs text-slate-200">
                      <div className="flex items-center gap-1.5 text-slate-300">
                        <Clock className="w-3.5 h-3.5 text-sky-400" />
                        {etaTime}
                      </div>
                    </td>

                    <td className="px-6 py-4 text-right">
                      {isHalted ? (
                        <button
                          onClick={() => onResolveHalt(row.active_halt_id || row.journey_id)}
                          className="px-3.5 py-1.5 rounded-xl text-xs font-semibold badge-neon-emerald hover:bg-emerald-500/20 flex items-center gap-1.5 ml-auto transition-all active:scale-95 shadow-sm"
                        >
                          <PlayCircle className="w-3.5 h-3.5 text-emerald-400" /> Clear Halt
                        </button>
                      ) : (
                        <button
                          onClick={() => setSelectedEntry(row)}
                          className="px-3.5 py-1.5 rounded-xl text-xs font-semibold badge-neon-amber hover:bg-amber-500/20 flex items-center gap-1.5 ml-auto transition-all active:scale-95 shadow-sm"
                        >
                          <AlertOctagon className="w-3.5 h-3.5 text-amber-400" /> Log Halt
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <LogHaltModal
        entry={selectedEntry}
        reasons={reasons}
        onClose={() => setSelectedEntry(null)}
        onSubmit={onLogHalt}
      />
    </div>
  );
};
