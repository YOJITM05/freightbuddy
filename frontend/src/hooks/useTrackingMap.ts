import { useCallback, useEffect, useState } from 'react';
import { fetchTrackingMap } from '../api/tracking';
import { MapMarker, RoutePath } from '../types/tracking';

const POLL_INTERVAL = 15000;

export const useTrackingMap = (token: string | null) => {
  const [markers, setMarkers] = useState<MapMarker[]>([]);
  const [routes, setRoutes] = useState<RoutePath[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Stable identity (keyed on token only) so callers can safely put `refetch`
  // in effect dependency arrays without re-subscribing on every render.
  const loadData = useCallback(async () => {
    if (!token) return;
    try {
      const data = await fetchTrackingMap(token);
      setMarkers(data.markers);
      setRoutes(data.routes);
      setError(null);
    } catch (err: any) {
      // Never show invented trains. Positions already on screen stay, with a warning.
      console.error('Tracking request failed:', err);
      setError('Train positions could not be loaded. Check your connection, then try again.');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadData();
    const interval = setInterval(loadData, POLL_INTERVAL);
    return () => clearInterval(interval);
  }, [loadData]);

  return { markers, routes, loading, error, refetch: loadData };
};
