from datetime import datetime
from typing import List, Optional

from pydantic import BaseModel, Field


class EtaReason(BaseModel):
    label: str
    minutes: int


class ArrivalWindow(BaseModel):
    """All optional: they are missing when the model is not available."""
    eta_low: Optional[datetime] = None
    eta_high: Optional[datetime] = None
    late_chance: Optional[int] = None
    eta_reasons: Optional[List[EtaReason]] = None


class ArrivalTrain(ArrivalWindow):
    journey_id: int
    rake_number: str
    commodity: str
    destination: str
    km_left: float
    status: str
    speed_kmph: float
    bad_weather: float
    scheduled_arrival: datetime
    predicted_eta: datetime
    delay_minutes: int


class CloseArrival(BaseModel):
    place: str
    trains: List[str]
    journey_ids: List[int]
    first_eta: datetime
    second_eta: datetime
    chance: int
    within_hours: int


class ArrivalsResponse(BaseModel):
    trains: List[ArrivalTrain]
    close_arrivals: List[CloseArrival]
    late_after_minutes: int
    model_ready: bool


class WhatIfRequest(BaseModel):
    journey_id: int
    stop_minutes: float = Field(0, ge=0, le=600)
    speed_kmh: float = Field(58, ge=15, le=90)
    bad_weather: float = Field(1.0, ge=1.0, le=1.5)


class WhatIfResponse(ArrivalWindow):
    predicted_eta: datetime
    scheduled_arrival: datetime
