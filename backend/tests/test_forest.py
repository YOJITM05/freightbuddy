"""The random forest and the statistics shown on "How it learns"."""
import statistics

import pytest
from fastapi.testclient import TestClient

from app.ml import forest
from main import app

client = TestClient(app)


def login(who="control"):
    res = client.post("/auth/login", data={"username": f"{who}@freightbuddy.com", "password": "password123"})
    return {"Authorization": f"Bearer {res.json()['access_token']}"}


def test_mean_median_mode_and_variance_match_the_standard_library():
    values = [-40, 2, 4, 9, 14, 16, 20, 31, 44, 200]
    d = forest.describe(values)
    assert d["mean"] == pytest.approx(statistics.mean(values), abs=.05)
    assert d["median"] == statistics.median(values)
    assert (d["mode_from"], d["mode_to"]) == (0, 15)  # 2, 4, 9 and 14: the fullest quarter of an hour
    assert d["variance"] == pytest.approx(statistics.pvariance(values), abs=.5)
    assert d["std"] == pytest.approx(statistics.pstdev(values), abs=.05)


def test_values_beyond_the_chart_go_into_its_end_bars():
    bins = forest.describe([-500, 0, 0, 0, 900], -30, 30)["bins"]
    assert [b["count"] for b in bins] == [1, 0, 3, 1]


def test_the_trees_answers_average_to_the_forests_own_prediction():
    train = client.get("/arrivals", headers=login()).json()["trains"][0]
    d = client.get(f"/arrivals/{train['journey_id']}/forest", headers=login()).json()
    assert len(d["votes"]) == forest.TREES
    assert d["summary"]["mean"] == pytest.approx(statistics.mean(d["votes"]), abs=.1)
    assert sum(b["count"] for b in d["summary"]["bins"]) == forest.TREES
    assert d["questions"] and all((q["value"] <= q["limit"]) == q["yes"] or abs(q["value"] - q["limit"]) < .02 for q in d["questions"])


def test_customers_cannot_ask_about_other_companies_trains():
    own = {t["journey_id"] for t in client.get("/arrivals", headers=login("customer")).json()["trains"]}
    other = next(t["journey_id"] for t in client.get("/arrivals", headers=login()).json()["trains"] if t["journey_id"] not in own)
    assert client.get(f"/arrivals/{other}/forest", headers=login("customer")).status_code == 404


def test_the_learning_card_compares_models_on_the_same_trips():
    card = client.get("/arrivals/learning", headers=login()).json()
    by = {c["name"]: c for c in card["compared"]}
    assert card["simulated"] is True
    assert by["Random forest"]["average_miss_min"] < by["One tree alone"]["average_miss_min"]
    assert by["Always the mean"]["variance_explained_pct"] <= 1
    main = client.get("/arrivals/model", headers=login()).json()
    assert by["Gradient boosting"]["average_miss_min"] == main["test"]["average_miss_min"]
    assert card["rows"]["test"] == main["rows"]["test"]


def test_without_the_forest_the_page_gets_a_clear_answer(monkeypatch):
    monkeypatch.setattr(forest, "get_forest", lambda: None)
    train = client.get("/arrivals", headers=login()).json()["trains"][0]
    assert client.get(f"/arrivals/{train['journey_id']}/forest", headers=login()).status_code == 503
