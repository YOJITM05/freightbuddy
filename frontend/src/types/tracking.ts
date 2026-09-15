export interface StationPoint {
  code: string;
  name: string;
  latitude: number;
  longitude: number;
  sequence_no: number;
  cumulative_km: number;
}

export interface RoutePath {
  id: number;
  corridor_name: string;
  stations: StationPoint[];
}

export interface MapMarker {
  journey_id: number;
  rake_number: string;
  commodity: string;
  latitude: number;
  longitude: number;
  status: string; // "On Time" | "Delayed" | "Critical"
  color_code: string;
  current_station_name: string;
  route_name: string;
  progress_pct: number;
  predicted_eta: string;
  delay_minutes: number;
  active_halt_reason?: string | null;
}

export interface TrackingMapResponse {
  markers: MapMarker[];
  routes: RoutePath[];
}
