import React from 'react';
import { useOperationalBoard } from '../hooks/useOperationalBoard';
import { OperationalBoard } from '../components/OperationalBoard';
import { ShieldCheck, RefreshCw } from 'lucide-react';

interface Props {
  token: string;
}

export const HaltManagementPage: React.FC<Props> = ({ token }) => {
  const { board, reasons, stats, loading, error, refresh, logHalt, resolveHalt } = useOperationalBoard(token);

  return (
    <div className="p-6 md:p-8 space-y-6 max-w-7xl mx-auto font-sans">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 glass-panel p-6 rounded-2xl border border-slate-800/80 shadow-glass-panel">
        <div>
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl badge-neon-sky shadow-glow-sky">
              <ShieldCheck className="w-5 h-5 text-sky-400" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-display text-2xl font-extrabold text-white tracking-tight">Control Room Operational Board</h1>
                <span className="badge-neon-amber text-[10px] uppercase font-mono px-2 py-0.5 rounded-md font-bold">Dispatcher Mode</span>
              </div>
              <p className="text-sm text-slate-400 font-sans mt-0.5">
                Log standardized halt reasons and manage active train delays across DFC freight lines
              </p>
            </div>
          </div>
        </div>

        <button
          onClick={refresh}
          className="px-4 py-2.5 rounded-xl text-xs font-semibold glass-card hover:bg-slate-800 text-slate-200 border border-slate-700/80 flex items-center justify-center gap-2 transition-all active:scale-95 shadow-sm shrink-0"
        >
          <RefreshCw className="w-3.5 h-3.5 text-sky-400" /> Refresh Board
        </button>
      </div>

      {/* Overview Stat Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <div className="glass-card p-6 rounded-2xl border border-slate-800/80 hover:shadow-glow-sky transition-all duration-300">
          <span className="text-xs font-mono font-bold uppercase tracking-wider text-slate-400">Total Operational Trains</span>
          <div className="text-3xl font-display font-extrabold text-white mt-1.5">{stats.totalActive} <span className="text-base font-normal text-slate-400">Active</span></div>
        </div>

        <div className="glass-card p-6 rounded-2xl border border-slate-800/80 hover:shadow-glow-amber transition-all duration-300">
          <span className="text-xs font-mono font-bold uppercase tracking-wider text-slate-400">Currently Halted</span>
          <div className="text-3xl font-display font-extrabold text-amber-400 mt-1.5">{stats.haltedCount} <span className="text-base font-normal text-slate-400">Halts</span></div>
        </div>

        <div className="glass-card p-6 rounded-2xl border border-slate-800/80 hover:shadow-glow-amber transition-all duration-300">
          <span className="text-xs font-mono font-bold uppercase tracking-wider text-slate-400">Critical Delays</span>
          <div className="text-3xl font-display font-extrabold text-rose-400 mt-1.5">{stats.criticalCount} <span className="text-base font-normal text-slate-400">Critical</span></div>
        </div>
      </div>

      {loading ? (
        <div className="glass-panel p-12 rounded-2xl text-center text-slate-400 font-mono text-xs">Loading Operational Grid...</div>
      ) : error ? (
        <div className="badge-neon-rose p-6 rounded-2xl text-rose-300 text-center font-mono text-xs">{error}</div>
      ) : (
        <OperationalBoard
          board={board}
          reasons={reasons}
          onLogHalt={logHalt}
          onResolveHalt={resolveHalt}
        />
      )}
    </div>
  );
};
