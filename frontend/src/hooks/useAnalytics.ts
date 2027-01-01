import { useEffect, useRef, useState } from "react";
import { fetchAnalyticsDashboard } from "../api/analytics";
import type { AnalyticsDashboardResponse } from "../types/analytics";

// Aggregate KPIs don't need to refresh on the same 15-second cadence
// as a single journey's position (Modules 3 and 4) — 30 seconds keeps
// the Admin dashboard current without re-running four GROUP BY queries
// twice as often as the underlying numbers can meaningfully change.
const POLL_INTERVAL_MS = 30_000;

interface UseAnalyticsResult {
  data: AnalyticsDashboardResponse | null;
  isLoading: boolean;
  error: string | null;
  lastUpdated: Date | null;
}

/**
 * Polls GET /analytics/dashboard on a 30-second cadence. Mirrors the
 * mount-guarded polling pattern established in Module 3's
 * useTrackingMap and Module 4's useOperationalBoard.
 */
export function useAnalytics(token: string | null): UseAnalyticsResult {
  const [data, setData] = useState<AnalyticsDashboardResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

  const isMounted = useRef(true);

  useEffect(() => {
    if (!token) return;

    isMounted.current = true;

    async function load() {
      try {
        const result = await fetchAnalyticsDashboard(token as string);
        if (!isMounted.current) return;
        setData(result);
        setLastUpdated(new Date());
        setError(null);
      } catch (err) {
        if (!isMounted.current) return;
        console.error("Analytics request failed:", err);
        setError("Reports could not be loaded. Check your connection, then try again.");
      } finally {
        if (isMounted.current) setIsLoading(false);
      }
    }

    load();
    const interval = setInterval(load, POLL_INTERVAL_MS);

    return () => {
      isMounted.current = false;
      clearInterval(interval);
    };
  }, [token]);

  return { data, isLoading, error, lastUpdated };
}
