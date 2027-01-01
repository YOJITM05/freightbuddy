from fastapi.testclient import TestClient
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
