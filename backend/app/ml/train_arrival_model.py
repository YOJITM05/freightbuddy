"""
Trains and checks the arrival model:  python -m app.ml.train_arrival_model

It predicts how many more minutes a train will lose (or make up) before it
arrives, as five points of a range. Trips are split by date: the model learns
from the oldest, its range is set on the next ones, and it is scored on the
newest, which it has never seen. Use --trips file.csv to train on recorded trips.
"""
import argparse
import csv
import json
import os
from datetime import datetime

import joblib
import numpy as np
from sklearn.ensemble import HistGradientBoostingRegressor
from sklearn.linear_model import LinearRegression

from app.ml.trips import FEATURES, FIRST_DAY, HARDER, make_trips

ML_DIR = os.path.dirname(os.path.abspath(__file__))
MODEL_PATH = os.path.join(ML_DIR, "arrival_model.joblib")
CARD_PATH = os.path.join(ML_DIR, "model_card.json")

POINTS = [0.10, 0.25, 0.50, 0.75, 0.90]
TARGET_COVERAGE = 0.80
LATE_MINUTES = 15  # only for the check of the chance of being late
N_TRIPS = 12000
SEED = 2027


def predict_points(models, widen, X):
    """Five points per row, in order, with the outer ones moved by what the calibration trips showed."""
    p = np.sort(np.column_stack([m.predict(X) for m in models]), axis=1)
    p[:, 0] -= widen
    p[:, 4] += widen
    return np.sort(p, axis=1)


def chance_above(points, limit: float) -> float:
    """Chance that the value is above `limit`, read off the five points in straight lines."""
    p = np.asarray(points, dtype=float)
    low = p[0] - max(1.0, p[1] - p[0])
    high = p[4] + max(1.0, p[4] - p[3])
    xs = np.maximum.accumulate(np.concatenate([[low], p, [high]]) + np.arange(7) * 1e-6)
    return float(1 - np.interp(limit, xs, [0.0, *POINTS, 1.0]))


def scores(y, p):
    miss = np.abs(y - p[:, 2])
    return {
        "typical_miss_min": round(float(np.median(miss)), 1),
        "average_miss_min": round(float(miss.mean()), 1),
        "inside_window_pct": round(float(np.mean((y >= p[:, 0]) & (y <= p[:, 4])) * 100), 1),
        "average_window_min": round(float(np.mean(p[:, 4] - p[:, 0]))),
    }


def read_trips(path: str):
    """A CSV with one row per observation: the FEATURES, `extra_delay_min` and `trip_date` (YYYY-MM-DD)."""
    with open(path, newline="", encoding="utf-8-sig") as f:
        rows = list(csv.DictReader(f))
    missing = [c for c in [*FEATURES, "extra_delay_min", "trip_date"] if not rows or c not in rows[0]]
    if missing:
        raise SystemExit(f"{path} is empty or has no column: {', '.join(missing)}")
    X = np.array([[float(r[c]) for c in FEATURES] for r in rows])
    y = np.array([float(r["extra_delay_min"]) for r in rows])
    day = np.array([(datetime.fromisoformat(r["trip_date"]) - FIRST_DAY).days for r in rows])
    return X, y, day


def train(X, y, day, source: str, check_harder: bool):
    first, second = np.quantile(day, [0.70, 0.85])
    learn, adjust, test = day < first, (day >= first) & (day < second), day >= second
    if min(learn.sum(), adjust.sum(), test.sum()) < 30:
        raise SystemExit("Too few trips: each of the three date groups needs at least 30 rows.")

    models = [
        HistGradientBoostingRegressor(
            loss="quantile", quantile=q, max_iter=180, learning_rate=0.06, max_leaf_nodes=15,
            min_samples_leaf=40, l2_regularization=1.0, categorical_features=[FEATURES.index("stop_kind")],
            random_state=SEED,
        ).fit(X[learn], y[learn])
        for q in POINTS
    ]

    # Widen (or narrow) the window until it holds 8 of 10 trips it did not learn from.
    raw = predict_points(models, 0.0, X[adjust])
    outside = np.maximum(raw[:, 0] - y[adjust], y[adjust] - raw[:, 4])
    level = min(1.0, TARGET_COVERAGE * (1 + 1 / adjust.sum()))
    widen = float(np.quantile(outside, level))

    p = predict_points(models, widen, X[test])
    yt = y[test]
    line = LinearRegression().fit(X[learn], y[learn])
    def miss(guess):
        return round(float(np.abs(yt - guess).mean()), 1)
    average = scores(yt, p)["average_miss_min"]
    simple = {
        "No more delay from here": miss(0.0),
        "The usual extra delay": miss(np.median(y[learn])),
        "A straight-line formula": miss(line.predict(X[test])),
    }

    late_now = X[test][:, FEATURES.index("late_now_min")]
    chance = np.array([chance_above(row + late, LATE_MINUTES) for row, late in zip(p, late_now)])
    was_late = (yt + late_now) > LATE_MINUTES
    lateness = []
    for lo in (0.0, 0.2, 0.4, 0.6, 0.8):
        m = (chance >= lo) & (chance < lo + 0.2 if lo < 0.8 else chance <= 1)
        if m.sum() >= 20:
            lateness.append({"said_pct": round(float(chance[m].mean() * 100)), "happened_pct": round(float(was_late[m].mean() * 100))})

    by_distance = []
    left = X[test][:, 0]
    for lo, hi in ((0, 200), (200, 500), (500, 1000), (1000, 5000)):
        m = (left >= lo) & (left < hi)
        if m.sum() >= 20:
            by_distance.append({"from_km": lo, "to_km": hi, **scores(yt[m], p[m])})

    rng = np.random.default_rng(SEED)
    weight = {}
    for i, name in enumerate(FEATURES):
        shuffled = X[test].copy()
        shuffled[:, i] = rng.permutation(shuffled[:, i])
        weight[name] = max(0.0, float(np.abs(yt - predict_points(models, widen, shuffled)[:, 2]).mean()) - np.abs(yt - p[:, 2]).mean())
    total = sum(weight.values()) or 1.0

    card = {
        "model": "Gradient-boosted trees predicting a range (scikit-learn)",
        "data": source,
        "simulated": check_harder,
        "rows": {"learn": int(learn.sum()), "adjust": int(adjust.sum()), "test": int(test.sum())},
        "test": scores(yt, p),
        "simple_guesses": simple,
        "better_than_best_guess_pct": round((1 - average / min(simple.values())) * 100),
        "late_chance_check": lateness,
        "by_distance": by_distance,
        "influence": {k: round(v / total, 3) for k, v in sorted(weight.items(), key=lambda kv: -kv[1])},
    }
    if check_harder:
        Xh, yh, _ = make_trips(1500, SEED + 1, HARDER)
        card["harder_railway"] = scores(yh, predict_points(models, widen, Xh))
    return {"models": models, "widen": widen, "features": FEATURES}, card


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--trips", help="CSV of recorded trips, used instead of computer-made ones")
    args = ap.parse_args()
    if args.trips:
        bundle, card = train(*read_trips(args.trips), f"Recorded trips from {os.path.basename(args.trips)}", False)
    else:
        bundle, card = train(*make_trips(N_TRIPS, SEED), f"{N_TRIPS:,} computer-made trips", True)
    joblib.dump(bundle, MODEL_PATH, compress=3)
    with open(CARD_PATH, "w", encoding="utf-8") as f:
        json.dump(card, f, indent=2)
    print(json.dumps(card, indent=2))
