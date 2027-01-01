import React, { useEffect, useState } from 'react';
import {
  Bell,
  AlertTriangle,
  Info,
  CheckCircle,
  Trash2,
  Zap,
  Filter,
  RefreshCw
} from 'lucide-react';
import {
  fetchNotifications,
  acknowledgeNotification,
  clearAllNotifications,
  triggerDemoNotification
} from '../api/notifications';
import { AlertSummaryResponse, AlertItem } from '../types/notification';

interface NotificationsPageProps {
  token: string;
  canControl: boolean;
}

export const NotificationsPage: React.FC<NotificationsPageProps> = ({ token, canControl }) => {
  const [data, setData] = useState<AlertSummaryResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'critical' | 'warning' | 'unread'>('all');
  const [triggering, setTriggering] = useState(false);

  const loadData = async () => {
    try {
      setLoading(true);
      const res = await fetchNotifications(token);
      setData(res);
    } catch (err) {
      console.error('Failed to fetch notifications:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [token]);

  const handleAcknowledge = async (id: number) => {
    try {
      await acknowledgeNotification(token, id);
      await loadData();
    } catch (err) {
      console.error('Failed to acknowledge notification:', err);
    }
  };

  const handleClearAll = async () => {
    try {
      await clearAllNotifications(token);
      await loadData();
    } catch (err) {
      console.error('Failed to clear notifications:', err);
    }
  };

  const handleTriggerDemo = async () => {
    try {
      setTriggering(true);
      await triggerDemoNotification(token);
      await loadData();
    } catch (err) {
      console.error('Failed to trigger demo notification:', err);
    } finally {
      setTriggering(false);
    }
  };

  const filteredAlerts = (data?.alerts || []).filter((item) => {
    if (filter === 'unread') return !item.is_read;
    if (filter === 'critical') return item.severity === 'critical';
    if (filter === 'warning') return item.severity === 'warning';
    return true;
  });

  return (
    <div className="p-6 md:p-8 space-y-6 max-w-7xl mx-auto font-sans min-h-[calc(100vh-4rem)]">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 glass-panel p-6 rounded-2xl border border-slate-800/80 shadow-glass-panel">
        <div className="flex items-center gap-3.5">
          <div className="p-3 rounded-xl badge-neon-rose shadow-glow-amber">
            <Bell className="w-6 h-6 text-rose-400" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-display text-2xl font-extrabold text-white tracking-tight">
                Customer Alerting & Notification Hub
              </h1>
              <span className="badge-neon-rose text-[10px] uppercase font-mono px-2 py-0.5 rounded-md font-bold">Module 6</span>
            </div>
            <p className="text-slate-400 text-sm mt-0.5 font-sans">
              Live FOIS Operational Alerts, Delay Warnings &amp; Automated Escalations
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          {canControl && (<button
            onClick={handleTriggerDemo}
            disabled={triggering}
            className="flex items-center gap-2 bg-gradient-to-r from-amber-500 to-rose-600 hover:from-amber-400 hover:to-rose-500 text-white font-bold text-xs px-4 py-2.5 rounded-xl shadow-glow-amber transition-all active:scale-95 disabled:opacity-50"
          >
            <Zap className="w-4 h-4" />
            {triggering ? 'Simulating...' : 'Trigger Live Demo Alert'}
          </button>)}

          <button
            onClick={handleClearAll}
            className="flex items-center gap-1.5 glass-card hover:bg-slate-800 text-slate-300 hover:text-white font-bold text-xs px-3.5 py-2.5 rounded-xl border border-slate-700/80 transition-all active:scale-95"
          >
            <Trash2 className="w-4 h-4 text-slate-400" />
            Clear Unread
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
        <div className="glass-card p-5 rounded-2xl border border-slate-800/80 flex items-center justify-between shadow-sm">
          <div>
            <span className="text-slate-400 text-xs font-mono font-bold uppercase tracking-wider">Total Alerts</span>
            <h3 className="text-3xl font-display font-extrabold text-white mt-1">{data?.total_count || 0}</h3>
          </div>
          <div className="p-3 bg-obsidian-900 rounded-xl text-slate-300 border border-slate-700/60">
            <Bell className="w-5 h-5 text-sky-400" />
          </div>
        </div>

        <div className="glass-card p-5 rounded-2xl border border-slate-800/80 flex items-center justify-between shadow-sm hover:shadow-glow-amber">
          <div>
            <span className="text-slate-400 text-xs font-mono font-bold uppercase tracking-wider">Unread Notifications</span>
            <h3 className="text-3xl font-display font-extrabold text-rose-400 mt-1">{data?.unread_count || 0}</h3>
          </div>
          <div className="p-3 badge-neon-rose rounded-xl">
            <AlertTriangle className="w-5 h-5 text-rose-400" />
          </div>
        </div>

        <div className="glass-card p-5 rounded-2xl border border-slate-800/80 flex items-center justify-between shadow-sm hover:shadow-glow-amber">
          <div>
            <span className="text-slate-400 text-xs font-mono font-bold uppercase tracking-wider">Critical Escalations</span>
            <h3 className="text-3xl font-display font-extrabold text-amber-400 mt-1">{data?.critical_count || 0}</h3>
          </div>
          <div className="p-3 badge-neon-amber rounded-xl">
            <Zap className="w-5 h-5 text-amber-400" />
          </div>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center justify-between border-b border-slate-800/80 pb-3">
        <div className="flex items-center gap-2">
          <Filter className="w-4 h-4 text-sky-400" />
          <span className="text-xs font-mono font-bold text-slate-400 uppercase tracking-wider">Filter Feed:</span>
        </div>

        <div className="flex items-center gap-2">
          {(['all', 'unread', 'critical', 'warning'] as const).map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold uppercase tracking-wider transition-all duration-200 active:scale-95 ${
                filter === f
                  ? 'badge-neon-emerald shadow-glow-emerald'
                  : 'glass-card text-slate-400 hover:text-white'
              }`}
            >
              {f}
            </button>
          ))}
        </div>
      </div>

      {/* Alerts Timeline List */}
      <div className="space-y-3.5">
        {filteredAlerts.length > 0 ? (
          filteredAlerts.map((item) => (
            <div
              key={item.id}
              className={`p-5 rounded-2xl border transition-all duration-200 flex items-start justify-between gap-4 ${
                !item.is_read
                  ? 'glass-card border-slate-700/90 shadow-glass-panel'
                  : 'glass-panel opacity-65 border-slate-800/60'
              }`}
            >
              <div className="flex items-start space-x-4">
                <div className="mt-0.5 p-2.5 rounded-xl bg-obsidian-900 border border-slate-700/60">
                  {item.severity === 'critical' ? (
                    <AlertTriangle className="w-5 h-5 text-rose-400" />
                  ) : item.severity === 'warning' ? (
                    <AlertTriangle className="w-5 h-5 text-amber-400" />
                  ) : (
                    <Info className="w-5 h-5 text-sky-400" />
                  )}
                </div>

                <div>
                  <div className="flex items-center gap-2.5">
                    <span className={`px-2.5 py-0.5 rounded-md text-[10px] font-extrabold uppercase tracking-wider ${
                      item.severity === 'critical' ? 'badge-neon-rose' :
                      item.severity === 'warning' ? 'badge-neon-amber' :
                      'badge-neon-sky'
                    }`}>
                      {item.severity}
                    </span>
                    <span className="text-xs font-bold text-emerald-400 font-mono">
                      Rake #{item.rake_number || 'SYSTEM'}
                    </span>
                    <span className="text-[11px] text-slate-400 font-mono">
                      {new Date(item.created_at).toLocaleString()}
                    </span>
                  </div>

                  <p className="text-sm text-slate-200 mt-2 font-sans leading-relaxed">
                    {item.message}
                  </p>
                </div>
              </div>

              {!item.is_read && (
                <button
                  onClick={() => handleAcknowledge(item.id)}
                  className="px-3.5 py-1.5 rounded-xl badge-neon-emerald text-xs font-bold transition-all active:scale-95 shrink-0"
                >
                  Acknowledge
                </button>
              )}
            </div>
          ))
        ) : (
          <div className="p-12 text-center glass-panel border border-slate-800/80 rounded-2xl text-slate-400 text-xs font-mono">
            No notifications matching the selected filter.
          </div>
        )}
      </div>
    </div>
  );
};
