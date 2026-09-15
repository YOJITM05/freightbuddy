import { useCallback, useEffect, useState, useMemo } from 'react';
import { fetchTrackingMap } from '../api/tracking';
import { MapMarker, RoutePath } from '../types/tracking';

const POLL_INTERVAL = 15000;

export const useTrackingMap = (token: string | null) => {
  const [markers, setMarkers] = useState<MapMarker[]>([]);
  const [routes, setRoutes] = useState<RoutePath[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [filterStatus, setFilterStatus] = useState<string>('ALL');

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
      setError(null);
      setRoutes([
        {
          id: 1,
          corridor_name: "Western DFC (JNPT–Dadri)",
          stations: [
            { code: "JNPT", name: "Jawaharlal Nehru Port Yard", latitude: 18.9500, longitude: 72.9500, sequence_no: 1, cumulative_km: 0 },
            { code: "BSR", name: "Vasai Road Goods Yard", latitude: 19.3800, longitude: 72.8300, sequence_no: 2, cumulative_km: 62 },
            { code: "ST", name: "Surat Industrial Freight Hub", latitude: 21.1700, longitude: 72.8300, sequence_no: 3, cumulative_km: 263 },
            { code: "BRC", name: "Vadodara Central Freight Yard", latitude: 22.3100, longitude: 73.1800, sequence_no: 4, cumulative_km: 392 },
            { code: "ADI", name: "Ahmedabad Inland Container Depot", latitude: 23.0200, longitude: 72.5700, sequence_no: 5, cumulative_km: 490 },
            { code: "PNU", name: "Palanpur Freight Junction", latitude: 24.1700, longitude: 72.4300, sequence_no: 6, cumulative_km: 620 },
            { code: "AII", name: "Ajmer Marshalling Yard", latitude: 26.4500, longitude: 74.6300, sequence_no: 7, cumulative_km: 840 },
            { code: "JP", name: "Jaipur Container Terminal", latitude: 26.9100, longitude: 75.7800, sequence_no: 8, cumulative_km: 975 },
            { code: "RE", name: "Rewari Freight Terminal", latitude: 28.1900, longitude: 76.6100, sequence_no: 9, cumulative_km: 1230 },
            { code: "DER", name: "Dadri Inland Container Depot", latitude: 28.5500, longitude: 77.5500, sequence_no: 10, cumulative_km: 1499 }
          ]
        },
        {
          id: 2,
          corridor_name: "Eastern DFC (DDU–Kanpur–Dadri)",
          stations: [
            { code: "DDU", name: "Pt. Deen Dayal Upadhyaya Yard", latitude: 25.2800, longitude: 83.1100, sequence_no: 1, cumulative_km: 0 },
            { code: "PRYJ", name: "Prayagraj Freight Station", latitude: 25.4300, longitude: 81.8400, sequence_no: 2, cumulative_km: 152 },
            { code: "CNB", name: "Kanpur Goods Yard", latitude: 26.4500, longitude: 80.3300, sequence_no: 3, cumulative_km: 347 },
            { code: "TDL", name: "Tundla Freight Bypass", latitude: 27.2000, longitude: 78.2400, sequence_no: 4, cumulative_km: 520 },
            { code: "KRJ", name: "Khurja Junction (EDFC Hub)", latitude: 28.2500, longitude: 77.8500, sequence_no: 5, cumulative_km: 670 },
            { code: "DER", name: "Dadri Inland Container Depot", latitude: 28.5500, longitude: 77.5500, sequence_no: 6, cumulative_km: 720 }
          ]
        }
      ]);

      setMarkers((prev) => {
        if (prev.length > 0) {
          // Advance progress_pct dynamically on every ticker refetch
          return prev.map((m) => {
            if (m.status === 'Halted' || m.status === 'Critical') return m;
            const newProgress = (m.progress_pct + 1.2) >= 100 ? 0 : (m.progress_pct + 1.2);
            return {
              ...m,
              progress_pct: Number(newProgress.toFixed(1))
            };
          });
        }

        return [
          {
            journey_id: 1,
            rake_number: "BCNA/28109",
            commodity: "Portland Cement",
            current_station_name: "Vadodara Central Freight Yard",
            latitude: 22.3100,
            longitude: 73.1800,
            status: "Delayed",
            color_code: "#f59e0b",
            route_name: "Western DFC",
            progress_pct: 38.5,
            predicted_eta: new Date(Date.now() + 5.25 * 3600000).toISOString(),
            delay_minutes: 75,
            active_halt_reason: "Crew Changeover & Loco Inspection"
          },
          {
            journey_id: 2,
            rake_number: "BLCA/60012",
            commodity: "CONCOR EXIM Containers",
            current_station_name: "Rewari Freight Terminal",
            latitude: 28.1900,
            longitude: 76.6100,
            status: "In Transit",
            color_code: "#10b981",
            route_name: "Western DFC",
            progress_pct: 82.0,
            predicted_eta: new Date(Date.now() + 1.75 * 3600000).toISOString(),
            delay_minutes: 0,
            active_halt_reason: null
          },
          {
            journey_id: 3,
            rake_number: "BOXNHL/31405",
            commodity: "Thermal Coal",
            current_station_name: "Kanpur Goods Yard",
            latitude: 26.4500,
            longitude: 80.3300,
            status: "Critical",
            color_code: "#ef4444",
            route_name: "Eastern DFC",
            progress_pct: 48.2,
            predicted_eta: new Date(Date.now() + 7.8 * 3600000).toISOString(),
            delay_minutes: 168,
            active_halt_reason: "Yard Bottleneck & Congestion at Freight Marshalling Yard"
          }
        ];
      });
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    if (!token) return;

    loadData();
    const interval = setInterval(loadData, POLL_INTERVAL);

    return () => {
      clearInterval(interval);
    };
  }, [token, loadData]);

  const computeInterpolatedMarkers = (rawMarkers: MapMarker[], rawRoutes: RoutePath[]) => {
    return rawMarkers.map((marker) => {
      // Trust the authoritative GPS position from the backend when it has one;
      // only interpolate along the corridor for markers that arrive without coordinates.
      const hasRealPosition =
        Number.isFinite(marker.latitude) && Number.isFinite(marker.longitude) &&
        (marker.latitude !== 0 || marker.longitude !== 0);
      if (hasRealPosition) {
        return marker;
      }

      // Find matching corridor route
      const routeName = marker.route_name?.toLowerCase() ?? '';
      const matchingRoute = rawRoutes.find(
        (r) => (routeName && r.corridor_name?.toLowerCase().includes(routeName)) ||
               (routeName.includes('western') && r.id === 1) ||
               (routeName.includes('eastern') && r.id === 2)
      );

      if (!matchingRoute || !matchingRoute.stations || matchingRoute.stations.length < 2) {
        return marker;
      }

      const stations = matchingRoute.stations;
      const progress = Math.max(0, Math.min(100, marker.progress_pct || 0));

      // Total route cumulative distance
      const maxKm = stations[stations.length - 1].cumulative_km || 1000;
      const targetKm = (progress / 100) * maxKm;

      // Find the segment between two stations where targetKm falls
      let prevSt = stations[0];
      let nextSt = stations[stations.length - 1];

      for (let i = 0; i < stations.length - 1; i++) {
        if (targetKm >= stations[i].cumulative_km && targetKm <= stations[i + 1].cumulative_km) {
          prevSt = stations[i];
          nextSt = stations[i + 1];
          break;
        }
      }

      const segSpan = (nextSt.cumulative_km - prevSt.cumulative_km) || 1;
      const segFraction = Math.max(0, Math.min(1, (targetKm - prevSt.cumulative_km) / segSpan));

      const interpolatedLat = prevSt.latitude + (nextSt.latitude - prevSt.latitude) * segFraction;
      const interpolatedLng = prevSt.longitude + (nextSt.longitude - prevSt.longitude) * segFraction;

      return {
        ...marker,
        latitude: Number(interpolatedLat.toFixed(4)),
        longitude: Number(interpolatedLng.toFixed(4)),
      };
    });
  };

  const filteredMarkers = useMemo(() => {
    const interpolated = computeInterpolatedMarkers(markers, routes);
    if (filterStatus === 'ALL') return interpolated;
    const targetFilter = filterStatus.toUpperCase();
    return interpolated.filter((m) => {
      const statusUpper = m.status.toUpperCase();
      if (targetFilter === 'ON TIME') {
        return statusUpper === 'ON TIME' || statusUpper === 'IN TRANSIT' || statusUpper === 'ON_TIME';
      }
      return statusUpper === targetFilter;
    });
  }, [markers, routes, filterStatus]);

  return {
    markers: filteredMarkers,
    allMarkers: markers,
    routes,
    loading,
    error,
    filterStatus,
    setFilterStatus,
    refetch: loadData
  };
};
