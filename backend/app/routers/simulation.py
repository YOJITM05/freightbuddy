"""
Demo controls: they move the sample trains, stop them and change the weather.
Every change goes through the arrival model, so the expected times follow.
"""
from datetime import datetime, timedelta

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app import demo
from app.auth import get_current_user, require_staff
from app.database import get_db
from app.models import Alert, Halt, HaltReason, Journey, JourneyStatus, RoleType, User
from app.services.arrival_service import WEATHER, add_windows, km_left

router = APIRouter(prefix="/simulation", tags=["Demo controls"])

@router.post("/tick")
def advance_simulation_tick(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """
    Lets the demo clock catch up. Anyone signed in may ask, because the trains only ever follow
    the clock: asking more often does not move them further. Customers are told about their own trains only.
    """
    moving, arrived = demo.step(db)
    if current_user.role not in (RoleType.control_room, RoleType.admin):
        def own(j):
            return j.consignment and j.consignment.customer_id == current_user.id
        moving, arrived = [j for j in moving if own(j)], [j for j in arrived if own(j)]

    results = [{"journey_id": j.id, "status": "completed"} for j in arrived]
    for j in moving:
        w = getattr(j, "window", None) or {}
        results.append({
            "journey_id": j.id,
            "progress_pct": j.progress_pct,
            "current_speed_kmh": j.speed_kmph,
            "distance_remaining_km": round(km_left(j), 1),
            "ml_predicted_delay_min": round((j.predicted_eta - j.consignment.scheduled_arrival).total_seconds() / 60),
            "ml_predicted_eta": j.predicted_eta.isoformat(),
            "eta_low": w.get("eta_low"),
            "eta_high": w.get("eta_high"),
        })
    return {"status": "success", "updated_journeys": results}


def _reason_for(db: Session, text: str) -> HaltReason:
    """The recorded reason closest to what the demo button said."""
    words = [w for w in text.lower().replace("+", " ").split() if len(w) > 2]
    reasons = db.query(HaltReason).order_by(HaltReason.id).all()
    return max(reasons, key=lambda r: sum(w in f"{r.label} {r.category}".lower() for w in words))


@router.post("/inject-halt")
def inject_simulation_halt(journey_id: int, halt_minutes: int = 25, reason: str = "Signal Hold", current_user: User = Depends(require_staff), db: Session = Depends(get_db)):
    """Stops a train as if it had already stood for `halt_minutes`, and tells the control room and the customer."""
    j = db.query(Journey).filter(Journey.id == journey_id).first()
    if not j:
        raise HTTPException(status_code=404, detail="Journey not found")
    if not 0 < halt_minutes <= 1440:
        raise HTTPException(status_code=422, detail="A stop must be between 1 and 1440 minutes")

    if j.active_halt:
        j.active_halt.end_time = datetime.utcnow()
    start = datetime.utcnow() - timedelta(minutes=halt_minutes)
    db.add(Halt(journey_id=j.id, station_code=j.current_station_code, reason_id=_reason_for(db, reason).id,
                logged_by=current_user.id, start_time=start))
    if j.consignment and j.consignment.booking_date and j.consignment.booking_date > start:
        j.consignment.booking_date = start
    j.status = JourneyStatus.halted
    j.speed_kmph = 0.0
    db.flush()
    db.refresh(j, ["halts"])
    add_windows(db, [j])

    rake_no = j.train.rake_number if j.train else f"Rake #{journey_id}"
    st_name = j.current_station.name if j.current_station else "En Route Yard"
    sev = "warning" if halt_minutes < 60 else "critical"

    for ctrl in db.query(User).filter(User.role == RoleType.control_room).all():
        db.add(Alert(
            user_id=ctrl.id,
            journey_id=j.id,
            severity=sev,
            message=f"🚨 CONTROL ROOM ALERT: Rake #{rake_no} halted at {st_name} (+{halt_minutes}m delay, Reason: {reason}). Priority action required.",
            created_at=datetime.utcnow(),
            is_read=False
        ))
    if j.consignment and j.consignment.customer_id:
        c_name = j.consignment.shipper_name or "Cargo Freight"
        db.add(Alert(
            user_id=j.consignment.customer_id,
            journey_id=j.id,
            severity=sev,
            message=f"📦 CUSTOMER UPDATE: Your shipment ({c_name}) on Rake #{rake_no} is halted at {st_name}. The expected arrival has been updated.",
            created_at=datetime.utcnow(),
            is_read=False
        ))
    db.commit()

    return {
        "message": f"Injected {halt_minutes}m halt reason: {reason}",
        "journey_id": journey_id,
        "new_status": "halted",
        "new_ml_predicted_delay_min": round((j.predicted_eta - j.consignment.scheduled_arrival).total_seconds() / 60),
        "new_ml_predicted_eta": j.predicted_eta.isoformat()
    }


@router.post("/update-speed")
def update_simulation_speed(journey_id: int, speed_kmh: float = 40.0, weather_factor: float = 1.0, current_user: User = Depends(require_staff), db: Session = Depends(get_db)):
    """Changes a train's speed and the weather around it."""
    j = db.query(Journey).filter(Journey.id == journey_id).first()
    if not j:
        raise HTTPException(status_code=404, detail="Journey not found")
    WEATHER[journey_id] = max(1.0, min(1.5, weather_factor))
    if j.status != JourneyStatus.halted:
        j.speed_kmph = max(15.0, min(90.0, speed_kmh))
    add_windows(db, [j])
    db.commit()
    state = {"speed_kmh": j.speed_kmph, "weather_impact_factor": WEATHER[journey_id]}
    return {"message": "Updated telemetry speed & weather condition", "journey_id": journey_id, "state": state}


@router.post("/reset")
def reset_simulation(current_user: User = Depends(require_staff), db: Session = Depends(get_db)):
    """Starts the demo again: every sample train at its start, on time."""
    return {"status": "reset", "journeys_reset": demo.restart(db)}
