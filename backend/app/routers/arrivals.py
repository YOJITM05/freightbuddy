from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.auth import get_current_user
from app.crud.dashboard import LATE_AFTER_MINUTES, compute_delay_minutes, compute_status
from app.database import get_db
from app.ml.arrival_model import get_card, get_model
from app.ml.forest import get_learning_card
from app.models import User
from app.schemas.arrival import ArrivalsResponse, WhatIfRequest, WhatIfResponse
from app.services.arrival_service import WEATHER, close_arrivals, destination, forest_vote, km_left, what_if, window_fields
from app.services.journey_service import get_active_journeys_for_user

router = APIRouter(prefix="/arrivals", tags=["Arrival prediction"])


@router.get("", response_model=ArrivalsResponse)
def list_arrivals(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Arrival windows, soonest first. Customers get only their own trains, also in the close arrivals."""
    journeys = sorted(get_active_journeys_for_user(db, current_user), key=lambda j: j.predicted_eta)
    return {
        "trains": [{
            "journey_id": j.id,
            "rake_number": j.train.rake_number,
            "commodity": j.train.commodity,
            "destination": destination(j)[1],
            "km_left": round(km_left(j), 1),
            "status": compute_status(j),
            "speed_kmph": j.speed_kmph or 0.0,
            "bad_weather": WEATHER.get(j.id, 1.0),
            "scheduled_arrival": j.consignment.scheduled_arrival,
            "predicted_eta": j.predicted_eta,
            "delay_minutes": compute_delay_minutes(j),
            **window_fields(j),
        } for j in journeys],
        "close_arrivals": close_arrivals(journeys),
        "late_after_minutes": LATE_AFTER_MINUTES,
        "model_ready": get_model() is not None,
    }


@router.post("/what-if", response_model=WhatIfResponse)
def try_conditions(req: WhatIfRequest, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """What the model would say under other conditions. Nothing is saved."""
    journey = next((j for j in get_active_journeys_for_user(db, current_user) if j.id == req.journey_id), None)
    if not journey:
        raise HTTPException(status_code=404, detail="Train not found")
    result = what_if(db, journey, req.stop_minutes, req.speed_kmh, req.bad_weather)
    if result is None:
        raise HTTPException(status_code=503, detail="The arrival model is not available")
    return {**result, "scheduled_arrival": journey.consignment.scheduled_arrival}


@router.get("/model")
def model_card(current_user: User = Depends(get_current_user)):
    """How the model was made and how well it did on trips it had not seen."""
    return get_card()


@router.get("/learning")
def learning_card(current_user: User = Depends(get_current_user)):
    """The statistics of the training trips, and the random forest compared with the main model."""
    return get_learning_card()


@router.get("/{journey_id}/forest")
def trees_for_one_train(journey_id: int, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """What each tree of the random forest says about one train."""
    journey = next((j for j in get_active_journeys_for_user(db, current_user) if j.id == journey_id), None)
    if not journey:
        raise HTTPException(status_code=404, detail="Train not found")
    answer = forest_vote(db, journey)
    if answer is None:
        raise HTTPException(status_code=503, detail="The random forest is not available")
    return answer
