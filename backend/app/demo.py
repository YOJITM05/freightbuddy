"""The sample trains' timetable: where they start, how fast the demo runs, and when a train sets off again."""
import time
from datetime import datetime, timedelta
from threading import Lock

from sqlalchemy.orm import Session

from app.models import Halt, Journey, JourneyStatus
from app.ml.trips import PLANNED_KMH
from app.services.arrival_service import WEATHER, add_windows, destination, km_now, planned_arrival, route_km

MINUTES_PER_SECOND = 15  # one second of demo is about 15 minutes on the line
LONGEST_STEP = 3.0       # seconds, so nobody sees a jump after the demo has been idle
SHORTEST_STEP = 0.5      # seconds, so more people watching do not make the trains faster
REST_SECONDS = 5.0       # an arrived train waits this long before its next trip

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


_lock = Lock()
_last_step = None
_arrived: dict = {}  # journey id -> when it arrived


def _seconds_since_last_step() -> float:
    """Demo time follows the clock, however many people are watching."""
    global _last_step
    with _lock:
        now = time.monotonic()
        gone = 1.5 if _last_step is None else now - _last_step
        if gone < SHORTEST_STEP:
            return 0.0
        _last_step = now
        return min(gone, LONGEST_STEP)


def _origin_percent(journey: Journey) -> float:
    """Where the line meets the yard the train loads at. The start of the line when the yard is not on it."""
    yard = (journey.train.origin_yard or "").lower() if journey.train else ""
    for s in journey.route.stations if journey.route else []:
        city = (s.station.name if s.station else "").split(" ")[0].lower()
        if city and city in yard and (s.cumulative_km or 0) < destination(journey)[2]:
            return (s.cumulative_km or 0) / route_km(journey) * 100
    return 0.0


def _set_off_again(journey: Journey) -> None:
    put_at_start(journey)
    journey.progress_pct = 0.0  # so that the destination is looked up from the start of the line
    journey.progress_pct = _origin_percent(journey)
    journey.consignment.scheduled_arrival = planned_arrival(journey)
    place_at_station(journey)
    WEATHER.pop(journey.id, None)


def step(db: Session) -> tuple:
    """
    Moves every running train for the time that has passed, at its own speed. The planned time
    moves along with the distance, so a train that loses no time stays on time.
    Returns the trains on the line and those that have just arrived.
    """
    seconds = _seconds_since_last_step()
    hours = seconds * MINUTES_PER_SECOND / 60
    running = db.query(Journey).filter(Journey.status == JourneyStatus.in_transit).all()
    if not seconds:
        return add_windows(db, running), []

    arrived = []
    for j in running:
        end_km, before = destination(j)[2], km_now(j)
        after = min(end_km, before + (j.speed_kmph or PLANNED_KMH) * hours)
        j.progress_pct = after / route_km(j) * 100
        if j.consignment and j.consignment.scheduled_arrival:
            j.consignment.scheduled_arrival -= timedelta(hours=(after - before) / PLANNED_KMH)
        place_at_station(j)
        if end_km - after < 0.5:
            j.status = JourneyStatus.completed
            _arrived[j.id] = time.monotonic()
            arrived.append(j)

    # Without this the map would empty itself after a few minutes.
    for j in db.query(Journey).filter(Journey.status == JourneyStatus.completed).all():
        if not (j.train and j.train.rake_number in START and j.consignment):
            continue
        if time.monotonic() - _arrived.get(j.id, 0.0) >= REST_SECONDS and j not in arrived:
            _arrived.pop(j.id, None)
            _set_off_again(j)
            running.append(j)

    db.flush()
    on_line = add_windows(db, [j for j in running if j not in arrived])
    db.commit()
    return on_line, arrived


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
    global _last_step
    WEATHER.clear()
    _arrived.clear()
    _last_step = None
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
