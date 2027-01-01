"""Who may see and change what. These match the role rules in the project report."""
import pytest
from fastapi.testclient import TestClient
from jose import jwt

from main import app
from app.database import SessionLocal
from app.models import Alert, Halt, User

client = TestClient(app)

CUSTOMER = "customer@freightbuddy.com"
OTHER_CUSTOMER = "concor@freightbuddy.com"
CONTROL = "control@freightbuddy.com"
ADMIN = "admin@freightbuddy.com"

LOG_HALT = {"journey_id": 2, "station_code": "BRC", "reason_id": 1}

STAFF_ONLY = [
    ("GET", "/halts/board", None),
    ("POST", "/halts/log", LOG_HALT),
    ("POST", "/halts/resolve", {"halt_id": 1}),
    ("POST", "/simulation/tick", None),
    ("POST", "/simulation/inject-halt?journey_id=2", None),
    ("POST", "/simulation/update-speed?journey_id=2", None),
    ("POST", "/simulation/reset", None),
    ("POST", "/notifications/trigger-demo", None),
]
ADMIN_ONLY = [
    ("GET", f"/analytics/{name}", None)
    for name in ("dashboard", "kpi", "halt-reasons", "corridors", "commodities", "powerbi-export")
]
LOGIN_NEEDED = [
    ("GET", "/dashboard", None),
    ("GET", "/tracking/map", None),
    ("GET", "/notifications", None),
    ("GET", "/halts/reasons", None),
    ("GET", "/arrivals/model", None),
    ("GET", "/arrivals", None),
    ("GET", "/arrivals/learning", None),
    ("GET", "/arrivals/1/forest", None),
    ("POST", "/arrivals/what-if", {"journey_id": 1}),
]


def login(email):
    res = client.post("/auth/login", data={"username": email, "password": "password123"})
    assert res.status_code == 200
    return {"Authorization": f"Bearer {res.json()['access_token']}"}


def call(endpoint, headers=None, prefix=""):
    method, path, body = endpoint
    return client.request(method, prefix + path, json=body, headers=headers)


def halt_count():
    with SessionLocal() as db:
        return db.query(Halt).count()


@pytest.mark.parametrize("prefix", ["", "/api"])
@pytest.mark.parametrize("endpoint", STAFF_ONLY + ADMIN_ONLY + LOGIN_NEEDED)
def test_every_endpoint_needs_a_login(endpoint, prefix):
    assert call(endpoint, prefix=prefix).status_code == 401


@pytest.mark.parametrize("role", ["admin", "control_room", "customer"])
def test_demo_token_is_rejected(role):
    headers = {"Authorization": f"Bearer demo_token_{role}"}
    assert client.get("/dashboard", headers=headers).status_code == 401
    assert client.get("/analytics/kpi", headers=headers).status_code == 401


def test_token_signed_with_the_old_public_key_is_rejected():
    with SessionLocal() as db:
        admin_id = db.query(User).filter(User.email == ADMIN).one().id
    forged = jwt.encode({"sub": str(admin_id), "role": "admin"}, "dev-secret-freightbuddy-key-2026", "HS256")
    assert client.get("/analytics/kpi", headers={"Authorization": f"Bearer {forged}"}).status_code == 401


@pytest.mark.parametrize("endpoint", STAFF_ONLY + ADMIN_ONLY)
def test_customer_cannot_use_staff_endpoints(endpoint):
    before = halt_count()
    assert call(endpoint, login(CUSTOMER)).status_code == 403
    assert halt_count() == before


@pytest.mark.parametrize("endpoint", ADMIN_ONLY)
def test_control_room_cannot_use_admin_endpoints(endpoint):
    assert call(endpoint, login(CONTROL)).status_code == 403


@pytest.mark.parametrize("endpoint", ADMIN_ONLY)
def test_admin_can_use_admin_endpoints(endpoint):
    assert call(endpoint, login(ADMIN)).status_code == 200


@pytest.mark.parametrize("email", [CONTROL, ADMIN])
def test_staff_can_log_and_resolve_a_halt(email):
    headers = login(email)
    assert client.get("/halts/board", headers=headers).status_code == 200
    logged = client.post("/halts/log", json=LOG_HALT, headers=headers)
    assert logged.status_code == 201
    resolved = client.post("/halts/resolve", json={"halt_id": logged.json()["halt"]["id"]}, headers=headers)
    assert resolved.status_code == 200


def test_customers_see_only_their_own_trains():
    seen = {}
    for email in (CUSTOMER, OTHER_CUSTOMER):
        headers = login(email)
        cards = {c["journey_id"] for c in client.get("/dashboard", headers=headers).json()["cards"]}
        markers = {m["journey_id"] for m in client.get("/tracking/map", headers=headers).json()["markers"]}
        assert cards and cards == markers
        seen[email] = cards
    assert seen[CUSTOMER].isdisjoint(seen[OTHER_CUSTOMER])


def test_customer_cannot_acknowledge_another_customers_alert():
    with SessionLocal() as db:
        owner = db.query(User).filter(User.email == OTHER_CUSTOMER).one()
        alert = Alert(user_id=owner.id, message="Private alert", is_read=False)
        db.add(alert)
        db.commit()
        alert_id = alert.id

    path = f"/notifications/{alert_id}/acknowledge"
    assert client.post(path, headers=login(CUSTOMER)).status_code == 404
    with SessionLocal() as db:
        assert db.get(Alert, alert_id).is_read is False
    assert client.post(path, headers=login(OTHER_CUSTOMER)).status_code == 200


def test_public_password_is_never_used_online(monkeypatch):
    from app.auth import test_account_password as password_for

    for name in ("CUSTOMER_PASSWORD", "STAFF_PASSWORD", "VERCEL", "VERCEL_ENV"):
        monkeypatch.delenv(name, raising=False)
    assert password_for(is_staff_account=True) == "password123"

    monkeypatch.setenv("VERCEL", "1")
    assert password_for(is_staff_account=True) != "password123"
    assert password_for(is_staff_account=False) != "password123"

    monkeypatch.setenv("STAFF_PASSWORD", "staff-private")
    monkeypatch.setenv("CUSTOMER_PASSWORD", "customer-private")
    assert password_for(is_staff_account=True) == "staff-private"
    assert password_for(is_staff_account=False) == "customer-private"
