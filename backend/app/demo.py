"""Where each sample train starts, so that seeding and "Restart demo" agree."""
from datetime import datetime

from sqlalchemy.orm import Session

from app.models import Halt, Journey, JourneyStatus
from app.services.arrival_service import WEATHER, add_windows, km_now, planned_arrival

# rake number -> (percent of the corridor already covered, speed in km/h)
START = {
    "BLCA/60012": (68.0, 64.0),
    "BCNA/28109": (27.0, 55.0),
    "BTPN/32104": (31.0, 52.0),
    "BCNHL/29014": (49.0, 58.0),
    "RORO/70018": (12.5, 66.0),
    "BOXNHL/31405": (50.0, 50.0),
    "BOBYN/44102": (15.0, 56.0),
}


def place_at_station(journey: Journey) -> None:
    """The last station the train has passed."""
    stations = sorted(journey.route.stations, key=lambda s: s.sequence_no) if journey.route else []
    here = km_now(journey)
    passed = [s for s in stations if (s.cumulative_km or 0) <= here + 0.5]
    if passed:
        journey.current_station_code = passed[-1].station_code


def put_at_start(journey: Journey) -> None:
    progress, speed = START.get(journey.train.rake_number if journey.train else "", (20.0, 56.0))
    journey.status = JourneyStatus.in_transit
    journey.progress_pct = progress
    journey.speed_kmph = speed
    journey.consignment.booking_date = datetime.utcnow()  # stops before this no longer count
    journey.consignment.scheduled_arrival = planned_arrival(journey)
    place_at_station(journey)


def restart(db: Session) -> int:
    """Puts every sample train back in motion at its start, on time and in clear weather."""
    WEATHER.clear()
    for h in db.query(Halt).filter(Halt.end_time.is_(None)).all():
        h.end_time = datetime.utcnow()
    db.flush()
    journeys = db.query(Journey).all()
    for j in journeys:
        put_at_start(j)
    db.flush()
    add_windows(db, journeys)
    db.commit()
    return len(journeys)
