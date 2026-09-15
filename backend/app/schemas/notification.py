from datetime import datetime
from typing import List, Optional
from pydantic import BaseModel


class AlertItem(BaseModel):
    id: int
    user_id: Optional[int] = None
    journey_id: Optional[int] = None
    rake_number: Optional[str] = None
    severity: str  # critical / warning / info
    message: str
    created_at: datetime
    is_read: bool

    class Config:
        from_attributes = True


class AlertSummaryResponse(BaseModel):
    total_count: int
    unread_count: int
    critical_count: int
    alerts: List[AlertItem]
