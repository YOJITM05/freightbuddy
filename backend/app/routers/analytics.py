"""
Module 5 — Analytics & Reporting

Endpoints:
  GET /analytics/dashboard    -> combined KPI + breakdown + corridor + commodity payload
  GET /analytics/kpi          -> KPI tiles only
  GET /analytics/halt-reasons -> halt-reason delay breakdown only
  GET /analytics/corridors    -> corridor performance table only
  GET /analytics/commodities  -> commodity split only

All five are Admin-only, gated through the same require_role()
dependency Module 1 exposes (Chapter 3, Section 3.3, Step 4).
"""

from typing import List
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database import get_db
from app.auth import require_role
from app.models import User
from app.crud.dashboard import compute_delay_minutes, compute_status
from app.schemas.analytics import (
    KPISummary,
    HaltReasonBreakdownEntry,
    CorridorPerformanceEntry,
    CommoditySplitEntry,
    AnalyticsDashboardResponse,
)
from app.services.analytics_service import (
    get_kpi_summary,
    get_halt_reason_breakdown,
    get_corridor_performance,
    get_commodity_split,
    get_analytics_dashboard,
)

router = APIRouter(prefix="/analytics", tags=["Analytics & Reporting"])


@router.get("/dashboard", response_model=AnalyticsDashboardResponse)
def analytics_dashboard(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role("admin")),
):
    return get_analytics_dashboard(db)


@router.get("/kpi", response_model=KPISummary)
def analytics_kpi(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role("admin")),
):
    return get_kpi_summary(db)


@router.get("/halt-reasons", response_model=List[HaltReasonBreakdownEntry])
def analytics_halt_reasons(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role("admin")),
):
    return get_halt_reason_breakdown(db)


@router.get("/corridors", response_model=List[CorridorPerformanceEntry])
def analytics_corridors(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role("admin")),
):
    return get_corridor_performance(db)


@router.get("/commodities", response_model=List[CommoditySplitEntry])
def analytics_commodities(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role("admin")),
):
    return get_commodity_split(db)


@router.get("/powerbi-export")
def export_powerbi_dataset(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role("admin")),  # Admin-only (Chapter 3, Section 3.3, Step 4)
):
    from fastapi.responses import Response
    from app.models import Journey, Halt, HaltReason
    from app.services.arrival_service import add_windows
    from csv import writer
    import io

    journeys = add_windows(db, db.query(Journey).all())

    # Build a lookup: journey_id -> halt_reason_category
    # (active halt's reason category, or "None" if no active halt)
    active_halts = (
        db.query(Halt.journey_id, Halt.reason_id)
        .filter(Halt.end_time.is_(None))
        .all()
    )
    halt_reason_map = {}
    for j_id, reason_id in active_halts:
        reason = db.query(HaltReason).filter(HaltReason.id == reason_id).first()
        if reason:
            halt_reason_map[j_id] = reason.category or "None"
        else:
            halt_reason_map[j_id] = "None"

    headers = [
        "rake_number", "loco_type", "wagon_type", "commodity",
        "shipper_name", "origin_yard", "destination_yard", "corridor",
        "current_station", "speed_kmph", "progress_pct", "status",
        "delay_minutes", "halt_reason_category", "capacity_tonnes"
    ]

    output = io.StringIO()
    csv_writer = writer(output)
    csv_writer.writerow(headers)

    for j in journeys:
        train = j.consignment.train if j.consignment else None
        shipper = j.consignment.shipper_name if j.consignment else "N/A"
        delay = compute_delay_minutes(j)
        status_label = compute_status(j)

        # Get halt reason category from active halt lookup
        halt_reason_cat = halt_reason_map.get(j.id, "None")

        row = [
            train.rake_number if train else "N/A",
            train.loco_type if train else "N/A",
            train.wagon_type if train else "N/A",
            train.commodity if train else "N/A",
            shipper,
            train.origin_yard if train else "N/A",
            train.destination_yard if train else "N/A",
            j.route.corridor_name if j.route else "N/A",
            j.current_station.name if j.current_station else "En Route",
            j.speed_kmph or 0.0,
            j.progress_pct or 0.0,
            status_label,
            delay,
            halt_reason_cat,
            train.capacity_tonnes if train else 0
        ]
        csv_writer.writerow(row)

    content = output.getvalue()

    return Response(
        content=content,
        media_type="text/csv",
        headers={
            "Content-Disposition": "attachment; filename=freightbuddy_powerbi_telemetry_dataset.csv"
        }
    )

