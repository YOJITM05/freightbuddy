"""The arrival model and the pages that use it."""
from datetime import datetime

import pytest
from fastapi.testclient import TestClient

from app import demo
from app.crud.dashboard import LATE_AFTER_MINUTES
from app.database import SessionLocal
from app.ml import arrival_model
from app.ml.train_arrival_model import chance_above
from app.models import Halt, Journey
from app.services.arrival_service import add_windows, describe_train, destination, km_left
from main import app

client = TestClient(app)


@pytest.fixture(autouse=True)
def fresh_demo():
    with SessionLocal() as db:
        demo.restart(db)
    yield
    with SessionLocal() as db:
        demo.restart(db)


def login(who="control"):
    res = client.post("/auth/login", data={"username": f"{who}@freightbuddy.com", "password": "password123"})
    return {"Authorization": f"Bearer {res.json()['access_token']}"}


def arrivals(headers):
    res = client.get("/arrivals", headers=headers)
    assert res.status_code == 200
    return res.json()


def when(text):
    return datetime.fromisoformat(text)


def test_every_train_has_an_ordered_window_and_reasons_that_add_up():
    data = arrivals(login())
    assert data["model_ready"] and len(data["trains"]) == 7
    for t in data["trains"]:
        assert when(t["eta_low"]) <= when(t["predicted_eta"]) <= when(t["eta_high"])
        assert 0 <= t["late_chance"] <= 100
        predicted = (when(t["predicted_eta"]) - when(t["scheduled_arrival"])).total_seconds() / 60
        assert sum(r["minutes"] for r in t["eta_reasons"]) == pytest.approx(predicted, abs=1.01)


def test_the_map_the_cards_and_the_arrivals_page_agree():
    headers = login()
    rows = {t["journey_id"]: t for t in arrivals(headers)["trains"]}
    markers = client.get("/tracking/map", headers=headers).json()["markers"]
    cards = client.get("/dashboard", headers=headers).json()
    cards = cards if isinstance(cards, list) else next(v for v in cards.values() if isinstance(v, list))
    assert len(markers) == len(cards) == len(rows)
    for item in markers + cards:
        row = rows[item["journey_id"]]
        assert item["late_chance"] == pytest.approx(row["late_chance"], abs=1)
        assert item["delay_minutes"] == pytest.approx(row["delay_minutes"], abs=1)


def test_customers_see_only_their_own_trains():
    staff, customer = arrivals(login()), arrivals(login("customer"))
    own = {t["journey_id"] for t in customer["trains"]}
    assert own and len(own) < len(staff["trains"])
    assert all(set(c["journey_ids"]) <= own for c in customer["close_arrivals"])
    other = next(t["journey_id"] for t in staff["trains"] if t["journey_id"] not in own)
    assert client.post("/arrivals/what-if", json={"journey_id": other}, headers=login("customer")).status_code == 404


def test_what_if_reacts_to_conditions_and_saves_nothing():
    headers = login()
    before = arrivals(headers)["trains"][-1]
    ask = {"journey_id": before["journey_id"], "stop_minutes": 0, "speed_kmh": 58, "bad_weather": 1.0}
    calm = client.post("/arrivals/what-if", json=ask, headers=headers).json()
    rough = client.post("/arrivals/what-if", json={**ask, "stop_minutes": 180, "bad_weather": 1.4}, headers=headers).json()
    gap = (when(rough["predicted_eta"]) - when(calm["predicted_eta"])).total_seconds() / 60
    assert gap > 120
    assert rough["late_chance"] >= calm["late_chance"]
    after = next(t for t in arrivals(headers)["trains"] if t["journey_id"] == before["journey_id"])
    assert abs(after["delay_minutes"] - before["delay_minutes"]) <= 1


@pytest.mark.parametrize("bad", [{"stop_minutes": -1}, {"speed_kmh": 0}, {"bad_weather": 9}])
def test_what_if_refuses_impossible_conditions(bad):
    assert client.post("/arrivals/what-if", json={"journey_id": 1, **bad}, headers=login()).status_code == 422


def test_a_stop_moves_the_arrival_by_a_believable_amount():
    """The old model answered a stopped train with a delay of many hours."""
    headers = login()
    before = next(t for t in arrivals(headers)["trains"] if t["rake_number"] == "BLCA/60012")
    client.post(f"/simulation/inject-halt?journey_id={before['journey_id']}&halt_minutes=45&reason=Signal Delay", headers=headers)
    after = next(t for t in arrivals(headers)["trains"] if t["journey_id"] == before["journey_id"])
    assert after["status"].lower() == "halted"
    later = (when(after["predicted_eta"]) - when(before["predicted_eta"])).total_seconds() / 60
    assert 25 <= later <= 120
    with SessionLocal() as db:
        halt = db.get(Journey, before["journey_id"]).active_halt
        assert halt.reason.category and halt.duration_minutes == pytest.approx(45, abs=2)


def test_restart_closes_stops_and_plans_possible_times():
    headers = login()
    client.post("/simulation/inject-halt?journey_id=1&halt_minutes=90", headers=headers)
    assert client.post("/simulation/reset", headers=headers).status_code == 200
    with SessionLocal() as db:
        assert db.query(Halt).filter(Halt.end_time.is_(None)).count() == 0
        for j in db.query(Journey).all():
            hours = (j.consignment.scheduled_arrival - datetime.utcnow()).total_seconds() / 3600
            assert 35 <= km_left(j) / hours <= 65, j.train.rake_number


def test_trains_reach_their_destination_and_stop_there():
    headers = login()
    with SessionLocal() as db:
        j = db.query(Journey).first()
        j.progress_pct = destination(j)[2] / j.route.stations[-1].cumulative_km * 100 - 0.1
        db.commit()
        number = j.id
    client.post("/simulation/tick", headers=headers)
    with SessionLocal() as db:
        j = db.get(Journey, number)
        assert j.status.value == "completed" and km_left(j) < 0.5
    assert number not in [t["journey_id"] for t in arrivals(headers)["trains"]]


def test_close_arrivals_are_found_for_trains_running_together():
    headers = login()
    with SessionLocal() as db:
        a, b = [j for j in db.query(Journey).all() if destination(j)[0] == "DER"][:2]
        for j in (a, b):
            j.progress_pct = 100 - 90 / j.route.stations[-1].cumulative_km * 100
            demo.place_at_station(j)
            j.consignment.scheduled_arrival = demo.planned_arrival(j)
        db.commit()
        pair = {a.id, b.id}
    found = [c for c in arrivals(headers)["close_arrivals"] if set(c["journey_ids"]) == pair]
    assert found and found[0]["chance"] >= 40


def test_without_the_model_the_site_still_gives_a_time(monkeypatch):
    monkeypatch.setattr(arrival_model, "get_model", lambda: None)
    data = client.get("/arrivals", headers=login()).json()
    assert len(data["trains"]) == 7
    assert all(t["predicted_eta"] and t["eta_low"] is None and t["late_chance"] is None for t in data["trains"])


def test_model_card_is_open_about_its_data_and_simple_guesses():
    card = client.get("/arrivals/model", headers=login()).json()
    assert card["simulated"] is True
    assert card["test"]["average_miss_min"] < min(card["simple_guesses"].values())
    assert 75 <= card["test"]["inside_window_pct"] <= 85


def test_late_chance_rises_as_the_window_moves_later():
    chances = [chance_above([s - 20, s - 5, s, s + 10, s + 40], LATE_AFTER_MINUTES) for s in (-60, 0, 15, 40, 120)]
    assert chances == sorted(chances) and chances[0] < .05 and chances[-1] > .95


def test_training_features_match_what_the_site_sends():
    from app.ml.trips import FEATURES
    with SessionLocal() as db:
        j = db.query(Journey).first()
        add_windows(db, [j])
        assert list(describe_train(j, [])) == FEATURES
