import pytest
from fastapi.testclient import TestClient
from main import app
from app.database import SessionLocal
from app.models import User, Alert, Journey, Consignment, RoleType
from app.auth import create_access_token

client = TestClient(app)


def get_token_for_user(email: str) -> str:
    db = SessionLocal()
    user = db.query(User).filter(User.email == email).first()
    db.close()
    if not user:
        pytest.fail(f"User with email {email} not found in seeded database")
    role_str = user.role.value if hasattr(user.role, "value") else str(user.role)
    return create_access_token(user.id, role_str)


def test_get_notifications_for_control_room():
    token = get_token_for_user("control@freightbuddy.com")
    response = client.get("/notifications", headers={"Authorization": f"Bearer {token}"})
    assert response.status_code == 200
    data = response.json()
    assert "total_count" in data
    assert "unread_count" in data
    assert "critical_count" in data
    assert "alerts" in data
    assert isinstance(data["alerts"], list)
    assert data["total_count"] >= 1
    
    # Check that at least one alert contains CONTROL ROOM
    control_alert_found = any("CONTROL ROOM" in a["message"] for a in data["alerts"])
    assert control_alert_found, "Control Room user should receive operational Control Room alerts"


def test_get_notifications_for_customer():
    token = get_token_for_user("customer@freightbuddy.com")
    response = client.get("/notifications", headers={"Authorization": f"Bearer {token}"})
    assert response.status_code == 200
    data = response.json()
    assert data["total_count"] >= 1
    
    # Check that at least one alert contains CUSTOMER
    customer_alert_found = any("CUSTOMER" in a["message"] for a in data["alerts"])
    assert customer_alert_found, "Customer user should receive customer-specific consignment alerts"


def test_inject_halt_creates_dual_role_notifications():
    db = SessionLocal()
    j = db.query(Journey).first()
    journey_id = j.id if j else 1
    db.close()

    token = get_token_for_user("control@freightbuddy.com")
    res = client.post(f"/simulation/inject-halt?journey_id={journey_id}&halt_minutes=35&reason=OHE+Power+Tripping", headers={"Authorization": f"Bearer {token}"})
    assert res.status_code == 200
    res_data = res.json()
    assert res_data["new_status"] == "halted"

    # Verify Control Room received the alert
    ctrl_res = client.get("/notifications", headers={"Authorization": f"Bearer {token}"})
    assert ctrl_res.status_code == 200
    ctrl_alerts = ctrl_res.json()["alerts"]
    assert any("OHE Power Tripping" in a["message"] and "CONTROL ROOM" in a["message"] for a in ctrl_alerts)

    # Verify Customer received the alert
    cust_token = get_token_for_user("customer@freightbuddy.com")
    cust_res = client.get("/notifications", headers={"Authorization": f"Bearer {cust_token}"})
    assert cust_res.status_code == 200
    cust_alerts = cust_res.json()["alerts"]
    assert any("CUSTOMER UPDATE" in a["message"] for a in cust_alerts)


def test_acknowledge_notification():
    token = get_token_for_user("control@freightbuddy.com")
    get_res = client.get("/notifications", headers={"Authorization": f"Bearer {token}"})
    alerts = get_res.json()["alerts"]
    if alerts:
        target_id = alerts[0]["id"]
        ack_res = client.post(f"/notifications/{target_id}/acknowledge", headers={"Authorization": f"Bearer {token}"})
        assert ack_res.status_code == 200
        assert ack_res.json()["status"] == "success"


def test_clear_all_notifications():
    token = get_token_for_user("customer@freightbuddy.com")
    clear_res = client.post("/notifications/clear", headers={"Authorization": f"Bearer {token}"})
    assert clear_res.status_code == 200
    assert clear_res.json()["status"] == "success"

    # Check unread count is 0
    get_res = client.get("/notifications", headers={"Authorization": f"Bearer {token}"})
    assert get_res.json()["unread_count"] == 0
