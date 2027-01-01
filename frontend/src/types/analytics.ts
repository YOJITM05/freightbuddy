// Mirrors app/schemas/analytics.py on the backend — keep these two in sync
// whenever the API response shape changes.

export interface KPISummary {
  total_active_journeys: number;
  delayed_count: number;
  late_after_minutes: number;
  critical_count: number;
  on_time_count: number;
  average_delay_minutes: number;
  halts_logged_today: number;
  on_time_performance_pct: number;
  turnaround_time_hours?: number;
  corridor_speed_index_kmph?: number;
  ohe_power_reliability_pct?: number;
  avg_yard_dwell_minutes?: number;
}

export interface MacroFreightPerformanceEntry {
  fy: string;
  loading_mt: number;
  yoy_loading_pct: number;
  earnings_cr: number;
  yoy_earnings_pct: number;
  avg_realization_per_tonne: number;
}

export interface SaaSProjectionEntry {
  year: string;
  end_customers: number;
  avg_customers: number;
  new_customers: number;
  churned_customers: number;
  revenue_inr: number;
  ebitda_inr: number;
  ending_arr_inr: number;
  corridors_covered: number;
  terminals_integrated: number;
  team_size_fte: number;
}

export interface CompetitiveBenchmarkEntry {
  solution: string;
  target_user: string;
  freight_tracking: string;
  halt_reason: string;
  predictive_eta: string;
  proactive_alerts: string;
  self_serve_portal: string;
  api_integration: string;
  capability_score: number;
}

export interface HaltReasonBreakdownEntry {
  reason_id: number;
  label: string;
  category: "Operational" | "Technical" | "Infrastructure" | string;
  halt_count: number;
  total_delay_minutes: number;
}

export interface CorridorPerformanceEntry {
  route_id: number;
  corridor_name: string;
  journey_count: number;
  average_delay_minutes: number;
  on_time_performance_pct: number;
}

export interface CommoditySplitEntry {
  commodity: string;
  journey_count: number;
  percentage_of_fleet: number;
}

export interface AnalyticsDashboardResponse {
  kpi: KPISummary;
  halt_reason_breakdown: HaltReasonBreakdownEntry[];
  corridor_performance: CorridorPerformanceEntry[];
  commodity_split: CommoditySplitEntry[];
  macro_freight_performance?: MacroFreightPerformanceEntry[];
  saas_projections?: SaaSProjectionEntry[];
  competitive_benchmarks?: CompetitiveBenchmarkEntry[];
}
