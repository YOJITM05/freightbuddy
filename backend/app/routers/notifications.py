from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from app.database import get_db
from app.auth import get_current_user, require_staff
from app.models import User
from app.schemas.notification import AlertSummaryResponse, AlertItem
from app.services import notification_service

router = APIRouter(prefix="/notifications", tags=["Notifications & Alerts"])


@router.get("", response_model=AlertSummaryResponse)
def get_notifications(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return notification_service.get_user_notifications(db, current_user.id)


@router.post("/{alert_id}/acknowledge")
def acknowledge_alert(
    alert_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    success = notification_service.acknowledge_notification(db, alert_id, current_user)
    if not success:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Alert notification not found.")
    return {"status": "success", "message": "Notification acknowledged."}


@router.post("/clear")
def clear_all(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    count = notification_service.clear_all_notifications(db, current_user.id)
    return {"status": "success", "cleared_count": count}


@router.post("/trigger-demo", response_model=AlertItem)
def trigger_demo(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_staff),
):
    msg = "🚨 OPERATIONAL WARNING: Rake BOXNHL/31405 delayed at Vadodara Junction due to OHE Traction Power Tripping."
    return notification_service.trigger_demo_alert(db, message=msg, severity="warning")
