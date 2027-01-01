import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { Train, Clock, AlertTriangle, CheckCircle2, ArrowRight, Building2, MapPin, Zap, Package } from 'lucide-react';
import { Link } from 'react-router-dom';

interface DashboardCard {
  journey_id: number;
  rake_number: string;
  loco_type?: string;
  wagon_type?: string;
  commodity: string;
  shipper_name?: string;
  origin_yard?: string;
  destination_yard?: string;
  route_name: string;
  current_station: string;
  status: string;
  halt_reason?: string | null;
  progress_pct: number;
  scheduled_arrival: string;
  predicted_eta: string;
  delay_minutes: number;
}

interface DashboardData {
  role: string;
  total_journeys: number;
  delayed_count: number;
  cards: DashboardCard[];
}

interface Props {
  token: string;
}

export const DashboardPage: React.FC<Props> = ({ token }) => {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchDashboard = async () => {
      setError(null);
      try {
        const res = await axios.get<DashboardData>('/api/dashboard', {
          headers: { Authorization: `Bearer ${token}` }
        });
        setData(res.data);
      } catch (err: any) {
        console.error('Dashboard request failed:', err);
        setError('Train data could not be loaded. Please refresh the page in a minute.');
      } finally {
        setLoading(false);
      }
    };
    fetchDashboard();
  }, [token]);

  if (loading) return <div className="p-8 text-center text-slate-400">Loading FOIS Telemetry Feed...</div>;
  if (error) return <div className="p-8 text-center text-red-400">{error}</div>;
  if (!data) return null;

  return (
    <div className="p-6 md:p-8 space-y-8 max-w-7xl mx-auto">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 glass-panel p-6 rounded-2xl border border-slate-800/80 shadow-glass-panel">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="font-display text-2xl md:text-3xl font-extrabold text-white tracking-tight">FOIS Active Rakes Telemetry</h1>
            <span className="badge-neon-emerald text-[10px] uppercase font-mono px-2 py-0.5 rounded-md font-bold">Live Feed</span>
          </div>
          <p className="text-sm text-slate-400 mt-1 font-sans">
            Indian Railways Goods Operations Information System — Role: <span className="text-emerald-400 font-mono font-semibold uppercase">{data.role}</span>
          </p>
        </div>
        <Link
          to="/tracking"
          className="px-5 py-2.5 rounded-xl text-xs font-bold bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 flex items-center justify-center gap-2 shadow-glow-emerald transition-all active:scale-95 shrink-0"
        >
          Open Live GIS Corridor Map <ArrowRight className="w-4 h-4" />
        </Link>
      </div>

      {/* Overview Stat Cards */}
      {(() => {
        const delayedCount = data.delayed_count;
        const onTimeCount = data.total_journeys - delayedCount;

        return (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <div className="glass-card p-6 rounded-2xl border border-slate-800/80 flex items-center justify-between shadow-sm hover:shadow-glow-sky group">
              <div>
                <span className="text-xs font-mono font-bold uppercase tracking-wider text-slate-400">Active Rakes Monitored</span>
                <div className="text-3xl font-display font-extrabold text-white mt-1.5">{data.cards.length} <span className="text-base font-normal text-slate-400">Rakes</span></div>
              </div>
              <div className="p-3.5 bg-sky-500/10 border border-sky-500/20 text-sky-400 rounded-xl group-hover:scale-110 transition-transform duration-300">
                <Train className="w-6 h-6" />
              </div>
            </div>

            <div className="glass-card p-6 rounded-2xl border border-slate-800/80 flex items-center justify-between shadow-sm hover:shadow-glow-emerald group">
              <div>
                <span className="text-xs font-mono font-bold uppercase tracking-wider text-slate-400">On-Time Operations</span>
                <div className="text-3xl font-display font-extrabold text-emerald-400 mt-1.5">{onTimeCount} <span className="text-base font-normal text-slate-400">Rakes</span></div>
              </div>
              <div className="p-3.5 bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 rounded-xl group-hover:scale-110 transition-transform duration-300">
                <CheckCircle2 className="w-6 h-6" />
              </div>
            </div>

            <div className="glass-card p-6 rounded-2xl border border-slate-800/80 flex items-center justify-between shadow-sm hover:shadow-glow-amber group">
              <div>
                <span className="text-xs font-mono font-bold uppercase tracking-wider text-slate-400">Operational Delays</span>
                <div className="text-3xl font-display font-extrabold text-amber-400 mt-1.5">{delayedCount} <span className="text-base font-normal text-slate-400">Rakes</span></div>
              </div>
              <div className="p-3.5 bg-amber-500/10 border border-amber-500/20 text-amber-400 rounded-xl group-hover:scale-110 transition-transform duration-300">
                <AlertTriangle className="w-6 h-6" />
              </div>
            </div>
          </div>
        );
      })()}

      {/* Rake Detail Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {data.cards.map((card) => {
          const etaFormatted = new Date(card.predicted_eta).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
          const schedFormatted = new Date(card.scheduled_arrival).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

          return (
            <div key={card.journey_id} className="glass-card p-6 rounded-2xl border border-slate-800/80 space-y-4 shadow-glass-panel relative overflow-hidden group">
              {/* Card top border highlight */}
              <div className={`absolute top-0 left-0 right-0 h-1 ${
                card.status === 'Critical' ? 'bg-rose-500' :
                card.status === 'Delayed' ? 'bg-amber-500' :
                'bg-emerald-500'
              }`} />

              <div className="flex items-center justify-between border-b border-slate-800/80 pb-4">
                <div className="flex items-center gap-3.5">
                  <div className="p-3 bg-obsidian-900 rounded-xl text-emerald-400 border border-slate-700/60 shadow-inner">
                    <Train className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-display font-bold text-lg text-white">FOIS Rake #{card.rake_number}</h3>
                    <div className="flex items-center gap-2 text-xs text-slate-400 mt-0.5">
                      <span className="text-emerald-400 font-semibold">{card.commodity}</span>
                      <span>•</span>
                      <span>{card.wagon_type || 'Wagon Composition'}</span>
                    </div>
                  </div>
                </div>
                <span className={`px-3 py-1 rounded-xl text-[10px] font-extrabold uppercase tracking-wider ${
                  card.status === 'Critical' ? 'badge-neon-rose' :
                  card.status === 'Delayed' ? 'badge-neon-amber' :
                  'badge-neon-emerald'
                }`}>
                  {card.status}
                </span>
              </div>

              {card.shipper_name && (
                <div className="flex items-center gap-2.5 text-xs text-slate-300 bg-obsidian-900/80 p-3 rounded-xl border border-slate-800/80 font-sans">
                  <Building2 className="w-4 h-4 text-sky-400 shrink-0" />
                  <span className="text-slate-400">Shipper:</span>
                  <span className="font-semibold text-slate-200">{card.shipper_name}</span>
                </div>
              )}

              <div className="grid grid-cols-2 gap-4 text-xs font-sans">
                <div className="bg-obsidian-900/50 p-3 rounded-xl border border-slate-800/50">
                  <span className="text-slate-400 block flex items-center gap-1.5 mb-1 font-mono text-[11px]">
                    <Zap className="w-3.5 h-3.5 text-amber-400" /> Loco Power:
                  </span>
                  <span className="font-semibold text-slate-200">{card.loco_type || 'WAG-9 Electric'}</span>
                </div>
                <div className="bg-obsidian-900/50 p-3 rounded-xl border border-slate-800/50">
                  <span className="text-slate-400 block flex items-center gap-1.5 mb-1 font-mono text-[11px]">
                    <MapPin className="w-3.5 h-3.5 text-emerald-400" /> Current Station:
                  </span>
                  <span className="font-bold text-emerald-400">{card.current_station}</span>
                </div>
              </div>

              {card.origin_yard && card.destination_yard && (
                <div className="text-xs text-slate-400 bg-obsidian-900/60 p-3 rounded-xl border border-slate-800/80 space-y-1.5 font-sans">
                  <div className="flex justify-between">
                    <span className="text-slate-400">Origin Yard:</span>
                    <span className="text-slate-200 font-medium">{card.origin_yard}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Destination Yard:</span>
                    <span className="text-slate-200 font-medium">{card.destination_yard}</span>
                  </div>
                </div>
              )}

              {card.halt_reason && (
                <div className="p-3 badge-neon-amber rounded-xl text-xs flex items-center gap-2.5">
                  <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>Logged Halt Cause: <strong className="font-bold text-white">{card.halt_reason}</strong></span>
                </div>
              )}

              <div className="space-y-2 pt-1">
                <div className="flex justify-between text-xs text-slate-400 font-sans">
                  <span>Corridor Transit Progress ({card.route_name})</span>
                  <span className="font-mono font-bold text-emerald-400">{card.progress_pct}%</span>
                </div>
                <div className="w-full bg-obsidian-900 rounded-full h-2.5 overflow-hidden border border-slate-800 p-0.5">
                  <div 
                    className="bg-gradient-to-r from-emerald-500 to-teal-400 h-full rounded-full transition-all duration-500 shadow-glow-emerald" 
                    style={{ width: `${card.progress_pct}%` }} 
                  />
                </div>
              </div>

              <div className="pt-4 border-t border-slate-800/80 flex items-center justify-between text-xs text-slate-300 font-mono">
                <div>
                  <span className="text-slate-400 block text-[11px]">FOIS Scheduled:</span>
                  <span className="font-semibold text-slate-200">{schedFormatted}</span>
                </div>
                <div className="text-right">
                  <span className="text-slate-400 block text-[11px]">Dynamic Live ETA:</span>
                  <span className="font-bold text-emerald-400 text-sm">{etaFormatted}</span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
