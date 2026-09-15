from datetime import datetime
from typing import List, Optional
from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.models import Journey, Consignment, Halt, HaltReason, Alert, User, JourneyStatus
from app.schemas.halt import HaltOut, OperationalBoardEntry, LogHaltResponse
from app.crud.dashboard import compute_delay_minutes, compute_status


def get_halt_reasons(db: Session) -> List[HaltReason]:
    return db.query(HaltReason).all()


def get_operational_board(db: Session) -> List[OperationalBoardEntry]:
    journeys = (
        db.query(Journey)
        .filter(Journey.status != JourneyStatus.completed)
        .order_by(Journey.predicted_eta.asc())
        .all()
    )

    board = []
    for j in journeys:
        delay = compute_delay_minutes(j)
        status_label = compute_status(j)
        active_h = j.active_halt

        halt_reason_label = None
        active_halt_id = None
        if active_h:
            active_halt_id = active_h.id
            if active_h.reason:
                halt_reason_label = active_h.reason.label

        board.append(
            OperationalBoardEntry(
                journey_id=j.id,
                rake_number=j.train.rake_number if j.train else "N/A",
                commodity=j.train.commodity if j.train else "N/A",
                route_name=j.route.corridor_name if j.route else "N/A",
                current_station_code=j.current_station_code or "",
                current_station_name=j.current_station.name if j.current_station else "N/A",
                status=status_label,
                halt_reason=halt_reason_label,
                active_halt_id=active_halt_id,
                progress_pct=j.progress_pct,
                delay_minutes=delay,
                scheduled_arrival=j.consignment.scheduled_arrival,
                predicted_eta=j.predicted_eta,
            )
        )
    return board


def log_halt(db: Session, journey_id: int, station_code: str, reason_id: int, logged_by_user_id: int) -> LogHaltResponse:
    journey = db.query(Journey).filter(Journey.id == journey_id).first()
    if not journey:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Journey not found")

    reason = db.query(HaltReason).filter(HaltReason.id == reason_id).first()
    if not reason:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Invalid Halt Reason ID")

    # Close any active halt if exists
    active_h = journey.active_halt
    if active_h:
        active_h.end_time = datetime.utcnow()

    # Create new Halt
    new_halt = Halt(
        journey_id=journey.id,
        station_code=station_code,
        reason_id=reason.id,
        logged_by=logged_by_user_id,
        start_time=datetime.utcnow()
    )
    db.add(new_halt)

    # Update journey status to halted & speed 0
    journey.status = JourneyStatus.halted
    journey.current_station_code = station_code
    journey.speed_kmph = 0.0

    # ML Inference Re-calculation for dynamic ETA upon manual halt creation
    try:
        from app.ml.eta_predictor import predict_freight_eta
        stations = sorted(journey.route.stations, key=lambda s: s.sequence_no) if journey.route and journey.route.stations else []
        total_route_km = stations[-1].cumulative_km if stations else 1000.0
        distance_remaining_km = max(1.0, total_route_km * (1.0 - ((journey.progress_pct or 0.0) / 100.0)))
        cum_halt_min = sum(h.duration_minutes or 0 for h in journey.halts if h.duration_minutes) + 30.0

        ml_res = predict_freight_eta(
            distance_remaining_km=distance_remaining_km,
            current_speed_kmh=0.0,
            scheduled_duration_min=(total_route_km / 60.0) * 60.0,
            cumulative_halt_delay_min=cum_halt_min,
            rake_weight_tonnes=4500.0,
            loco_hp=9000.0,
            track_congestion_index=1.3,
            weather_impact_factor=1.0,
            base_scheduled_arrival=journey.consignment.scheduled_arrival if journey.consignment else None
        )
        journey.predicted_eta = datetime.fromisoformat(ml_res["predicted_eta_iso"].replace("Z", "+00:00"))
    except Exception as e:
        print(f"[ML HALT LOG WARNING]: {e}")

    # Generate Dual-Role Notifications (Customer & Control Room)
    rake_no = journey.train.rake_number if journey.train else f"Rake #{journey_id}"
    alert_msg = f"Train {rake_no} halted at {station_code} due to: {reason.label}"

    # 1. Customer Alert
    customer_id = journey.consignment.customer_id if journey.consignment else None
    if customer_id:
        db.add(Alert(
            user_id=customer_id,
            journey_id=journey.id,
            message=f"📦 CUSTOMER UPDATE: Shipment on Rake #{rake_no} halted at {station_code} ({reason.label}). Dynamic ML ETA recalculated.",
            created_at=datetime.utcnow()
        ))

    # 2. Control Room Alert
    from app.models import RoleType
    control_users = db.query(User).filter(User.role == RoleType.control_room).all()
    for ctrl in control_users:
        db.add(Alert(
            user_id=ctrl.id,
            journey_id=journey.id,
            message=f"🚨 CONTROL ROOM ALERT: Rake #{rake_no} logged halt at {station_code} ({reason.label}). Action required.",
            created_at=datetime.utcnow()
        ))

    db.commit()
    db.refresh(new_halt)

    halt_out = HaltOut(
        id=new_halt.id,
        journey_id=new_halt.journey_id,
        station_code=new_halt.station_code,
        reason_label=reason.label,
        start_time=new_halt.start_time,
        end_time=new_halt.end_time,
        duration_minutes=new_halt.duration_minutes
    )

    return LogHaltResponse(
        success=True,
        halt=halt_out,
        alert_message=alert_msg
    )



def resolve_halt(db: Session, halt_id: int) -> HaltOut:
    halt = db.query(Halt).filter(Halt.id == halt_id).first()
    if not halt:
        # Fallback: check if halt_id was passed as journey_id
        journey = db.query(Journey).filter(Journey.id == halt_id).first()
        if journey:
            if journey.active_halt:
                halt = journey.active_halt
            else:
                journey.status = JourneyStatus.in_transit
                db.commit()
                return HaltOut(
                    id=0,
                    journey_id=journey.id,
                    station_code=journey.current_station_code or "N/A",
                    reason_label="Resumed",
                    start_time=datetime.utcnow(),
                    end_time=datetime.utcnow()
                )

    if not halt:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Halt record not found")

    halt.end_time = datetime.utcnow()

    # Update journey back to in_transit and restore cruising speed
    if halt.journey:
        halt.journey.status = JourneyStatus.in_transit
        halt.journey.speed_kmph = 45.0

        # Clear active halt alert notification
        customer_id = halt.journey.consignment.customer_id if halt.journey.consignment else None
        if customer_id:
            alert = Alert(
                user_id=customer_id,
                journey_id=halt.journey.id,
                message=f"Train {halt.journey.train.rake_number if halt.journey.train else ''} resumed journey from {halt.station_code}."
            )
            db.add(alert)

    db.commit()
    db.refresh(halt)

    return HaltOut(
        id=halt.id,
        journey_id=halt.journey_id,
        station_code=halt.station_code,
        reason_label=halt.reason.label if halt.reason else "Operational",
        start_time=halt.start_time,
        end_time=halt.end_time,
        duration_minutes=halt.duration_minutes
    )
