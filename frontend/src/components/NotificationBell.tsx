import React, { useEffect, useState } from 'react';
import { Bell, AlertTriangle, CheckCircle, Info, X } from 'lucide-react';
import { fetchNotifications, acknowledgeNotification } from '../api/notifications';
import { AlertSummaryResponse, AlertItem } from '../types/notification';
import { Link, useLocation } from 'react-router-dom';

interface NotificationBellProps {
  token: string;
}

export const NotificationBell: React.FC<NotificationBellProps> = ({ token }) => {
  const [summary, setSummary] = useState<AlertSummaryResponse | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const location = useLocation();
  const isNotificationsPage = location.pathname === '/notifications';

  const loadAlerts = async () => {
    try {
      const res = await fetchNotifications(token);
      setSummary(res);
    } catch (err) {
      console.error('Failed to fetch notifications bell:', err);
    }
  };

  useEffect(() => {
    loadAlerts();
    const interval = setInterval(loadAlerts, 15000);
    return () => clearInterval(interval);
  }, [token]);

  const handleAcknowledge = async (id: number, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await acknowledgeNotification(token, id);
      await loadAlerts();
    } catch (err) {
      console.error('Failed to acknowledge notification:', err);
    }
  };

  const unreadCount = summary?.unread_count || 0;

  return (
    <div className="relative">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="relative p-2 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-300 hover:text-white border border-slate-700/60 transition"
        title="Operational Alert Notifications"
      >
        <Bell className="w-5 h-5" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-red-500 text-[10px] font-black text-white shadow-lg animate-pulse">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-3 w-80 sm:w-96 rounded-2xl bg-slate-900 border border-slate-800 shadow-2xl z-50 overflow-hidden backdrop-blur-xl">
          <div className="p-4 border-b border-slate-800 flex items-center justify-between bg-slate-950/60">
            <div className="flex items-center space-x-2">
              <Bell className="w-4 h-4 text-emerald-400" />
              <h3 className="font-bold text-sm text-white">FOIS Alert Hub</h3>
              {unreadCount > 0 && (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-red-500/20 text-red-400 border border-red-500/30">
                  {unreadCount} Unread
                </span>
              )}
            </div>
            <button
              onClick={() => setIsOpen(false)}
              className="text-slate-400 hover:text-white transition"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="max-h-80 overflow-y-auto divide-y divide-slate-800/60">
            {summary?.alerts && summary.alerts.length > 0 ? (
              summary.alerts.slice(0, 5).map((item) => (
                <div
                  key={item.id}
                  className={`p-3.5 flex items-start space-x-3 transition ${
                    !item.is_read ? 'bg-slate-800/40' : 'hover:bg-slate-800/20'
                  }`}
                >
                  <div className="mt-0.5 shrink-0">
                    {item.severity === 'critical' ? (
                      <AlertTriangle className="w-4 h-4 text-red-400" />
                    ) : item.severity === 'warning' ? (
                      <AlertTriangle className="w-4 h-4 text-amber-400" />
                    ) : (
                      <Info className="w-4 h-4 text-sky-400" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs text-slate-200 font-medium leading-snug">{item.message}</p>
                    <div className="mt-1 flex items-center justify-between text-[10px] text-slate-400 font-mono">
                      <span>{new Date(item.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                      {!item.is_read && (
                        <button
                          onClick={(e) => handleAcknowledge(item.id, e)}
                          className="text-emerald-400 hover:underline font-bold"
                        >
                          Mark Read
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))
            ) : (
              <div className="p-6 text-center text-slate-400 text-xs">No active alerts.</div>
            )}
          </div>

          <div className="p-3 border-t border-slate-800 bg-slate-950/60 text-center">
            {!isNotificationsPage ? (
              <Link
                to="/notifications"
                onClick={() => setIsOpen(false)}
                className="text-xs font-bold text-emerald-400 hover:underline"
              >
                View All Notifications Hub ➔
              </Link>
            ) : (
              <span className="text-[11px] text-slate-400 font-medium">Currently viewing Notifications Hub</span>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
