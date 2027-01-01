from sqlalchemy.orm import Session, joinedload
from app.models import Journey, Consignment, Halt

# A train counts as late only after this many minutes. Change the limit here:
# the train list, map, stops and reports all follow it.
LATE_AFTER_MINUTES = 15
CRITICAL_DELAY_MINUTES = 120


def _with_windows(db: Session, journeys: list) -> list:
    from app.services.arrival_service import add_windows  # imported here: that module uses the limits above
    return add_windows(db, journeys)


def get_journeys_for_customer(db: Session, customer_id: int):
    return _with_windows(db, 
        db.query(Journey)
        .join(Consignment, Journey.consignment_id == Consignment.id)
        .filter(Consignment.customer_id == customer_id)
        .filter(Journey.status != "completed")
        .options(
            joinedload(Journey.consignment).joinedload(Consignment.train),
            joinedload(Journey.route),
            joinedload(Journey.current_station),
            joinedload(Journey.halts).joinedload(Halt.reason),
        )
        .all()
    )


def get_all_active_journeys(db: Session):
    return _with_windows(db, 
        db.query(Journey)
        .filter(Journey.status != "completed")
        .options(
            joinedload(Journey.consignment).joinedload(Consignment.train),
            joinedload(Journey.route),
            joinedload(Journey.current_station),
            joinedload(Journey.halts).joinedload(Halt.reason),
        )
        .order_by(Journey.predicted_eta.asc())
        .all()
    )


def compute_delay_minutes(journey: Journey) -> int:
    if not journey.consignment or not journey.consignment.scheduled_arrival:
        return 0
    delta = journey.predicted_eta - journey.consignment.scheduled_arrival
    return max(0, int(delta.total_seconds() // 60))


def compute_status(journey: Journey) -> str:
    # If journey is halted, status reflects halted state
    if journey.status.value == "halted":
        return "halted"
    delay = compute_delay_minutes(journey)
    if delay >= CRITICAL_DELAY_MINUTES:
        return "Critical"
    return "Delayed" if delay > LATE_AFTER_MINUTES else "On Time"


def build_card(journey: Journey) -> dict:
    from app.services.arrival_service import window_fields
    halt_reason = None
    active = journey.active_halt
    status_val = journey.status.value if hasattr(journey.status, "value") else str(journey.status)
    if status_val == "halted" and active and active.reason:
        halt_reason = active.reason.label

    train = journey.train
    consignment = journey.consignment

    return {
        "journey_id": journey.id,
        "rake_number": train.rake_number if train else "N/A",
        "loco_type": getattr(train, "loco_type", "WAG-9"),
        "wagon_type": getattr(train, "wagon_type", "BOXNHL"),
        "commodity": train.commodity if train else "N/A",
        "shipper_name": getattr(consignment, "shipper_name", "Indian Railways Shipper"),
        "origin_yard": getattr(train, "origin_yard", "Origin Yard"),
        "destination_yard": getattr(train, "destination_yard", "Destination Yard"),
        "route_name": journey.route.corridor_name if journey.route else "N/A",
        "current_station": journey.current_station.name if journey.current_station else "N/A",
        "status": compute_status(journey),
        "halt_reason": halt_reason,
        "progress_pct": journey.progress_pct,
        "scheduled_arrival": consignment.scheduled_arrival if consignment else journey.predicted_eta,
        "predicted_eta": journey.predicted_eta,
        "delay_minutes": compute_delay_minutes(journey),
        **window_fields(journey),
    }
