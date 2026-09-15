export interface HaltReason {
  id: number;
  label: string;
  category?: string;
}

export interface HaltOut {
  id: number;
  journey_id: number;
  station_code: string;
  reason_label: string;
  start_time: string;
  end_time?: string | null;
}

export interface OperationalBoardEntry {
  journey_id: number;
  rake_number: string;
  commodity: string;
  route_name: string;
  current_station_code: string;
  current_station_name: string;
  status: string;
  halt_reason?: string | null;
  active_halt_id?: number | null;
  progress_pct: number;
  delay_minutes: number;
  scheduled_arrival: string;
  predicted_eta: string;
}

export interface OperationalBoardResponse {
  total_active: number;
  halted_count: number;
  critical_count: number;
  board: OperationalBoardEntry[];
}

export interface LogHaltPayload {
  journey_id: number;
  station_code: string;
  reason_id: number;
}

export interface LogHaltResponse {
  success: boolean;
  halt: HaltOut;
  alert_message: string;
}
