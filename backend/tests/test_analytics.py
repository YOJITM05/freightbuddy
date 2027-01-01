from datetime import datetime, timedelta
from types import SimpleNamespace

import pytest
from fastapi.testclient import TestClient
from app.crud.dashboard import compute_status
from main import app
from tests.test_simulation import get_token_for_user

client = TestClient(app)


def test_report_counts_match_the_train_list():
    """The report once compared an enum with text and always showed 100% on time."""
    headers = {"Authorization": f"Bearer {get_token_for_user('admin@freightbuddy.com')}"}
    journey = client.get("/dashboard", headers=headers).json()["cards"][0]["journey_id"]
    client.post(f"/simulation/inject-halt?journey_id={journey}", headers=headers)
    kpi = client.get("/analytics/dashboard", headers=headers).json()["kpi"]
    cards = client.get("/dashboard", headers=headers).json()["cards"]
    status = [c["status"] for c in cards]
    assert kpi["delayed_count"] == status.count("Delayed")
    assert kpi["critical_count"] == status.count("Critical") + status.count("halted")
    assert kpi["critical_count"] >= 1, "one train was just stopped"
    assert kpi["on_time_performance_pct"] < 100


@pytest.mark.parametrize("minutes, status", [(0, "On Time"), (15, "On Time"), (16, "Delayed"), (119, "Delayed"), (120, "Critical")])
def test_late_only_after_the_allowance(minutes, status):
    planned = datetime(2027, 1, 1, 12)
    journey = SimpleNamespace(
        status=SimpleNamespace(value="in_transit"),
        consignment=SimpleNamespace(scheduled_arrival=planned),
        predicted_eta=planned + timedelta(minutes=minutes),
    )
    assert compute_status(journey) == status


def test_corridor_and_overall_on_time_agree():
    headers = {"Authorization": f"Bearer {get_token_for_user('admin@freightbuddy.com')}"}
    report = client.get("/analytics/dashboard", headers=headers).json()
    on_time = sum(c["on_time_performance_pct"] * c["journey_count"] / 100 for c in report["corridor_performance"])
    assert round(on_time) == report["kpi"]["on_time_count"]
