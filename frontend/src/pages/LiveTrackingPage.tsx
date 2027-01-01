import React, { useEffect, useState } from 'react';
import { useTrackingMap } from '../hooks/useTrackingMap';
import { LiveTrackingMap } from '../components/LiveTrackingMap';
import { StatusLegend } from '../components/StatusLegend';
import { SimulationToolbar } from '../components/SimulationToolbar';
import { MLMetricsModal } from '../components/MLMetricsModal';
import { triggerSimulationTick, injectSimulationHalt, updateSimulationSpeed } from '../api/simulation';
import { Radio } from 'lucide-react';

interface Props {
  token: string;
  canControl: boolean;
}

export const LiveTrackingPage: React.FC<Props> = ({ token, canControl }) => {
  const { markers, routes, loading, error, filterStatus, setFilterStatus, refetch } = useTrackingMap(token);
  const [isSimulating, setIsSimulating] = useState<boolean>(true);
  const [isMLModalOpen, setIsMLModalOpen] = useState<boolean>(false);
  const [weatherFactor, setWeatherFactor] = useState<number>(1.0);

  // Live simulation ticker. Each pass runs the backend ML tick (advances every
  // rake's ML-interpolated position + fresh ETA) then re-pulls the map. The CSS
  // `transition` on train markers glides the dots between these updates, so a
  // ~1.5s cadence already looks like continuous motion at 60fps.
  useEffect(() => {
    let interval: any = null;
    if (isSimulating && canControl) {
      interval = setInterval(async () => {
        try {
          await triggerSimulationTick();
          refetch(); // Reload map markers & updated ML ETAs
        } catch (err) {
          console.warn("Simulation tick warning:", err);
        }
      }, 1500);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [isSimulating, canControl, refetch]);

  const handleInjectHalt = async () => {
    if (markers.length > 0) {
      const targetJourney = markers[0].journey_id;
      try {
        await injectSimulationHalt(targetJourney, 25, "Signal Delay");
        refetch();
      } catch (err) {
        console.error("Failed to inject halt:", err);
      }
    }
  };

  const handleToggleWeather = async () => {
    const newFactor = weatherFactor > 1.0 ? 1.0 : 1.35;
    setWeatherFactor(newFactor);
    if (markers.length > 0) {
      const targetJourney = markers[0].journey_id;
      try {
        await updateSimulationSpeed(targetJourney, newFactor > 1.0 ? 35.0 : 75.0, newFactor);
        refetch();
      } catch (err) {
        console.error("Failed to update weather/speed:", err);
      }
    }
  };

  return (
    <div className="p-6 md:p-8 space-y-6 max-w-7xl mx-auto">
      {/* Top Header Banner */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 glass-panel p-6 rounded-2xl border border-slate-800/80 shadow-glass-panel">
        <div>
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 shadow-glow-emerald">
              <Radio className="w-5 h-5 animate-pulse text-emerald-400" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-display text-2xl font-extrabold text-white tracking-tight">Geographic Live Train Telemetry Map</h1>
                <span className="badge-neon-sky text-[10px] uppercase font-mono px-2 py-0.5 rounded-md font-bold">GIS Active</span>
              </div>
              <p className="text-sm text-slate-400 font-sans mt-0.5">
                Real-time DFC corridor positions powered by Machine Learning ETA Prediction Engine
              </p>
            </div>
          </div>
        </div>

        <StatusLegend activeFilter={filterStatus} onSelectFilter={setFilterStatus} />
      </div>

      {/* Live Telemetry Simulation Control Bar */}
      <SimulationToolbar
        canControl={canControl}
        isRunning={isSimulating}
        onTogglePlay={() => setIsSimulating(!isSimulating)}
        onInjectHalt={handleInjectHalt}
        onToggleWeather={handleToggleWeather}
        onOpenMLMetrics={() => setIsMLModalOpen(true)}
        weatherFactor={weatherFactor}
      />

      {/* Map Display */}
      {loading ? (
        <div className="h-[620px] glass-panel rounded-2xl flex flex-col items-center justify-center text-slate-400 border border-slate-800/80 space-y-3">
          <div className="w-8 h-8 rounded-full border-2 border-emerald-500 border-t-transparent animate-spin" />
          <span className="font-mono text-xs">Fetching spatial GIS coordinates & ML predictions...</span>
        </div>
      ) : error ? (
        <div className="p-6 badge-neon-rose rounded-2xl text-rose-300 text-center font-mono text-xs">
          {error}
        </div>
      ) : (
        <LiveTrackingMap markers={markers} routes={routes} />
      )}

      {/* ML Model Transparency Modal */}
      <MLMetricsModal
        isOpen={isMLModalOpen}
        onClose={() => setIsMLModalOpen(false)}
      />
    </div>
  );
};
