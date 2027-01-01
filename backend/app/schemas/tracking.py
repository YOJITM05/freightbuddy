from datetime import datetime
from typing import Optional, List
from pydantic import BaseModel

from app.schemas.arrival import ArrivalWindow


class StationPoint(BaseModel):
    code: str
    name: str
    latitude: float
    longitude: float
    sequence_no: int
    cumulative_km: float


class RoutePath(BaseModel):
    id: int
    corridor_name: str
    stations: List[StationPoint]


class DelayBadge(BaseModel):
    status_label: str  # "On Time", "Delayed", "Critical"
    delay_minutes: int
    color_code: str    # "#10B981" (Green), "#F59E0B" (Orange), "#EF4444" (Red)


class TrackingCardOut(BaseModel):
    journey_id: int
    rake_number: str
    commodity: str
    current_station_code: str
    current_station_name: str
    progress_pct: float
    status: str
    halt_reason: Optional[str] = None
    predicted_eta: datetime
    delay_badge: DelayBadge


class LiveMapMarker(ArrivalWindow):
    journey_id: int
    rake_number: str
    commodity: str
    latitude: float
    longitude: float
    status: str
    color_code: str
    current_station_name: str
    route_name: str
    progress_pct: float
    predicted_eta: datetime
    delay_minutes: int
    speed_kmh: Optional[float] = None
    active_halt_reason: Optional[str] = None


class TrackingMapResponse(BaseModel):
    markers: List[LiveMapMarker]
    routes: List[RoutePath]
