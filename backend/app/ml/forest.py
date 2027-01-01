"""
A random forest beside the main model:  python -m app.ml.forest

It learns from the same trips and is scored on the same unseen ones, so the two can
be compared fairly. On the site each of its 100 trees gives its own answer for a
train, which shows how a forest works and how far its trees agree.
"""
import argparse
import json
import os
from functools import lru_cache

import joblib
import numpy as np
from sklearn.ensemble import RandomForestRegressor

from app.ml.train_arrival_model import MODEL_PATH, N_TRIPS, SEED, predict_points, read_trips
from app.ml.trips import FEATURES, PLANNED_KMH, make_trips

ML_DIR = os.path.dirname(os.path.abspath(__file__))
FOREST_PATH = os.path.join(ML_DIR, "forest_model.joblib")
CARD_PATH = os.path.join(ML_DIR, "learning_card.json")

TREES = 100
BIN = 15  # minutes in one bar of the charts

NAMES = {
    "distance_left_km": ("Distance left", "km"), "corridor_east": ("Eastern corridor", ""),
    "late_now_min": ("Late so far", "min"), "speed_kmh": ("Speed", "km/h"), "is_stopped": ("Stopped", ""),
    "stopped_for_min": ("Stopped for", "min"), "stop_kind": ("Kind of stop", ""), "load_tonnes": ("Load", "tonnes"),
    "engine_hp": ("Engine power", "hp"), "busy_track": ("Track score, 1 empty to 5 full", ""),
    "bad_weather": ("Weather score, 1 clear to 1.5 worst", ""), "hour": ("Hour of the day", ""), "month": ("Month", ""),
}


def describe(values, low=None, high=None) -> dict:
    """Mean, median, mode, variance and a chart of bars. Values beyond low or high go into the end bars."""
    v = np.asarray(values, dtype=float)
    low = np.floor(v.min() / BIN) * BIN if low is None else low
    high = np.floor(v.max() / BIN) * BIN + BIN if high is None else high
    edges = np.arange(low, high + BIN, BIN)
    counts = np.histogram(np.clip(v, low, high - 1e-9), edges)[0]
    # Minutes hardly ever repeat exactly, so the mode is the fullest bar. End bars that hold everything beyond don't count.
    whole, n = np.unique(np.floor(v / BIN) * BIN, return_counts=True)
    mode = float(whole[np.argmax(n)])
    return {
        "count": len(v), "mean": round(float(v.mean()), 1), "median": round(float(np.median(v)), 1),
        "mode_from": mode, "mode_to": mode + BIN,
        "variance": round(float(v.var())), "std": round(float(v.std()), 1),
        "within_one_std_pct": round(float(np.mean(np.abs(v - v.mean()) <= v.std()) * 100)),
        "bins": [{"from": float(a), "to": float(a + BIN), "count": int(c)} for a, c in zip(edges, counts)],
    }


def train_forest(X, y, day, source: str, simulated: bool):
    first, second = np.quantile(day, [0.70, 0.85])  # the same split as the main model
    learn, test = day < first, day >= second
    forest = RandomForestRegressor(n_estimators=TREES, min_samples_leaf=80, max_features=0.6, random_state=SEED, n_jobs=-1)
    forest.fit(X[learn], y[learn])

    Xt, yt = X[test], y[test]
    votes = np.array([t.predict(Xt) for t in forest.estimators_])

    def score(name, guess):
        miss = yt - guess
        return {"name": name, "average_miss_min": round(float(np.abs(miss).mean()), 1),
                "rmse_min": round(float(np.sqrt((miss ** 2).mean())), 1),
                "variance_explained_pct": round(float(1 - (miss ** 2).mean() / yt.var()) * 100, 1)}

    main = joblib.load(MODEL_PATH)
    compared = [
        score("Gradient boosting", predict_points(main["models"], main["widen"], Xt)[:, 2]),
        score("Random forest", votes.mean(axis=0)),
        score("One tree alone", votes[0]),
        score("Always the median", np.median(y[learn])),
        score("Always the mean", y[learn].mean()),
    ]

    rng = np.random.default_rng(SEED)
    base, weight = np.abs(yt - votes.mean(axis=0)).mean(), {}
    for i, name in enumerate(FEATURES):
        shuffled = Xt.copy()
        shuffled[:, i] = rng.permutation(shuffled[:, i])
        weight[name] = max(0.0, float(np.abs(yt - forest.predict(shuffled)).mean() - base))
    total = sum(weight.values()) or 1.0

    # Every row of one trip has the same final delay, so this keeps one value for each trip.
    final = np.round(X[learn][:, FEATURES.index("late_now_min")] + y[learn], 4)
    trips = np.unique(np.column_stack([day[learn], final]), axis=0)[:, 1]
    card = {
        "data": source, "simulated": simulated, "trees": TREES,
        "planned_kmh": PLANNED_KMH,
        "rows": {"learn": int(learn.sum()), "test": int(test.sum())},
        "delays": describe(trips, -240, 480),
        "compared": compared,
        "by_trees": [{"trees": n, "average_miss_min": round(float(np.abs(yt - votes[:n].mean(axis=0)).mean()), 1)} for n in (1, 2, 5, 10, 25, 50, 100)],
        "influence": [{"label": NAMES[k][0], "pct": round(v / total * 100, 1)} for k, v in sorted(weight.items(), key=lambda kv: -kv[1]) if v / total >= 0.005],
    }
    forest.n_jobs = 1
    return {"forest": forest, "features": FEATURES}, card


@lru_cache(maxsize=1)
def get_forest():
    """The trained forest, or None when it cannot be loaded."""
    try:
        bundle = joblib.load(FOREST_PATH)
        return bundle["forest"] if bundle.get("features") == FEATURES else None
    except Exception as e:
        print(f"[FOREST] Could not be loaded, so the vote of the trees is not shown: {e}")
        return None


@lru_cache(maxsize=1)
def get_learning_card() -> dict:
    with open(CARD_PATH, encoding="utf-8") as f:
        return json.load(f)


def _questions(tree, x) -> list:
    """What the tree asks about this train, from its first question to its answer."""
    t, node, asked = tree.tree_, 0, []
    while t.children_left[node] != -1:
        name, limit = FEATURES[t.feature[node]], float(t.threshold[node])
        yes = bool(np.float32(x[t.feature[node]]) <= limit)
        label, unit = NAMES[name]
        asked.append({"label": label, "unit": unit, "limit": round(limit, 2), "value": round(float(x[t.feature[node]]), 2), "yes": yes})
        node = t.children_left[node] if yes else t.children_right[node]
    return asked


def ask_the_trees(row: dict):
    """Each tree's own answer for one train, as minutes late on arrival, and the path through the first tree."""
    forest = get_forest()
    if forest is None:
        return None
    x = np.array([[row[f] for f in FEATURES]], dtype=float)
    votes = [float(t.predict(x)[0]) + row["late_now_min"] for t in forest.estimators_]
    return {"votes": [round(v, 1) for v in votes], "summary": describe(votes),
            "late_now_min": round(row["late_now_min"], 1), "questions": _questions(forest.estimators_[0], x[0])}


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--trips", help="the same CSV of recorded trips that the main model was trained on")
    args = ap.parse_args()
    if args.trips:
        bundle, card = train_forest(*read_trips(args.trips), f"Recorded trips from {os.path.basename(args.trips)}", False)
    else:
        bundle, card = train_forest(*make_trips(N_TRIPS, SEED), f"{N_TRIPS:,} computer-made trips", True)
    joblib.dump(bundle, FOREST_PATH, compress=3)
    with open(CARD_PATH, "w", encoding="utf-8") as f:
        json.dump(card, f, indent=2)
    print(json.dumps({k: v for k, v in card.items() if k != "delays"}, indent=1), {k: v for k, v in card["delays"].items() if k != "bins"})
