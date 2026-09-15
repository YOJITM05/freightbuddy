import os
import json
import numpy as np
from sklearn.ensemble import RandomForestRegressor
from sklearn.model_selection import train_test_split
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
import joblib

ML_DIR = os.path.dirname(os.path.abspath(__file__))
MODEL_PATH = os.path.join(ML_DIR, "eta_model.joblib")
METADATA_PATH = os.path.join(ML_DIR, "model_metadata.json")

FEATURE_NAMES = [
    "distance_remaining_km",
    "current_speed_kmh",
    "scheduled_duration_min",
    "cumulative_halt_delay_min",
    "rake_weight_tonnes",
    "loco_hp",
    "track_congestion_index",
    "weather_impact_factor"
]


def generate_synthetic_freight_telemetry(n_samples=10000, random_seed=42):
    """
    Generates synthetic Indian Railways freight telemetry operational data based on
    WDFC & EDFC heavy-haul performance characteristics.
    """
    np.random.seed(random_seed)

    # 1. Distance remaining (km): 10 to 1200 km
    distance_remaining_km = np.random.uniform(10.0, 1200.0, n_samples)

    # 2. Current speed (km/h): 0 to 100 km/h
    current_speed_kmh = np.random.uniform(0.0, 100.0, n_samples)

    # 3. Scheduled duration (minutes): ~ distance / 60km/h average speed * 60
    scheduled_duration_min = (distance_remaining_km / np.random.uniform(45.0, 75.0, n_samples)) * 60.0

    # 4. Cumulative halt delay logged at previous stations (minutes): 0 to 240 mins
    cumulative_halt_delay_min = np.random.exponential(scale=25.0, size=n_samples)
    cumulative_halt_delay_min = np.clip(cumulative_halt_delay_min, 0.0, 240.0)

    # 5. Rake weight (gross tonnes): 1800 to 5800 tonnes (BOXNHL / BTPN / BCNA)
    rake_weight_tonnes = np.random.choice([2200, 3400, 4500, 5400], size=n_samples) + np.random.uniform(-200, 200, n_samples)

    # 6. Loco Horsepower (HP): WAG-7 (5000), WAG-9 (6000), WAG-9H (9000), WAG-12B (12000)
    loco_hp = np.random.choice([5000, 6000, 9000, 12000], size=n_samples)

    # 7. Track Congestion Index (1.0 = clear WDFC track, 5.0 = heavily bottlenecked feeder junction)
    track_congestion_index = np.random.uniform(1.0, 5.0, n_samples)

    # 8. Weather impact factor (1.0 = clear, 1.3 = fog/heavy monsoon)
    weather_impact_factor = np.random.choice([1.0, 1.0, 1.0, 1.25, 1.5], size=n_samples)

    # Target variable generation (physics + operational delay propagation logic):
    # Base delay accumulates from previous halts
    base_delay = cumulative_halt_delay_min * 0.85

    # Speed discrepancy delay: If speed < 40 km/h, distance remaining takes longer
    speed_factor = np.maximum(0.1, current_speed_kmh / 65.0)
    expected_travel_min = (distance_remaining_km / np.maximum(10.0, current_speed_kmh)) * 60.0
    timetable_travel_min = (distance_remaining_km / 60.0) * 60.0
    speed_delay = np.maximum(0.0, expected_travel_min - timetable_travel_min) * 0.35

    # Loco power to weight ratio handicap penalty
    hp_ton_ratio = loco_hp / rake_weight_tonnes
    power_penalty = np.where(hp_ton_ratio < 1.8, (1.8 - hp_ton_ratio) * 45.0, 0.0)

    # Congestion and weather multipliers
    environmental_delay = (track_congestion_index - 1.0) * 8.0 + (weather_impact_factor - 1.0) * 25.0

    # Total simulated delay in minutes (+ Gaussian noise)
    noise = np.random.normal(0, 3.5, n_samples)
    actual_delay_minutes = base_delay + speed_delay + power_penalty + environmental_delay + noise
    actual_delay_minutes = np.maximum(0.0, actual_delay_minutes)

    X = np.column_stack([
        distance_remaining_km,
        current_speed_kmh,
        scheduled_duration_min,
        cumulative_halt_delay_min,
        rake_weight_tonnes,
        loco_hp,
        track_congestion_index,
        weather_impact_factor
    ])

    y = actual_delay_minutes
    return X, y


def train_and_save_model():
    print("[ML TRAINER] Generating synthetic Indian Railways freight telemetry dataset...")
    X, y = generate_synthetic_freight_telemetry(n_samples=12000, random_seed=42)

    X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, random_state=42)

    print("[ML TRAINER] Fitting RandomForestRegressor (n_estimators=100)...")
    model = RandomForestRegressor(
        n_estimators=100,
        max_depth=14,
        min_samples_split=4,
        random_state=42,
        n_jobs=-1
    )
    model.fit(X_train, y_train)

    # Evaluation
    y_pred = model.predict(X_test)
    mae = mean_absolute_error(y_test, y_pred)
    rmse = np.sqrt(mean_squared_error(y_test, y_pred))
    r2 = r2_score(y_test, y_pred)

    print(f"[ML TRAINER] Model Evaluation Results:")
    print(f"  - R² Score: {r2:.4f}")
    print(f"  - Mean Absolute Error (MAE): {mae:.2f} minutes")
    print(f"  - Root Mean Squared Error (RMSE): {rmse:.2f} minutes")

    # Feature Importance Breakdown
    importances = model.feature_importances_
    feature_importance_dict = {
        name: float(round(imp, 4))
        for name, imp in zip(FEATURE_NAMES, importances)
    }

    # Save model binary
    joblib.dump(model, MODEL_PATH)
    print(f"[ML TRAINER] Model artifact saved to: {MODEL_PATH}")

    # Save metadata JSON
    metadata = {
        "model_type": "RandomForestRegressor (scikit-learn)",
        "algorithm": "Ensemble Decision Trees",
        "n_estimators": 100,
        "n_training_samples": len(X_train),
        "metrics": {
            "r2_score": round(float(r2), 4),
            "mae_minutes": round(float(mae), 2),
            "rmse_minutes": round(float(rmse), 2)
        },
        "feature_names": FEATURE_NAMES,
        "feature_importances": feature_importance_dict,
        "domain": "Indian Railways Freight Operations Information System (FOIS)",
        "corridors": ["WDFC (JNPT-Dadri)", "EDFC (Ludhiana-Dankuni)"]
    }

    with open(METADATA_PATH, "w") as f:
        json.dump(metadata, f, indent=2)
    print(f"[ML TRAINER] Model metadata saved to: {METADATA_PATH}")

    return metadata


if __name__ == "__main__":
    train_and_save_model()
