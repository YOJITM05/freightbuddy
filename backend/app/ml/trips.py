"""
Computer-made goods train trips for training the arrival model.

These are NOT railway records. Each trip is played out kilometre by kilometre:
the train cruises, queues behind other trains, stops for a reason and makes up
time when it is late. The model never sees the rules below, only what a control
room could know at that moment, so part of every delay cannot be predicted.

Every number in World is an assumption. Replace this file's output with recorded
trips (same columns, see docs/arrival-model.md) as soon as there are any.
"""
from dataclasses import dataclass
from datetime import datetime, timedelta

import numpy as np

# What the model is told about a train, in this order.
FEATURES = [
    "distance_left_km",
    "corridor_east",
    "late_now_min",
    "speed_kmh",
    "is_stopped",
    "stopped_for_min",
    "stop_kind",
    "load_tonnes",
    "engine_hp",
    "busy_track",
    "bad_weather",
    "hour",
    "month",
]

# Halt_Reasons.category -> (code for the model, share of stops, typical minutes, spread)
STOP_KINDS = {
    "Operating": (1, 0.30, 32, 0.55),
    "Traffic": (2, 0.34, 18, 0.50),
    "S&T Division": (3, 0.13, 38, 0.70),
    "Electrical Traction": (4, 0.06, 65, 0.75),
    "Mechanical": (5, 0.07, 80, 0.70),
    "Engineering": (6, 0.10, 48, 0.55),
}
PLANNED_KMH = 50.0  # timetable speed, including the slack a planner leaves
CORRIDORS = [1499.0, 720.0]  # west, east: the two sample corridors
FIRST_DAY = datetime(2025, 1, 1)
DAYS = 730
STEP_KM = 10.0


@dataclass(frozen=True)
class World:
    """How the made-up railway behaves. `HARDER` checks the model where its assumptions are wrong."""
    stops_per_100km: float = 0.42
    stop_length: float = 1.0
    cruise_kmh: float = 66.0


NORMAL = World()
HARDER = World(stops_per_100km=0.60, stop_length=1.35, cruise_kmh=62.0)


def _bad_weather(rng, month: int, east: int) -> float:
    """1.0 is clear. Fog in December and January (worse in the east), heavy rain June to September."""
    chance = {12: 0.35 + 0.15 * east, 1: 0.40 + 0.15 * east, 6: 0.25, 7: 0.40, 8: 0.35, 9: 0.20}.get(month, 0.05)
    return float(rng.uniform(1.15, 1.5)) if rng.random() < chance else 1.0


def play_trip(rng, start: datetime, world: World) -> list:
    """Runs one trip and returns (features, extra delay still to come) at a few random moments."""
    east = int(rng.random() < 0.4)
    length = CORRIDORS[east] * rng.uniform(0.35, 1.0)
    load = float(rng.uniform(2200, 4600))
    hp = float(rng.choice([5000, 6000, 9000, 12000]))
    pull = np.clip(0.93 + 0.05 * (hp / load - 1.5), 0.86, 1.05)
    weather = _bad_weather(rng, start.month, east)
    day = rng.normal(0, 0.35)          # a good or bad day on the line: never told to the model
    crew = rng.normal(1.0, 0.04)       # nor how briskly this crew drives
    kinds = list(STOP_KINDS.values())
    share = np.array([k[1] for k in kinds])

    minutes = max(0.0, rng.normal(4, 14))  # left the yard late
    km, moments = 0.0, []

    def note(speed, stopped, stopped_for, kind, busy):
        now = start + timedelta(minutes=minutes)
        late = minutes - km / PLANNED_KMH * 60
        moments.append(([length - km, east, late, speed, stopped, stopped_for, kind, load, hp,
                         busy, weather, now.hour, now.month], late))

    while km < length:
        now = start + timedelta(minutes=minutes)
        rush = 0.9 if 6 <= now.hour < 11 or 17 <= now.hour < 22 else 0.0
        busy = float(np.clip(1.7 + 0.5 * east + rush + day + rng.normal(0, 0.5), 1, 5))
        late = minutes - km / PLANNED_KMH * 60
        hurry = 1.04 if late > 30 else 1.0
        speed = world.cruise_kmh * pull * crew * hurry
        speed *= (1 - 0.055 * (busy - 1)) * (1 - 0.45 * (weather - 1)) * rng.normal(1, 0.06)
        speed = float(np.clip(speed, 12, 90))
        note(speed, 0, 0.0, 0, busy)
        step = min(STEP_KM, length - km)
        km += step
        minutes += step / speed * 60
        if km < length and rng.random() < world.stops_per_100km * step / 100 * (0.55 + 0.3 * busy) * (1 + 0.5 * (weather - 1)):
            code, _, typical, spread = kinds[rng.choice(len(kinds), p=share / share.sum())]
            wait = float(np.clip(rng.lognormal(np.log(typical), spread) * world.stop_length, 4, 600))
            seen = float(rng.uniform(0, wait))
            minutes += seen
            note(0.0, 1, seen, code, busy)
            minutes += wait - seen

    final = minutes - length / PLANNED_KMH * 60
    stopped = [m for m in moments if m[0][4]]
    moving = [m for m in moments if not m[0][4]]
    picked = [moving[i] for i in rng.choice(len(moving), min(5, len(moving)), replace=False)]
    picked += [stopped[i] for i in rng.choice(len(stopped), min(2, len(stopped)), replace=False)] if stopped else []
    return [(x, final - late) for x, late in picked]


def make_trips(n_trips: int, seed: int, world: World = NORMAL):
    """Returns X, y (extra delay in minutes) and the day each row's trip started."""
    rng = np.random.default_rng(seed)
    X, y, day = [], [], []
    for _ in range(n_trips):
        d = int(rng.integers(DAYS))
        start = FIRST_DAY + timedelta(days=d, minutes=int(rng.integers(1440)))
        for features, extra in play_trip(rng, start, world):
            X.append(features); y.append(extra); day.append(d)
    return np.array(X, dtype=float), np.array(y), np.array(day)
