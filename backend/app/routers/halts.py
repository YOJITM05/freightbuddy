from typing import List
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database import get_db
from app.auth import get_current_user, require_staff
from app.models import User
from app.schemas.halt import (
    HaltReasonOut,
    OperationalBoardResponse,
    LogHaltRequest,
    LogHaltResponse,
    ResolveHaltRequest,
    HaltOut
)
from app.services.halt_service import (
    get_halt_reasons,
    get_operational_board,
    log_halt,
    resolve_halt
)

router = APIRouter(prefix="/halts", tags=["Halt & Delay Management"])


@router.get("/reasons", response_model=List[HaltReasonOut])
def list_halt_reasons(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    return get_halt_reasons(db)


@router.get("/board", response_model=OperationalBoardResponse)
def operational_board(
    current_user: User = Depends(require_staff),
    db: Session = Depends(get_db)
):
    entries = get_operational_board(db)
    halted_count = sum(1 for e in entries if e.status == "halted" or e.active_halt_id is not None)
    critical_count = sum(1 for e in entries if e.status == "Critical")

    return OperationalBoardResponse(
        total_active=len(entries),
        halted_count=halted_count,
        critical_count=critical_count,
        board=entries
    )


@router.post("/log", response_model=LogHaltResponse, status_code=201)
def log_halt_endpoint(
    req: LogHaltRequest,
    current_user: User = Depends(require_staff),
    db: Session = Depends(get_db)
):
    return log_halt(
        db,
        journey_id=req.journey_id,
        station_code=req.station_code,
        reason_id=req.reason_id,
        logged_by_user_id=current_user.id
    )


@router.post("/resolve", response_model=HaltOut)
def resolve_halt_endpoint(
    req: ResolveHaltRequest,
    current_user: User = Depends(require_staff),
    db: Session = Depends(get_db)
):
    return resolve_halt(db, halt_id=req.halt_id)
