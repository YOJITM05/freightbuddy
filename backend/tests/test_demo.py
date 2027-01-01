"""The demo keeps itself moving, at the same pace for everyone watching."""
import pytest
from fastapi.testclient import TestClient

from app import demo
from app.database import SessionLocal
from app.models import Journey, JourneyStatus
from app.services.arrival_service import destination, km_left, km_now, route_km
from main import app
from tests.test_arrivals import login

client = TestClient(app)


@pytest.fixture(autouse=True)
def clock(monkeypatch):
    class Clock:
        now = 1000.0
    monkeypatch.setattr(demo.time, "monotonic", lambda: Clock.now)
    with SessionLocal() as db:
        demo.restart(db)
    yield Clock
    with SessionLocal() as db:
        demo.restart(db)


def places():
    with SessionLocal() as db:
        return {j.id: km_now(j) for j in db.query(Journey).all()}


def test_every_train_moves_at_its_own_speed(clock):
    before = places()
    with SessionLocal() as db:
        demo.step(db)
        speeds = {j.id: j.speed_kmph for j in db.query(Journey).all()}
    moved = {i: km - before[i] for i, km in places().items()}
    assert all(km > 0 for km in moved.values())
    slow, fast = min(speeds, key=speeds.get), max(speeds, key=speeds.get)
    assert moved[fast] / moved[slow] == pytest.approx(speeds[fast] / speeds[slow], rel=0.01)


def test_more_people_watching_do_not_make_trains_faster(clock):
    with SessionLocal() as db:
        demo.step(db)
    before = places()
    for who in ("control", "customer", "admin"):
        assert client.post("/simulation/tick", headers=login(who)).status_code == 200
    assert places() == before
    clock.now += 2
    assert client.post("/simulation/tick", headers=login("customer")).status_code == 200
    assert places() != before


def test_customers_hear_about_their_own_trains_only(clock):
    def ids(who):
        clock.now += 2
        return {t["journey_id"] for t in client.post("/simulation/tick", headers=login(who)).json()["updated_journeys"]}
    everyone, own = ids("control"), ids("customer")
    with SessionLocal() as db:
        from app.models import User
        me = db.query(User).filter(User.email == "customer@freightbuddy.com").first().id
        mine = {j.id for j in db.query(Journey).all() if j.consignment.customer_id == me}
    assert own == mine and own < everyone


def test_an_arrived_train_rests_then_sets_off_from_its_own_yard(clock):
    with SessionLocal() as db:
        for j in db.query(Journey).all():
            j.progress_pct = destination(j)[2] / route_km(j) * 100 - 0.05
        db.commit()
        _, arrived = demo.step(db)
        assert len(arrived) == 7
        clock.now += 2
        assert demo.step(db) == ([], [])
        clock.now += 4
        moving, _ = demo.step(db)
        assert len(moving) == 7
        for j in moving:
            assert j.status == JourneyStatus.in_transit and km_left(j) > 100
            late = (j.predicted_eta - j.consignment.scheduled_arrival).total_seconds() / 60
            assert abs(late) < 240, j.train.rake_number
            yard = j.train.origin_yard
            start = {"Vadodara": 300, "Ahmedabad": 400}
            least = next((km for city, km in start.items() if city in yard), 0)
            assert km_now(j) >= least and (least or km_now(j) < 1), yard


def test_the_demo_never_runs_empty(clock):
    with SessionLocal() as db:
        for _ in range(400):
            clock.now += 3
            demo.step(db)
        clock.now += 6
        demo.step(db)
        assert db.query(Journey).filter(Journey.status == JourneyStatus.in_transit).count() >= 5
