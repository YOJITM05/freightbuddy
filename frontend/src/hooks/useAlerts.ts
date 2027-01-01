import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchNotifications } from '../api/notifications';
import { AlertSummaryResponse } from '../types/notification';
import { plainAlert } from '../lib/format';
import { toast } from '../ui/toast';

const POLL_INTERVAL = 15000;

/** One shared copy of the alerts for the menu badge and the page. New ones also pop up. */
export const useAlerts = (token: string | null) => {
  const [data, setData] = useState<AlertSummaryResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const newest = useRef<number | null>(null);

  const refresh = useCallback(async () => {
    if (!token) return;
    try {
      const res = await fetchNotifications(token);
      const top = Math.max(0, ...res.alerts.map((a) => a.id));
      if (newest.current !== null) {
        // Staff get one alert and the customer another for the same stop, so show only the latest.
        const fresh = res.alerts.filter((a) => a.id > newest.current! && !a.is_read);
        if (fresh.length) toast(plainAlert(fresh[0].message));
      }
      newest.current = top;
      setData(res);
      setError(null);
    } catch (err) {
      console.error('Alerts request failed:', err);
      setError('Alerts could not be loaded. Check your connection, then try again.');
    }
  }, [token]);

  useEffect(() => {
    newest.current = null;
    setData(null);
    refresh();
    const id = setInterval(refresh, POLL_INTERVAL);
    return () => clearInterval(id);
  }, [refresh]);

  return { data, error, refresh };
};
