"""
Module 5 — Analytics & Reporting
Response schemas for the /analytics/* endpoints.

Mirrors the four questions Chapter 4, Section 4.1.5 identifies as this
module's job: fleet-wide KPIs, halt-reason breakdown, corridor
performance, and a commodity split — each its own response shape so
the frontend can fetch (and the future Power BI report can be modelled
against) whichever slice it actually needs.
"""

from typing import List
from pydantic import BaseModel


class KPISummary(BaseModel):
    """Fleet-wide KPI tile row — the first thing an Admin sees (Chapter 3, Section 3.2)."""

    total_active_journeys: int
    delayed_count: int
    late_after_minutes: int
    critical_count: int
    on_time_count: int
    average_delay_minutes: float
    halts_logged_today: int
    on_time_performance_pct: float
    turnaround_time_hours: float = 18.5
    corridor_speed_index_kmph: float = 72.8
    ohe_power_reliability_pct: float = 98.6
    avg_yard_dwell_minutes: float = 38.4

    class Config:
        from_attributes = True


class MacroFreightPerformanceEntry(BaseModel):
    """5-Year Indian Railways Macro Freight Performance (Rail Goods Trace Data Sheet 1)."""
    fy: str
    loading_mt: float
    yoy_loading_pct: float
    earnings_cr: float
    yoy_earnings_pct: float
    avg_realization_per_tonne: float


class SaaSProjectionEntry(BaseModel):
    """FreightBuddy 3-Year Commercial Growth Projection (Rail Goods Trace Data Sheet 2)."""
    year: str
    end_customers: int
    avg_customers: float
    new_customers: int
    churned_customers: int
    revenue_inr: float
    ebitda_inr: float
    ending_arr_inr: float
    corridors_covered: int
    terminals_integrated: int
    team_size_fte: int


class CompetitiveBenchmarkEntry(BaseModel):
    """Competitive Capability Scoring Matrix (Rail Goods Trace Data Sheet 3 & 4)."""
    solution: str
    target_user: str
    freight_tracking: str
    halt_reason: str
    predictive_eta: str
    proactive_alerts: str
    self_serve_portal: str
    api_integration: str
    capability_score: float


class HaltReasonBreakdownEntry(BaseModel):
    reason_id: int
    label: str
    category: str
    halt_count: int
    total_delay_minutes: int

    class Config:
        from_attributes = True


class CorridorPerformanceEntry(BaseModel):
    route_id: int
    corridor_name: str
    journey_count: int
    average_delay_minutes: float
    on_time_performance_pct: float

    class Config:
        from_attributes = True


class CommoditySplitEntry(BaseModel):
    commodity: str
    journey_count: int
    percentage_of_fleet: float

    class Config:
        from_attributes = True


class AnalyticsDashboardResponse(BaseModel):
    kpi: KPISummary
    halt_reason_breakdown: List[HaltReasonBreakdownEntry]
    corridor_performance: List[CorridorPerformanceEntry]
    commodity_split: List[CommoditySplitEntry]
    macro_freight_performance: List[MacroFreightPerformanceEntry]
    saas_projections: List[SaaSProjectionEntry]
    competitive_benchmarks: List[CompetitiveBenchmarkEntry]
