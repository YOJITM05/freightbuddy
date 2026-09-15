from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database import get_db
from app.auth import get_current_user
from app.models import User
from app.schemas.dashboard import DashboardResponse
from app.crud.dashboard import (
    get_journeys_for_customer,
    get_all_active_journeys,
    build_card,
)

router = APIRouter(prefix="/dashboard", tags=["Dashboard"])


@router.get("", response_model=DashboardResponse)
def get_dashboard(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    role_val = current_user.role.value if hasattr(current_user.role, "value") else str(current_user.role)
    if role_val == "customer":
        journeys = get_journeys_for_customer(db, current_user.id)
    else:
        journeys = get_all_active_journeys(db)

    cards = [build_card(j) for j in journeys]
    delayed_count = sum(1 for c in cards if c["status"] in ("Delayed", "Critical"))

    return DashboardResponse(
        role=role_val,
        total_journeys=len(cards),
        delayed_count=delayed_count,
        cards=cards,
    )
