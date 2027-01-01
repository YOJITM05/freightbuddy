import React from 'react';
import { Play, Pause, AlertTriangle, CloudFog, Cpu, Activity } from 'lucide-react';

interface SimulationToolbarProps {
  canControl: boolean;
  isRunning: boolean;
  onTogglePlay: () => void;
  onInjectHalt: () => void;
  onToggleWeather: () => void;
  onOpenMLMetrics: () => void;
  weatherFactor: number;
}

export const SimulationToolbar: React.FC<SimulationToolbarProps> = ({
  canControl,
  isRunning,
  onTogglePlay,
  onInjectHalt,
  onToggleWeather,
  onOpenMLMetrics,
  weatherFactor,
}) => {
  return (
    <div className="glass-panel border border-slate-800/80 rounded-2xl p-4 shadow-glass-panel flex flex-wrap items-center justify-between gap-4 text-slate-100">
      {/* Status & Live Simulation Indicator */}
      <div className="flex items-center gap-3.5">
        <div className="relative flex items-center justify-center w-10 h-10 rounded-xl bg-sky-500/10 border border-sky-500/30 text-sky-400 shadow-glow-sky">
          <Activity className={`w-5 h-5 ${isRunning ? 'animate-pulse text-emerald-400' : 'text-amber-400'}`} />
        </div>
        <div>
          <div className="flex items-center gap-2">
            <span className="font-display text-xs font-bold tracking-wider uppercase text-white">Live Telemetry Sandbox</span>
            <span className={`w-2 h-2 rounded-full ${isRunning ? 'bg-emerald-400 animate-ping' : 'bg-amber-400'}`} />
          </div>
          <p className="text-[11px] text-slate-400 font-sans mt-0.5">
            {!canControl ? 'Train positions & ETAs refresh every 15 seconds' : isRunning ? 'Train positions & ML ETAs updating live (3s real-time sync)' : 'Simulation paused'}
          </p>
        </div>
      </div>

      {/* Control Action Buttons */}
      <div className="flex items-center flex-wrap gap-2.5">
        {canControl && (<>
        {/* Play / Pause Toggle */}
        <button
          onClick={onTogglePlay}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold border transition-all duration-200 active:scale-95 shadow-sm ${
            isRunning
              ? 'badge-neon-amber hover:bg-amber-500/20'
              : 'badge-neon-emerald hover:bg-emerald-500/20'
          }`}
        >
          {isRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
          {isRunning ? 'Pause Ticker' : 'Start Live Movement'}
        </button>

        {/* Inject Halt Button */}
        <button
          onClick={onInjectHalt}
          className="flex items-center gap-2 px-4 py-2 badge-neon-rose hover:bg-rose-500/20 rounded-xl text-xs font-semibold transition-all duration-200 active:scale-95 shadow-sm"
          title="Inject artificial 25m signal hold to see ML re-evaluate ETA live"
        >
          <AlertTriangle className="w-3.5 h-3.5 text-rose-400" />
          Inject 25m Signal Delay
        </button>

        {/* Weather Conditions Toggle */}
        <button
          onClick={onToggleWeather}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all duration-200 active:scale-95 shadow-sm ${
            weatherFactor > 1.0
              ? 'badge-neon-purple hover:bg-purple-500/20'
              : 'glass-card text-slate-300 hover:text-white'
          }`}
          title="Simulate Adverse Monsoon/Fog speed reduction"
        >
          <CloudFog className="w-3.5 h-3.5" />
          {weatherFactor > 1.0 ? 'Weather: Fog/Monsoon' : 'Weather: Clear'}
        </button>

        </>)}

        {/* ML Model Transparency Modal Button */}
        <button
          onClick={onOpenMLMetrics}
          className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-sky-500 to-indigo-600 hover:from-sky-400 hover:to-indigo-500 text-white rounded-xl text-xs font-bold transition-all duration-200 active:scale-95 shadow-glow-sky"
        >
          <Cpu className="w-3.5 h-3.5" />
          View ML Model Stats
        </button>
      </div>
    </div>
  );
};
