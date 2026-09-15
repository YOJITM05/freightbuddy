import enum
from datetime import datetime
from sqlalchemy import Column, Integer, String, Float, DateTime, ForeignKey, Boolean, Enum
from sqlalchemy.orm import relationship
from app.database import Base


class RoleType(str, enum.Enum):
    customer = "customer"
    control_room = "control_room"
    admin = "admin"


class JourneyStatus(str, enum.Enum):
    in_transit = "in_transit"
    halted = "halted"
    completed = "completed"


class User(Base):
    __tablename__ = "users"
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), nullable=False)
    email = Column(String(100), unique=True, nullable=False, index=True)
    password_hash = Column(String(255), nullable=False)
    role = Column(Enum(RoleType), nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)


class Station(Base):
    __tablename__ = "stations"
    code = Column(String(10), primary_key=True)
    name = Column(String(100), nullable=False)
    zone = Column(String(50))      # e.g., WDFC, WR, NR, EDFC, CR
    division = Column(String(50))  # e.g., Vadodara Division, Ambala Division
    latitude = Column(Float)
    longitude = Column(Float)


class Route(Base):
    __tablename__ = "routes"
    id = Column(Integer, primary_key=True, index=True)
    corridor_name = Column(String(100), nullable=False)
    code = Column(String(20), nullable=True) # e.g. WDFC-MAIN
    stations = relationship("RouteStation", back_populates="route", order_by="RouteStation.sequence_no")


class RouteStation(Base):
    __tablename__ = "route_stations"
    id = Column(Integer, primary_key=True, index=True)
    route_id = Column(Integer, ForeignKey("routes.id"))
    station_code = Column(String(10), ForeignKey("stations.code"))
    sequence_no = Column(Integer)
    cumulative_km = Column(Float)

    route = relationship("Route", back_populates="stations")
    station = relationship("Station")


class Train(Base):
    __tablename__ = "trains"
    id = Column(Integer, primary_key=True, index=True)
    rake_number = Column(String(50), nullable=False)  # e.g. "FOIS Rake #BOXNHL-31089"
    loco_type = Column(String(50), default="WAG-9H")   # e.g. "WAG-9H Twin loco #31405"
    wagon_type = Column(String(30), default="BOXNHL")  # e.g. "BOXNHL 59-Wagons"
    commodity = Column(String(50))                     # e.g. "Thermal Coal", "Portland Cement", "CONCOR Containers"
    capacity_tonnes = Column(Float)
    origin_yard = Column(String(100))
    destination_yard = Column(String(100))


class HaltReason(Base):
    __tablename__ = "halt_reasons"
    id = Column(Integer, primary_key=True, index=True)
    label = Column(String(100), nullable=False)
    category = Column(String(30))  # Operating, S&T, Engineering, Mechanical, Commercial


class Consignment(Base):
    __tablename__ = "consignments"
    id = Column(Integer, primary_key=True, index=True)
    customer_id = Column(Integer, ForeignKey("users.id"))
    train_id = Column(Integer, ForeignKey("trains.id"))
    shipper_name = Column(String(100), default="Indian Railways Shipper")
    booking_date = Column(DateTime, default=datetime.utcnow)
    scheduled_arrival = Column(DateTime, nullable=False)

    customer = relationship("User")
    train = relationship("Train")


class Journey(Base):
    __tablename__ = "journeys"
    id = Column(Integer, primary_key=True, index=True)
    consignment_id = Column(Integer, ForeignKey("consignments.id"))
    route_id = Column(Integer, ForeignKey("routes.id"))
    current_station_code = Column(String(10), ForeignKey("stations.code"))
    status = Column(Enum(JourneyStatus), default=JourneyStatus.in_transit)
    progress_pct = Column(Float, default=0.0)
    speed_kmph = Column(Float, default=45.0)
    predicted_eta = Column(DateTime, nullable=False)

    consignment = relationship("Consignment")
    route = relationship("Route")
    current_station = relationship("Station")
    halts = relationship("Halt", back_populates="journey", order_by="Halt.start_time")

    @property
    def train(self):
        return self.consignment.train if self.consignment else None

    @property
    def active_halt(self):
        for h in sorted(self.halts, key=lambda x: x.start_time, reverse=True):
            if h.end_time is None:
                return h
        return None


class JourneyEvent(Base):
    __tablename__ = "journey_events"
    id = Column(Integer, primary_key=True, index=True)
    journey_id = Column(Integer, ForeignKey("journeys.id"))
    station_code = Column(String(10), ForeignKey("stations.code"))
    arrival_time = Column(DateTime)
    departure_time = Column(DateTime)


class Halt(Base):
    __tablename__ = "halts"
    id = Column(Integer, primary_key=True, index=True)
    journey_id = Column(Integer, ForeignKey("journeys.id"))
    station_code = Column(String(10), ForeignKey("stations.code"))
    reason_id = Column(Integer, ForeignKey("halt_reasons.id"))
    logged_by = Column(Integer, ForeignKey("users.id"), nullable=True)
    start_time = Column(DateTime, default=datetime.utcnow)
    end_time = Column(DateTime, nullable=True)

    reason = relationship("HaltReason")
    journey = relationship("Journey", back_populates="halts")
    station = relationship("Station")

    def is_active(self) -> bool:
        return self.end_time is None

    @property
    def duration_minutes(self) -> float:
        end = self.end_time or datetime.utcnow()
        if self.start_time:
            return round((end - self.start_time).total_seconds() / 60.0, 1)
        return 0.0



class Alert(Base):
    __tablename__ = "alerts"
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"))
    journey_id = Column(Integer, ForeignKey("journeys.id"))
    severity = Column(String(20), default="info")
    message = Column(String(255))
    created_at = Column(DateTime, default=datetime.utcnow)
    is_read = Column(Boolean, default=False)

