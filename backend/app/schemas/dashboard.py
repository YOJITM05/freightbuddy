from datetime import datetime
from typing import Optional, List
from pydantic import BaseModel

from app.schemas.arrival import ArrivalWindow


class DashboardCard(ArrivalWindow):
    journey_id: int
    rake_number: str
    loco_type: Optional[str] = None
    wagon_type: Optional[str] = None
    commodity: str
    shipper_name: Optional[str] = None
    origin_yard: Optional[str] = None
    destination_yard: Optional[str] = None
    route_name: str
    current_station: str
    status: str
    halt_reason: Optional[str] = None
    progress_pct: float
    scheduled_arrival: datetime
    predicted_eta: datetime
    delay_minutes: int

    class Config:
        from_attributes = True


class DashboardResponse(BaseModel):
    role: str
    total_journeys: int
    delayed_count: int
    cards: List[DashboardCard]
