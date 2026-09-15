from datetime import datetime
from typing import Optional, List
from pydantic import BaseModel


class HaltReasonOut(BaseModel):
    id: int
    label: str
    category: Optional[str] = None

    class Config:
        from_attributes = True


class LogHaltRequest(BaseModel):
    journey_id: int
    station_code: str
    reason_id: int


class ResolveHaltRequest(BaseModel):
    halt_id: int


class HaltOut(BaseModel):
    id: int
    journey_id: int
    station_code: str
    reason_label: str
    start_time: datetime
    end_time: Optional[datetime] = None
    duration_minutes: Optional[float] = None

    class Config:
        from_attributes = True


class OperationalBoardEntry(BaseModel):
    journey_id: int
    rake_number: str
    commodity: str
    route_name: str
    current_station_code: str
    current_station_name: str
    status: str
    halt_reason: Optional[str] = None
    active_halt_id: Optional[int] = None
    progress_pct: float
    delay_minutes: int
    scheduled_arrival: datetime
    predicted_eta: datetime

    class Config:
        from_attributes = True


class OperationalBoardResponse(BaseModel):
    total_active: int
    halted_count: int
    critical_count: int
    board: List[OperationalBoardEntry]


class LogHaltResponse(BaseModel):
    success: bool
    halt: HaltOut
    alert_message: str
