from datetime import datetime
from typing import List
from sqlalchemy.orm import Session
from app.auth import is_staff
from app.models import Alert, Journey, Consignment, Train, User
from app.schemas.notification import AlertItem, AlertSummaryResponse


def get_user_notifications(db: Session, user_id: int) -> AlertSummaryResponse:
    user = db.query(User).filter(User.id == user_id).first()
    role_val = (user.role.value if user and hasattr(user.role, "value") else str(user.role if user else "")).lower()

    query = db.query(Alert)
    if role_val in ("admin", "control_room"):
        # Operations staff see the full alert feed (all rakes, all customers).
        pass
    else:
        # Customers see only their own alerts plus system-wide broadcasts.
        query = query.filter((Alert.user_id == user_id) | (Alert.user_id == None))

    alerts = query.order_by(Alert.created_at.desc()).all()

    items: List[AlertItem] = []
    unread_cnt = 0
    critical_cnt = 0

    for a in alerts:
        if not a.is_read:
            unread_cnt += 1
        if a.severity == "critical":
            critical_cnt += 1

        rake_no = "SYSTEM"
        if a.journey_id:
            j = db.query(Journey).filter(Journey.id == a.journey_id).first()
            if j and j.consignment_id:
                c = db.query(Consignment).filter(Consignment.id == j.consignment_id).first()
                if c and c.train_id:
                    t = db.query(Train).filter(Train.id == c.train_id).first()
                    if t:
                        rake_no = t.rake_number

        items.append(
            AlertItem(
                id=a.id,
                user_id=a.user_id,
                journey_id=a.journey_id,
                rake_number=rake_no,
                severity=a.severity or "info",
                message=a.message,
                created_at=a.created_at or datetime.utcnow(),
                is_read=a.is_read or False,
            )
        )

    return AlertSummaryResponse(
        total_count=len(items),
        unread_count=unread_cnt,
        critical_count=critical_cnt,
        alerts=items,
    )


def acknowledge_notification(db: Session, alert_id: int, user: User) -> bool:
    alert = db.query(Alert).filter(Alert.id == alert_id).first()
    if not alert:
        return False
    # Same rule as the alert list. "Not found" hides that the alert exists.
    if not is_staff(user) and alert.user_id not in (user.id, None):
        return False
    alert.is_read = True
    db.commit()
    return True


def clear_all_notifications(db: Session, user_id: int) -> int:
    alerts = db.query(Alert).filter(
        (Alert.user_id == user_id) | (Alert.user_id == None)
    ).all()
    count = 0
    for a in alerts:
        if not a.is_read:
            a.is_read = True
            count += 1
    db.commit()
    return count


def trigger_demo_alert(db: Session, message: str, severity: str = "warning") -> AlertItem:
    new_alert = Alert(
        user_id=None,
        journey_id=1,
        severity=severity,
        message=message,
        created_at=datetime.utcnow(),
        is_read=False,
    )
    db.add(new_alert)
    db.commit()
    db.refresh(new_alert)

    return AlertItem(
        id=new_alert.id,
        user_id=new_alert.user_id,
        journey_id=new_alert.journey_id,
        rake_number="BOXNHL/31405",
        severity=new_alert.severity,
        message=new_alert.message,
        created_at=new_alert.created_at,
        is_read=new_alert.is_read,
    )
