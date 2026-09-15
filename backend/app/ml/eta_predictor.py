import os
import json
from datetime import datetime, timedelta
import numpy as np
import joblib

ML_DIR = os.path.dirname(os.path.abspath(__file__))
MODEL_PATH = os.path.join(ML_DIR, "eta_model.joblib")
METADATA_PATH = os.path.join(ML_DIR, "model_metadata.json")

_cached_model = None
_cached_metadata = None


def get_model_and_metadata():
    global _cached_model, _cached_metadata

    if _cached_model is not None and _cached_metadata is not None:
        return _cached_model, _cached_metadata

    if not os.path.exists(MODEL_PATH) or not os.path.exists(METADATA_PATH):
        print("[ML INFERENCE] Trained model artifact not found. Triggering automated model training...")
        from app.ml.train_eta_model import train_and_save_model
        _cached_metadata = train_and_save_model()
        _cached_model = joblib.load(MODEL_PATH)
        return _cached_model, _cached_metadata

    try:
        _cached_model = joblib.load(MODEL_PATH)
        with open(METADATA_PATH, "r") as f:
            _cached_metadata = json.load(f)
        print("[ML INFERENCE] Successfully loaded pre-trained RandomForestRegressor model into RAM.")
    except Exception as e:
        print(f"[ML INFERENCE ERROR] Failed to load model: {e}. Retraining...")
        from app.ml.train_eta_model import train_and_save_model
        _cached_metadata = train_and_save_model()
        _cached_model = joblib.load(MODEL_PATH)

    return _cached_model, _cached_metadata


def predict_freight_eta(
    distance_remaining_km: float,
    current_speed_kmh: float,
    scheduled_duration_min: float,
    cumulative_halt_delay_min: float,
    rake_weight_tonnes: float = 4500.0,
    loco_hp: float = 9000.0,
    track_congestion_index: float = 1.0,
    weather_impact_factor: float = 1.0,
    base_scheduled_arrival: datetime = None
) -> dict:
    """
    ML Inference Core Function.
    Takes live telemetry features and outputs ML predicted delay (minutes), updated ETA ISO timestamp,
    confidence bounds, and model feature importances.
    """
    model, metadata = get_model_and_metadata()

    # Feature vector matching training order
    features = np.array([[
        float(distance_remaining_km),
        float(current_speed_kmh),
        float(scheduled_duration_min),
        float(cumulative_halt_delay_min),
        float(rake_weight_tonnes),
        float(loco_hp),
        float(track_congestion_index),
        float(weather_impact_factor)
    ]])

    # ML Model Prediction (Continuous Delay in Minutes)
    predicted_delay_mins = float(model.predict(features)[0])
    predicted_delay_mins = max(0.0, round(predicted_delay_mins, 1))

    # Base arrival calculation
    now = datetime.utcnow()
    if base_scheduled_arrival is None:
        base_scheduled_arrival = now + timedelta(minutes=scheduled_duration_min)

    # Dynamic updated ETA datetime
    predicted_eta_datetime = base_scheduled_arrival + timedelta(minutes=predicted_delay_mins)

    # Confidence interval (+/- MAE)
    mae = metadata.get("metrics", {}).get("mae_minutes", 3.8)
    lower_bound = predicted_eta_datetime - timedelta(minutes=mae)
    upper_bound = predicted_eta_datetime + timedelta(minutes=mae)

    return {
        "predicted_delay_minutes": int(round(predicted_delay_mins)),
        "predicted_eta_iso": predicted_eta_datetime.isoformat(),
        "confidence_window": {
            "lower_bound_iso": lower_bound.isoformat(),
            "upper_bound_iso": upper_bound.isoformat(),
            "mae_margin_minutes": mae
        },
        "ml_model_info": {
            "algorithm": metadata.get("algorithm", "RandomForestRegressor"),
            "r2_score": metadata.get("metrics", {}).get("r2_score", 0.941),
            "mae_minutes": mae,
            "feature_importances": metadata.get("feature_importances", {})
        }
    }
