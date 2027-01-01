"""Loads the trained arrival model and turns its output into a range and reasons."""
import json
import os
from functools import lru_cache

import numpy as np

from app.ml.trips import FEATURES

ML_DIR = os.path.dirname(os.path.abspath(__file__))

# What each reason is measured against: an ordinary moving train in clear weather.
ORDINARY = {
    "speed_kmh": 58.0, "is_stopped": 0.0, "stopped_for_min": 0.0, "stop_kind": 0.0,
    "bad_weather": 1.0, "busy_track": 2.0, "load_tonnes": 3400.0, "engine_hp": 9000.0,
}
GROUPS = [
    ("This stop", ["is_stopped", "stopped_for_min", "stop_kind"]),
    ("Speed", ["speed_kmh"]),
    ("Weather", ["bad_weather"]),
    ("Other trains nearby", ["busy_track"]),
    ("Load and engine", ["load_tonnes", "engine_hp"]),
]


@lru_cache(maxsize=1)
def get_model():
    """The trained model, or None when it cannot be loaded. Callers then show no window."""
    try:
        import joblib
        from app.ml.train_arrival_model import MODEL_PATH
        bundle = joblib.load(MODEL_PATH)
        return bundle if bundle.get("features") == FEATURES else None
    except Exception as e:
        print(f"[ARRIVAL MODEL] Could not be loaded, so no arrival windows are shown: {e}")
        return None


@lru_cache(maxsize=1)
def get_card() -> dict:
    from app.ml.train_arrival_model import CARD_PATH
    with open(CARD_PATH, encoding="utf-8") as f:
        return json.load(f)


def _steps(row: dict) -> list:
    """Rows that change an ordinary train into this one, one group at a time, in both orders."""
    moving_only = {"speed_kmh"} if row["is_stopped"] else set()
    out = []
    for order in (GROUPS, GROUPS[::-1]):
        current = {**row, **ORDINARY}
        if moving_only:
            current["speed_kmh"] = ORDINARY["speed_kmh"]
        out.append(dict(current))
        for label, names in order:
            for n in names:
                current[n] = row[n]
            if label == "This stop" and moving_only:
                current["speed_kmh"] = row["speed_kmh"]  # a stopped train has no speed of its own
            out.append(dict(current))
    return out


def predict_many(rows: list) -> list:
    """
    For each train: five points of its final delay, and the minutes behind the middle one.
    Everything goes to the model in one call, so a full list costs little more than one train.
    """
    bundle = get_model()
    if bundle is None or not rows:
        return [None] * len(rows)
    from app.ml.train_arrival_model import predict_points

    size = len(GROUPS) + 1
    everything = [r for row in rows for r in _steps(row)]
    X = np.array([[r[f] for f in FEATURES] for r in everything], dtype=float)
    points = predict_points(bundle["models"], bundle["widen"], X)

    results = []
    for i, row in enumerate(rows):
        block = points[i * 2 * size:(i + 1) * 2 * size]
        middle = block[:, 2]
        reasons = {label: 0.0 for label, _ in GROUPS}
        for start, order in ((0, GROUPS), (size, GROUPS[::-1])):
            for k, (label, _) in enumerate(order):
                reasons[label] += (middle[start + k + 1] - middle[start + k]) / 2
        final = block[size - 1]  # the train as it really is
        parts = [("Late so far", row["late_now_min"]), ("The usual for this distance", float(middle[0]))]
        if row["is_stopped"]:  # two halves of one story: what the stop cost, and what is usually won back after it
            parts[0] = ("Late so far, with this stop", row["late_now_min"] + reasons.pop("This stop"))
        parts += list(reasons.items())
        results.append({"points": (final + row["late_now_min"]).tolist(), "reasons": _whole_minutes(parts, float(final[2] + row["late_now_min"]))})
    return results


def _whole_minutes(parts: list, total: float) -> list:
    """Whole minutes that still add up to the predicted delay. Parts under 2 minutes are put together."""
    shown = [(label, round(m)) for label, m in parts if abs(m) >= 2]
    shown.sort(key=lambda p: -abs(p[1]))
    rest = round(total) - sum(m for _, m in shown)
    if rest:
        shown.append(("Everything else", rest))
    return [{"label": label, "minutes": int(m)} for label, m in shown]
