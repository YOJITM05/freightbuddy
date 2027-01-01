"""
Module 5 — Analytics & Reporting
Core aggregation logic behind every /analytics/* endpoint.

This is the module Chapter 4 (Section 4.1.5) and the Synopsis
(Section 4.5) both point to when they justify Module 4's fixed
Halt_Reasons dropdown: every query below is a GROUP BY that is only
trustworthy because a Halt's reason_id can never be free text. Nothing
here is written to — every function is a read-only aggregation over
data Modules 2-4 already produce, which is also exactly what lets the
same PostgreSQL database feed both these endpoints and the Power BI
Desktop report side by side (Chapter 2, Section 2.3.3).
"""

from datetime import datetime, time
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.crud.dashboard import LATE_AFTER_MINUTES, compute_status
from app.models import Journey, Consignment, Train, Route, Halt, HaltReason
from app.services.arrival_service import add_windows

CRITICAL_DELAY_MINUTES = 120
ACTIVE_STATUSES = ("On Time", "Delayed", "Critical", "Halted")


def get_kpi_summary(db: Session) -> dict:
    """
    Fleet-wide KPI tiles (Chapter 3, Section 3.2 — Admin requirements):
    total active journeys, delayed count, average delay, halts logged
    today, and overall on-time performance percentage.
    """
    journeys = add_windows(db, (
        db.query(Journey)
        .join(Consignment, Journey.consignment_id == Consignment.id)
        .all()
    ))

    total = len(journeys)
    if total == 0:
        return {
            "total_active_journeys": 0,
            "delayed_count": 0,
            "critical_count": 0,
            "on_time_count": 0,
            "average_delay_minutes": 0.0,
            "halts_logged_today": 0,
            "on_time_performance_pct": 0.0,
            "late_after_minutes": LATE_AFTER_MINUTES,
        }

    # Same rule as the train list: a stopped train, or one 2 hours late, is critical.
    statuses = [compute_status(j) for j in journeys if j.predicted_eta and j.consignment.scheduled_arrival]
    delayed = statuses.count("Delayed")
    critical = statuses.count("Critical") + statuses.count("halted")
    on_time = total - delayed - critical

    delay_minutes = []
    for j in journeys:
        if j.predicted_eta is None or not j.consignment or not j.consignment.scheduled_arrival:
            continue
        delta = j.predicted_eta - j.consignment.scheduled_arrival
        delay_minutes.append(max(0, int(delta.total_seconds() // 60)))

    avg_delay = (sum(delay_minutes) / len(delay_minutes)) if delay_minutes else 0.0

    today_start = datetime.combine(datetime.utcnow().date(), time.min)
    halts_today = (
        db.query(func.count(Halt.id))
        .filter(Halt.start_time >= today_start)
        .scalar()
    ) or 0

    on_time_pct = (on_time / total * 100) if total else 0.0

    return {
        "total_active_journeys": total,
        "delayed_count": delayed,
        "critical_count": critical,
        "on_time_count": on_time,
        "average_delay_minutes": round(avg_delay, 1),
        "halts_logged_today": halts_today,
        "on_time_performance_pct": round(on_time_pct, 1),
        "late_after_minutes": LATE_AFTER_MINUTES,
    }


def get_halt_reason_breakdown(db: Session) -> list:
    """
    The single most useful query in the system (Synopsis, Section 4.5):
    which halt reason is responsible for the most total delay-hours,
    sorted worst first. Reliable purely because Module 4 never lets a
    reason be typed as free text (Chapter 4, Section 4.1.4).
    """
    halt_reasons = db.query(HaltReason).all()
    results = []

    for hr in halt_reasons:
        halts = db.query(Halt).filter(Halt.reason_id == hr.id).all()
        h_count = len(halts)
        tot_mins = 0
        for h in halts:
            if h.end_time and h.start_time:
                tot_mins += int((h.end_time - h.start_time).total_seconds() // 60)
            elif h.start_time:
                tot_mins += int((datetime.utcnow() - h.start_time).total_seconds() // 60)
        
        results.append({
            "reason_id": hr.id,
            "label": hr.label,
            "category": hr.category or "Operational",
            "halt_count": h_count,
            "total_delay_minutes": tot_mins,
        })

    results.sort(key=lambda r: r["total_delay_minutes"], reverse=True)
    return results


def get_corridor_performance(db: Session) -> list:
    """
    Average delay and on-time percentage per freight corridor
    (Chapter 3, Section 3.2 — Admin requirements), used to spot
    corridor-level bottlenecks Chapter 1's problem statement identifies
    Indian Railways as currently unable to see.
    """
    routes = db.query(Route).all()
    results = []

    for r in routes:
        journeys = add_windows(db, db.query(Journey).filter(Journey.route_id == r.id).all())
        count = len(journeys)
        delays = []
        on_time = 0

        for j in journeys:
            if j.predicted_eta is not None and j.consignment and j.consignment.scheduled_arrival:
                delta = j.predicted_eta - j.consignment.scheduled_arrival
                delay = max(0, int(delta.total_seconds() // 60))
                delays.append(delay)
                if compute_status(j) == "On Time":
                    on_time += 1

        avg_delay = (sum(delays) / len(delays)) if delays else 0.0
        on_time_pct = (on_time / count * 100) if count else 0.0

        results.append({
            "route_id": r.id,
            "corridor_name": r.corridor_name,
            "journey_count": count,
            "average_delay_minutes": round(avg_delay, 1),
            "on_time_performance_pct": round(on_time_pct, 1),
        })

    results.sort(key=lambda r: r["average_delay_minutes"], reverse=True)
    return results


def get_commodity_split(db: Session) -> list:
    """
    Commodity-wise share of active journeys (Section 3.5.5), feeding the
    Admin dashboard's Commodity Split pie chart (Chapter 2, Section 2.1.4).
    """
    trains = db.query(Train).all()
    total_journeys = db.query(Journey).count() or 1

    by_commodity = {}
    for t in trains:
        comm = t.commodity or "Other Cargo"
        # Find journeys for consignments on this train
        consignments = db.query(Consignment).filter(Consignment.train_id == t.id).all()
        c_ids = [c.id for c in consignments]
        j_count = db.query(Journey).filter(Journey.consignment_id.in_(c_ids)).count() if c_ids else 0
        by_commodity[comm] = by_commodity.get(comm, 0) + j_count

    results = []
    for comm, j_count in by_commodity.items():
        pct = round((j_count / total_journeys) * 100, 1)
        results.append({
            "commodity": comm,
            "journey_count": j_count,
            "percentage_of_fleet": pct,
        })

    results.sort(key=lambda r: r["journey_count"], reverse=True)
    return results


def get_macro_freight_performance() -> list:
    """5-Year Indian Railways Macro Freight Performance (2019-20 to 2023-24)."""
    return [
        {
            "fy": "2019-20",
            "loading_mt": 1210.0,
            "yoy_loading_pct": 0.0,
            "earnings_cr": 113489.0,
            "yoy_earnings_pct": 0.0,
            "avg_realization_per_tonne": 937.93,
        },
        {
            "fy": "2020-21",
            "loading_mt": 1233.0,
            "yoy_loading_pct": 1.9,
            "earnings_cr": 117386.0,
            "yoy_earnings_pct": 3.43,
            "avg_realization_per_tonne": 952.04,
        },
        {
            "fy": "2021-22",
            "loading_mt": 1418.0,
            "yoy_loading_pct": 15.0,
            "earnings_cr": 141096.0,
            "yoy_earnings_pct": 20.2,
            "avg_realization_per_tonne": 995.04,
        },
        {
            "fy": "2022-23",
            "loading_mt": 1512.0,
            "yoy_loading_pct": 6.63,
            "earnings_cr": 162263.0,
            "yoy_earnings_pct": 15.0,
            "avg_realization_per_tonne": 1073.17,
        },
        {
            "fy": "2023-24",
            "loading_mt": 1591.0,
            "yoy_loading_pct": 5.22,
            "earnings_cr": 168294.0,
            "yoy_earnings_pct": 3.72,
            "avg_realization_per_tonne": 1057.79,
        },
    ]


def get_saas_projections() -> list:
    """FreightBuddy 3-Year Commercial SaaS Projections (Y1–Y3)."""
    return [
        {
            "year": "Y1",
            "end_customers": 44,
            "avg_customers": 27.5,
            "new_customers": 48,
            "churned_customers": 9,
            "revenue_inr": 16480794.29,
            "ebitda_inr": -7591324.86,
            "ending_arr_inr": 26574138.20,
            "corridors_covered": 2,
            "terminals_integrated": 2,
            "team_size_fte": 6,
        },
        {
            "year": "Y2",
            "end_customers": 102,
            "avg_customers": 77.4,
            "new_customers": 84,
            "churned_customers": 26,
            "revenue_inr": 46432199.37,
            "ebitda_inr": 8687369.46,
            "ending_arr_inr": 61300332.25,
            "corridors_covered": 5,
            "terminals_integrated": 6,
            "team_size_fte": 10,
        },
        {
            "year": "Y3",
            "end_customers": 173,
            "avg_customers": 142.6,
            "new_customers": 120,
            "churned_customers": 49,
            "revenue_inr": 85583211.32,
            "ebitda_inr": 31462729.62,
            "ending_arr_inr": 103764295.06,
            "corridors_covered": 10,
            "terminals_integrated": 12,
            "team_size_fte": 16,
        },
    ]


def get_competitive_benchmarks() -> list:
    """Competitive Capability Scoring Matrix."""
    return [
        {
            "solution": "FreightBuddy Intelligence Layer",
            "target_user": "Freight Customers + IR Ops",
            "freight_tracking": "Yes (Real-Time GIS)",
            "halt_reason": "Yes (Standard Taxonomy)",
            "predictive_eta": "Yes (AI Engine)",
            "proactive_alerts": "Yes (Automated)",
            "self_serve_portal": "Yes (Multi-Tenant)",
            "api_integration": "Yes (APIs & Webhooks)",
            "capability_score": 6.0,
        },
        {
            "solution": "Global Visibility Platforms (project44 / FourKites)",
            "target_user": "Large Enterprises",
            "freight_tracking": "Partial",
            "halt_reason": "Partial",
            "predictive_eta": "Yes",
            "proactive_alerts": "Yes",
            "self_serve_portal": "Yes",
            "api_integration": "Yes",
            "capability_score": 4.0,
        },
        {
            "solution": "FOIS / FBD Customer Portal (CRIS, IR)",
            "target_user": "Freight Customers + IR",
            "freight_tracking": "Yes",
            "halt_reason": "Partial",
            "predictive_eta": "Partial",
            "proactive_alerts": "Partial",
            "self_serve_portal": "Yes",
            "api_integration": "Yes",
            "capability_score": 3.0,
        },
        {
            "solution": "3PL / TMS Tracking (Delhivery / Shiprocket style)",
            "target_user": "SMEs + eCommerce",
            "freight_tracking": "No / Partial",
            "halt_reason": "No",
            "predictive_eta": "Yes (Road)",
            "proactive_alerts": "Yes",
            "self_serve_portal": "Yes",
            "api_integration": "Yes",
            "capability_score": 2.0,
        },
        {
            "solution": "SFOORTI App (CRIS, Internal IR)",
            "target_user": "IR Zonal Ops Only",
            "freight_tracking": "Yes",
            "halt_reason": "Partial",
            "predictive_eta": "Partial",
            "proactive_alerts": "Partial",
            "self_serve_portal": "No",
            "api_integration": "No",
            "capability_score": 1.0,
        },
        {
            "solution": "Passenger Live Apps (RailYatri / NTES)",
            "target_user": "Passengers",
            "freight_tracking": "No",
            "halt_reason": "No",
            "predictive_eta": "No",
            "proactive_alerts": "No",
            "self_serve_portal": "No",
            "api_integration": "No",
            "capability_score": 0.0,
        },
    ]


def get_analytics_dashboard(db: Session) -> dict:
    """Combines all aggregations and benchmark data into single response."""
    return {
        "kpi": get_kpi_summary(db),
        "halt_reason_breakdown": get_halt_reason_breakdown(db),
        "corridor_performance": get_corridor_performance(db),
        "commodity_split": get_commodity_split(db),
        "macro_freight_performance": get_macro_freight_performance(),
        "saas_projections": get_saas_projections(),
        "competitive_benchmarks": get_competitive_benchmarks(),
    }
