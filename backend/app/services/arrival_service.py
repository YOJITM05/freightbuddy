"""
Arrival windows for the trains on the line.

Works out what the model needs to know about each train, asks it once for all of
them, and keeps the answer on the journey (not in the database) for this request.
"""
from datetime import datetime, timedelta

import numpy as np
from sqlalchemy.orm import Session

from app.crud import dashboard as rules
from app.ml.arrival_model import predict_many
from app.ml.forest import ask_the_trees
from app.ml.train_arrival_model import POINTS, chance_above
from app.ml.trips import PLANNED_KMH, STOP_KINDS
from app.models import Journey

INDIA = timedelta(hours=5, minutes=30)
CLOSE_HOURS = 3       # two trains for one place within this time are "close together"
CLOSE_CHANCE = 0.40   # warn from this chance upwards
NEARBY_KM = 150

# Weather set by the demo buttons. Kept in memory, like the rest of the demo controls.
WEATHER: dict = {}

_PLACES = {"rewari": "RE", "dadri": "DER", "palanpur": "PNU", "ahmedabad": "ADI", "surat": "ST",
           "vadodara": "BRC", "kanpur": "CNB"}


def _stations(journey: Journey) -> list:
    return sorted(journey.route.stations, key=lambda s: s.sequence_no) if journey.route else []


def route_km(journey: Journey) -> float:
    stations = _stations(journey)
    return (stations[-1].cumulative_km if stations else None) or 1000.0


def km_now(journey: Journey) -> float:
    return (journey.progress_pct or 0.0) / 100 * route_km(journey)


def destination(journey: Journey):
    """(station code, name, km along the route). The end of the line when the yard is not on it."""
    stations = _stations(journey)
    yard = (journey.train.destination_yard or "").lower() if journey.train else ""
    code = next((c for word, c in _PLACES.items() if word in yard), None)
    here = km_now(journey)
    # Half a kilometre of room, so that a train standing at its destination still has that destination
    stop = next((s for s in stations if s.station_code == code and (s.cumulative_km or 0) >= here - 0.5), None)
    stop = stop or (stations[-1] if stations else None)
    if stop is None:
        return None, "its destination", route_km(journey)
    return stop.station_code, stop.station.name if stop.station else stop.station_code, stop.cumulative_km or route_km(journey)


def km_left(journey: Journey) -> float:
    return max(0.0, destination(journey)[2] - km_now(journey))


def planned_arrival(journey: Journey, late_now: float = 0.0) -> datetime:
    """A planned time that fits the distance left, for a train that is `late_now` minutes late."""
    return datetime.utcnow() + timedelta(hours=km_left(journey) / PLANNED_KMH, minutes=-late_now)


def minutes_late_now(journey: Journey) -> float:
    """Time spent in recorded stops since this trip was booked."""
    since = journey.consignment.booking_date if journey.consignment else None
    total = 0.0
    for h in journey.halts:
        start = max(h.start_time, since) if since else h.start_time
        total += max(0.0, ((h.end_time or datetime.utcnow()) - start).total_seconds() / 60)
    return total


def _engine_hp(loco: str) -> float:
    for name, hp in (("WAG-12", 12000.0), ("WAG-9", 6000.0), ("WAG-7", 5000.0)):
        if name in loco:
            return hp * 2 if "Twin" in loco and hp < 12000 else hp
    return 6000.0


def _is_halted(journey: Journey) -> bool:
    return getattr(journey.status, "value", journey.status) == "halted"


def describe_train(journey: Journey, others: list) -> dict:
    """The model's view of one train. `others` holds (journey id, route id, km) of every active train."""
    train, halt = journey.train, journey.active_halt
    halted = _is_halted(journey)
    here = km_now(journey)
    near = sum(1 for i, route, km in others if i != journey.id and route == journey.route_id and abs(km - here) <= NEARBY_KM)
    now = datetime.utcnow() + INDIA
    category = halt.reason.category if halt and halt.reason else "Operating"
    return {
        "distance_left_km": km_left(journey),
        "corridor_east": float("eastern" in (journey.route.corridor_name.lower() if journey.route else "")),
        "late_now_min": minutes_late_now(journey),
        "speed_kmh": 0.0 if halted else float(journey.speed_kmph or 58.0),
        "is_stopped": float(halted),
        "stopped_for_min": halt.duration_minutes if halted and halt else 0.0,
        "stop_kind": float(STOP_KINDS.get(category, STOP_KINDS["Operating"])[0]) if halted else 0.0,
        "load_tonnes": float(train.capacity_tonnes or 3400) if train else 3400.0,
        "engine_hp": _engine_hp(train.loco_type or "") if train else 6000.0,
        "busy_track": min(5.0, 1.7 + 0.6 * near),
        "bad_weather": WEATHER.get(journey.id, 1.0),
        "hour": float(now.hour),
        "month": float(now.month),
    }


def _active_positions(db: Session) -> list:
    return [(j.id, j.route_id, km_now(j)) for j in db.query(Journey).filter(Journey.status != "completed").all()]


def window(points: list, reasons: list, planned: datetime) -> dict:
    return {
        "eta_low": planned + timedelta(minutes=points[0]),
        "predicted_eta": planned + timedelta(minutes=points[2]),
        "eta_high": planned + timedelta(minutes=points[4]),
        # Never 0 or 100: the model is not that sure of anything
        "late_chance": min(99, max(1, round(chance_above(points, rules.LATE_AFTER_MINUTES) * 100))),
        "eta_reasons": reasons,
    }


def add_windows(db: Session, journeys: list) -> list:
    """Gives every active journey a fresh expected time and `journey.window`. Saving it is up to the caller."""
    active = [j for j in journeys if getattr(j.status, "value", j.status) != "completed" and j.consignment]
    if active:
        others = _active_positions(db)
        for j, r in zip(active, predict_many([describe_train(j, others) for j in active])):
            planned = j.consignment.scheduled_arrival
            if r is None:  # no model: what is already lost is all we can honestly say
                j.predicted_eta = planned + timedelta(minutes=minutes_late_now(j))
                continue
            j.window = window(r["points"], r["reasons"], planned)
            j.window_points = r["points"]
            j.predicted_eta = j.window["predicted_eta"]
    return journeys


def window_fields(journey: Journey) -> dict:
    """The optional fields that cards and map markers share."""
    w = getattr(journey, "window", None) or {}
    return {k: w.get(k) for k in ("eta_low", "eta_high", "late_chance", "eta_reasons")}


def what_if(db: Session, journey: Journey, stop_minutes: float, speed_kmh: float, bad_weather: float):
    """The same train under other conditions. Nothing is saved."""
    row = describe_train(journey, _active_positions(db))
    row.update(late_now_min=row["late_now_min"] + stop_minutes, speed_kmh=speed_kmh, bad_weather=bad_weather,
               is_stopped=0.0, stopped_for_min=0.0, stop_kind=0.0)
    r = predict_many([row])[0]
    return window(r["points"], r["reasons"], journey.consignment.scheduled_arrival) if r else None


def forest_vote(db: Session, journey: Journey):
    """The random forest's view of a train, next to the main model's most likely delay."""
    row = describe_train(journey, _active_positions(db))
    answer = ask_the_trees(row)
    if answer:
        main = predict_many([row])[0]
        answer["main_model_min"] = round(main["points"][2], 1) if main else None
    return answer


def _spread(journey: Journey) -> np.ndarray:
    """Equally likely arrival times, in minutes from now."""
    base = (journey.consignment.scheduled_arrival - datetime.utcnow()).total_seconds() / 60
    p = journey.window_points
    xs = [0.0, *POINTS, 1.0]
    ys = [p[0] - max(1.0, p[1] - p[0]), *p, p[4] + max(1.0, p[4] - p[3])]
    return base + np.interp(np.linspace(0.0125, 0.9875, 40), xs, ys)


def close_arrivals(journeys: list) -> list:
    """Pairs of trains likely to reach the same place close together, likeliest first."""
    ready = [(j, destination(j), _spread(j)) for j in journeys if getattr(j, "window_points", None)]
    found = []
    for i, (a, place, ta) in enumerate(ready):
        for b, other, tb in ready[i + 1:]:
            if place[0] is None or place[0] != other[0]:
                continue
            chance = float(np.mean(np.abs(ta[:, None] - tb[None, :]) <= CLOSE_HOURS * 60))
            if chance >= CLOSE_CHANCE:
                first, second = sorted((a, b), key=lambda j: j.predicted_eta)
                found.append({
                    "place": place[1],
                    "trains": [first.train.rake_number, second.train.rake_number],
                    "journey_ids": [first.id, second.id],
                    "first_eta": first.predicted_eta,
                    "second_eta": second.predicted_eta,
                    "chance": round(chance * 100),
                    "within_hours": CLOSE_HOURS,
                })
    return sorted(found, key=lambda f: -f["chance"])
