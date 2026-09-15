from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session, joinedload
from app.database import get_db
from app.auth import get_current_user
from app.models import User, Route, RouteStation
from app.schemas.tracking import TrackingMapResponse, RoutePath, StationPoint
from app.services.journey_service import get_active_journeys_for_user, build_map_marker

router = APIRouter(prefix="/tracking", tags=["Live Tracking"])


@router.get("/map", response_model=TrackingMapResponse)
def get_live_tracking_map(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    journeys = get_active_journeys_for_user(db, current_user)
    markers = [build_map_marker(j) for j in journeys]

    # Build active routes with station lat/long sequence
    routes_db = (
        db.query(Route)
        .options(joinedload(Route.stations).joinedload(RouteStation.station))
        .all()
    )

    route_paths = []
    for r in routes_db:
        station_points = []
        for rs in sorted(r.stations, key=lambda s: s.sequence_no):
            if rs.station:
                station_points.append(
                    StationPoint(
                        code=rs.station.code,
                        name=rs.station.name,
                        latitude=rs.station.latitude or 20.5937,
                        longitude=rs.station.longitude or 78.9629,
                        sequence_no=rs.sequence_no,
                        cumulative_km=rs.cumulative_km or 0.0
                    )
                )
        route_paths.append(
            RoutePath(
                id=r.id,
                corridor_name=r.corridor_name,
                stations=station_points
            )
        )

    return TrackingMapResponse(markers=markers, routes=route_paths)
