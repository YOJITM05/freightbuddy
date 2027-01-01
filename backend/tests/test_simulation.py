import pytest
from fastapi.testclient import TestClient
from main import app
from app.database import SessionLocal
from app.models import User
from app.auth import create_access_token

client = TestClient(app)


def get_token_for_user(email: str = "control@freightbuddy.com") -> str:
    db = SessionLocal()
    user = db.query(User).filter(User.email == email).first()
    db.close()
    if not user:
        pytest.fail(f"User with email {email} not found in seeded database")
    role_str = user.role.value if hasattr(user.role, "value") else str(user.role)
    return create_access_token(user.id, role_str)


def test_advance_simulation_tick():
    response = client.post("/simulation/tick", headers={"Authorization": f"Bearer {get_token_for_user()}"})
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "success"
    assert "updated_journeys" in data
    assert len(data["updated_journeys"]) >= 1
    
    # Verify ML output fields present
    first = data["updated_journeys"][0]
    assert "progress_pct" in first
    assert "ml_predicted_eta" in first
    assert "ml_predicted_delay_min" in first


def test_ml_metrics_transparency():
    token = get_token_for_user()
    response = client.get("/simulation/ml-metrics", headers={"Authorization": f"Bearer {token}"})
    assert response.status_code == 200
    data = response.json()
    assert "model_type" in data or "algorithm" in data
    assert "metrics" in data
    assert "r2_score" in data["metrics"]


def test_live_tracking_map_7_trains():
    token = get_token_for_user()
    response = client.get("/tracking/map", headers={"Authorization": f"Bearer {token}"})
    assert response.status_code == 200
    data = response.json()
    assert "markers" in data
    assert "routes" in data
    assert len(data["markers"]) == 7, "Should return all 7 active seeded trains on the map"
    
    # Check continuous coordinates interpolation
    for m in data["markers"]:
        assert 18.0 <= m["latitude"] <= 30.0, "Latitude should be within Indian GIS bounds"
        assert 70.0 <= m["longitude"] <= 85.0, "Longitude should be within Indian GIS bounds"
