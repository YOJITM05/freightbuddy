from sqlalchemy.orm import Session, joinedload
from typing import List
from app.models import Journey, Consignment, User, Halt
from app.crud.dashboard import compute_delay_minutes, compute_status, get_journeys_for_customer, get_all_active_journeys
from app.services.arrival_service import window_fields
from app.schemas.tracking import LiveMapMarker, StationPoint, RoutePath

COLOR_MAP = {
    "On Time": "#10B981",   # Green
    "Delayed": "#F59E0B",   # Orange
    "Critical": "#EF4444"    # Red
}


def get_active_journeys_for_user(db: Session, user: User) -> List[Journey]:
    role_val = user.role.value if hasattr(user.role, "value") else str(user.role)
    if role_str := role_val if role_val == "customer" else None:
        return get_journeys_for_customer(db, user.id)
    return get_all_active_journeys(db)


def calculate_interpolated_coords(journey: Journey) -> (float, float):
    if not journey.route or not journey.route.stations:
        lat = journey.current_station.latitude if journey.current_station and journey.current_station.latitude else 20.5937
        lng = journey.current_station.longitude if journey.current_station and journey.current_station.longitude else 78.9629
        return lat, lng

    stations = sorted(journey.route.stations, key=lambda s: s.sequence_no)
    if not stations:
        return 20.5937, 78.9629

    total_km = stations[-1].cumulative_km if stations[-1].cumulative_km and stations[-1].cumulative_km > 0 else 1000.0
    curr_km = ((journey.progress_pct or 0.0) / 100.0) * total_km

    for i in range(len(stations) - 1):
        st_a = stations[i]
        st_b = stations[i + 1]
        km_a = st_a.cumulative_km or 0.0
        km_b = st_b.cumulative_km or 0.0

        if km_a <= curr_km <= km_b or i == len(stations) - 2:
            seg_len = max(0.1, km_b - km_a)
            ratio = min(1.0, max(0.0, (curr_km - km_a) / seg_len))
            lat_a = st_a.station.latitude if st_a.station and st_a.station.latitude else 20.5937
            lng_a = st_a.station.longitude if st_a.station and st_a.station.longitude else 78.9629
            lat_b = st_b.station.latitude if st_b.station and st_b.station.latitude else 20.5937
            lng_b = st_b.station.longitude if st_b.station and st_b.station.longitude else 78.9629

            interp_lat = lat_a + ratio * (lat_b - lat_a)
            interp_lng = lng_a + ratio * (lng_b - lng_a)
            return round(interp_lat, 5), round(interp_lng, 5)

    last_st = stations[-1].station
    return (last_st.latitude, last_st.longitude) if last_st and last_st.latitude else (20.5937, 78.9629)


def build_map_marker(journey: Journey) -> LiveMapMarker:
    status_str = compute_status(journey)
    delay_mins = compute_delay_minutes(journey)
    color = COLOR_MAP.get(status_str, "#10B981")

    # Continuous spatial coordinate interpolation along route polylines
    lat, lng = calculate_interpolated_coords(journey)

    halt_reason = None
    active = journey.active_halt
    status_val = journey.status.value if hasattr(journey.status, "value") else str(journey.status)
    if status_val == "halted" and active and active.reason:
        halt_reason = active.reason.label

    return LiveMapMarker(
        journey_id=journey.id,
        rake_number=journey.train.rake_number if journey.train else "N/A",
        commodity=journey.train.commodity if journey.train else "N/A",
        latitude=lat,
        longitude=lng,
        status=status_str,
        color_code=color,
        current_station_name=journey.current_station.name if journey.current_station else "En Route",
        route_name=journey.route.corridor_name if journey.route else "Corridor",
        progress_pct=journey.progress_pct,
        predicted_eta=journey.predicted_eta,
        delay_minutes=delay_mins,
        speed_kmh=journey.speed_kmph,
        active_halt_reason=halt_reason,
        **window_fields(journey)
    )

