from datetime import datetime, timedelta
from app.database import SessionLocal, Base, engine
from app import models
from app.auth import hash_password, test_account_password

def auto_seed_if_empty():
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        # Check if users already exist
        existing_user = db.query(models.User).first()
        if existing_user:
            return

        # 1. Real System Users
        customer1 = models.User(
            name="Yojit Mehrotra (UltraTech Logistics)",
            email="customer@freightbuddy.com",
            password_hash=hash_password(test_account_password(is_staff_account=False)),
            role=models.RoleType.customer
        )
        customer2 = models.User(
            name="CONCOR India Freight Dispatch",
            email="concor@freightbuddy.com",
            password_hash=hash_password(test_account_password(is_staff_account=False)),
            role=models.RoleType.customer
        )
        control = models.User(
            name="Western DFC Operations Controller",
            email="control@freightbuddy.com",
            password_hash=hash_password(test_account_password(is_staff_account=True)),
            role=models.RoleType.control_room
        )
        admin = models.User(
            name="FOIS System Administrator",
            email="admin@freightbuddy.com",
            password_hash=hash_password(test_account_password(is_staff_account=True)),
            role=models.RoleType.admin
        )
        db.add_all([customer1, customer2, control, admin])
        db.commit()

        # 2. Freight Stations
        stations = [
            models.Station(code="JNPT", name="Jawaharlal Nehru Port Yard", zone="WDFC", division="Mumbai DFC", latitude=18.9500, longitude=72.9500),
            models.Station(code="BSR", name="Vasai Road Goods Marshalling Yard", zone="WR", division="Mumbai Division", latitude=19.3800, longitude=72.8300),
            models.Station(code="ST", name="Surat Industrial Freight Hub", zone="WR", division="Vadodara Division", latitude=21.2000, longitude=72.8300),
            models.Station(code="BRC", name="Vadodara Central Freight Yard", zone="WR", division="Vadodara Division", latitude=22.3100, longitude=73.1800),
            models.Station(code="ADI", name="Ahmedabad Goods Complex", zone="WR", division="Ahmedabad Division", latitude=23.0200, longitude=72.5700),
            models.Station(code="PNU", name="Palanpur DFC Junction", zone="WDFC", division="Ajmer Division", latitude=24.1700, longitude=72.4300),
            models.Station(code="RE", name="Rewari Freight Terminal", zone="WDFC", division="Jaipur Division", latitude=28.1900, longitude=76.6100),
            models.Station(code="DER", name="Dadri Inland Container Depot", zone="WDFC", division="NCR Division", latitude=28.5500, longitude=77.5500),
            models.Station(code="CNB", name="Kanpur Goods Yard", zone="EDFC", division="Prayagraj Division", latitude=26.4500, longitude=80.3300),
            models.Station(code="DDU", name="Pt. Deen Dayal Upadhyaya Yard", zone="EDFC", division="DDU Division", latitude=25.2800, longitude=83.1100),
        ]
        db.add_all(stations)
        db.commit()

        # 3. Freight Corridors
        route_wdfc = models.Route(corridor_name="Western Dedicated Freight Corridor (JNPT–Dadri)", code="WDFC-MAIN")
        route_edfc = models.Route(corridor_name="Eastern Dedicated Freight Corridor (DDU–Kanpur–Dadri)", code="EDFC-TRUNK")
        db.add_all([route_wdfc, route_edfc])
        db.commit()

        # Route Sequences
        db.add_all([
            models.RouteStation(route_id=route_wdfc.id, station_code="JNPT", sequence_no=1, cumulative_km=0),
            models.RouteStation(route_id=route_wdfc.id, station_code="BSR", sequence_no=2, cumulative_km=62),
            models.RouteStation(route_id=route_wdfc.id, station_code="ST", sequence_no=3, cumulative_km=263),
            models.RouteStation(route_id=route_wdfc.id, station_code="BRC", sequence_no=4, cumulative_km=392),
            models.RouteStation(route_id=route_wdfc.id, station_code="ADI", sequence_no=5, cumulative_km=492),
            models.RouteStation(route_id=route_wdfc.id, station_code="PNU", sequence_no=6, cumulative_km=625),
            models.RouteStation(route_id=route_wdfc.id, station_code="RE", sequence_no=7, cumulative_km=1230),
            models.RouteStation(route_id=route_wdfc.id, station_code="DER", sequence_no=8, cumulative_km=1499),
        ])
        db.add_all([
            models.RouteStation(route_id=route_edfc.id, station_code="DDU", sequence_no=1, cumulative_km=0),
            models.RouteStation(route_id=route_edfc.id, station_code="CNB", sequence_no=2, cumulative_km=347),
            models.RouteStation(route_id=route_edfc.id, station_code="DER", sequence_no=3, cumulative_km=720),
        ])
        db.commit()

        # 4. Authentic Indian Railways Rakes (7 Trains)
        train1 = models.Train(
            rake_number="BOXNHL/31405",
            loco_type="WAG-9H Twin (#31405/#31406)",
            wagon_type="59 BOXNHL Open Coal Rake",
            commodity="Thermal Coal",
            capacity_tonnes=3850,
            origin_yard="Pt. Deen Dayal Upadhyaya Yard (DDU)",
            destination_yard="NTPC Dadri Thermal Power Plant Yard"
        )
        train2 = models.Train(
            rake_number="BCNA/28109",
            loco_type="WAG-7 Heavy Freight (#27450)",
            wagon_type="42 BCNA Covered Cement Rake",
            commodity="Portland Cement",
            capacity_tonnes=2600,
            origin_yard="Vadodara Bulk Terminal Yard",
            destination_yard="Rewari Goods Shed"
        )
        train3 = models.Train(
            rake_number="BLCA/60012",
            loco_type="WAG-12B High-Horsepower Elec (#60012)",
            wagon_type="90 BLCA Double-Stack Container Rake",
            commodity="CONCOR EXIM Containers",
            capacity_tonnes=4200,
            origin_yard="JNPT Gateway Terminal Yard",
            destination_yard="Dadri ICD Freight Terminal"
        )
        train4 = models.Train(
            rake_number="BTPN/32104",
            loco_type="WAG-9 (#32104)",
            wagon_type="50 BTPN Petroleum Tanker Rake",
            commodity="High Speed Diesel (HSD)",
            capacity_tonnes=3100,
            origin_yard="IOCL Koyali Refinery Freight Yard",
            destination_yard="Surat Industrial Oil Terminal"
        )
        train5 = models.Train(
            rake_number="BCNHL/29014",
            loco_type="WAG-7 (#29014)",
            wagon_type="58 BCNHL Covered Grain Rake",
            commodity="FCI Foodgrain Wheat",
            capacity_tonnes=3400,
            origin_yard="Kanpur Central Goods Shed",
            destination_yard="Ahmedabad FCI Silo Depot"
        )
        train6 = models.Train(
            rake_number="RORO/70018",
            loco_type="WAG-12B High-Horsepower Elec (#60034)",
            wagon_type="45 Flat Wagon Truck Express Rake",
            commodity="Automobiles & Heavy Goods Trucks",
            capacity_tonnes=2900,
            origin_yard="JNPT Gateway Terminal Yard",
            destination_yard="Palanpur DFC Junction Yard"
        )
        train7 = models.Train(
            rake_number="BOBYN/44102",
            loco_type="WAG-9H (#31890)",
            wagon_type="53 BOBYN Side Discharge Hopper Rake",
            commodity="Iron Ore Pellets & Ballast",
            capacity_tonnes=4100,
            origin_yard="Pt. Deen Dayal Upadhyaya Yard (DDU)",
            destination_yard="Dadri ICD Freight Terminal"
        )
        db.add_all([train1, train2, train3, train4, train5, train6, train7])
        db.commit()

        # 5. Standardized Indian Railways Operating Delay Categories
        reasons = [
            models.HaltReason(label="Crew Changeover & Loco Inspection", category="Operating"),
            models.HaltReason(label="Precedence Crossing for Rajdhani / Vande Bharat Express", category="Traffic"),
            models.HaltReason(label="Yard Bottleneck & Congestion at Freight Marshalling Yard", category="Operating"),
            models.HaltReason(label="Signal Interlocking & Track Circuit Maintenance", category="S&T Division"),
            models.HaltReason(label="Overhead Equipment (OHE) Traction Power Interruption", category="Electrical Traction"),
            models.HaltReason(label="Hot Axle Alarm & Rolling Stock Safety Inspection", category="Mechanical"),
            models.HaltReason(label="Track Engineering Block & Speed Caution Order", category="Engineering")
        ]
        db.add_all(reasons)
        db.commit()

        # 6. Authentic Consignments (Linked to Real Shippers)
        consignment1 = models.Consignment(
            customer_id=customer1.id,
            train_id=train2.id,
            shipper_name="UltraTech Cement Ltd. (Gujarat Works)",
            booking_date=datetime.utcnow() - timedelta(hours=8),
            scheduled_arrival=datetime.utcnow() + timedelta(hours=4)
        )
        consignment2 = models.Consignment(
            customer_id=customer2.id,
            train_id=train3.id,
            shipper_name="CONCOR Container Freight Express",
            booking_date=datetime.utcnow() - timedelta(hours=14),
            scheduled_arrival=datetime.utcnow() + timedelta(hours=2)
        )
        consignment3 = models.Consignment(
            customer_id=customer1.id,
            train_id=train1.id,
            shipper_name="NTPC Power Grid Energy Corp",
            booking_date=datetime.utcnow() - timedelta(hours=18),
            scheduled_arrival=datetime.utcnow() + timedelta(hours=5)
        )
        consignment4 = models.Consignment(
            customer_id=customer2.id,
            train_id=train4.id,
            shipper_name="Indian Oil Corporation Ltd. (IOCL)",
            booking_date=datetime.utcnow() - timedelta(hours=5),
            scheduled_arrival=datetime.utcnow() + timedelta(hours=3)
        )
        consignment5 = models.Consignment(
            customer_id=customer1.id,
            train_id=train5.id,
            shipper_name="Food Corporation of India (FCI)",
            booking_date=datetime.utcnow() - timedelta(hours=10),
            scheduled_arrival=datetime.utcnow() + timedelta(hours=7)
        )
        consignment6 = models.Consignment(
            customer_id=customer2.id,
            train_id=train6.id,
            shipper_name="Mahindra & Mahindra Logistics",
            booking_date=datetime.utcnow() - timedelta(hours=6),
            scheduled_arrival=datetime.utcnow() + timedelta(hours=5)
        )
        consignment7 = models.Consignment(
            customer_id=customer1.id,
            train_id=train7.id,
            shipper_name="Tata Steel Industrial Freight Corp",
            booking_date=datetime.utcnow() - timedelta(hours=12),
            scheduled_arrival=datetime.utcnow() + timedelta(hours=6)
        )
        db.add_all([consignment1, consignment2, consignment3, consignment4, consignment5, consignment6, consignment7])
        db.commit()

        # 7. Active Telemetry Journeys
        now = datetime.utcnow()
        journey1 = models.Journey(
            consignment_id=consignment1.id,
            route_id=route_wdfc.id,
            current_station_code="BRC",
            status=models.JourneyStatus.halted,
            progress_pct=38.5,
            speed_kmph=0.0,
            predicted_eta=now + timedelta(hours=5, minutes=15)
        )
        journey2 = models.Journey(
            consignment_id=consignment2.id,
            route_id=route_wdfc.id,
            current_station_code="RE",
            status=models.JourneyStatus.in_transit,
            progress_pct=82.0,
            speed_kmph=78.5,
            predicted_eta=now + timedelta(hours=1, minutes=45)
        )
        journey3 = models.Journey(
            consignment_id=consignment3.id,
            route_id=route_edfc.id,
            current_station_code="CNB",
            status=models.JourneyStatus.halted,
            progress_pct=48.2,
            speed_kmph=0.0,
            predicted_eta=now + timedelta(hours=7, minutes=50)
        )
        journey4 = models.Journey(
            consignment_id=consignment4.id,
            route_id=route_wdfc.id,
            current_station_code="ST",
            status=models.JourneyStatus.in_transit,
            progress_pct=21.0,
            speed_kmph=65.0,
            predicted_eta=now + timedelta(hours=3, minutes=10)
        )
        journey5 = models.Journey(
            consignment_id=consignment5.id,
            route_id=route_wdfc.id,
            current_station_code="ADI",
            status=models.JourneyStatus.in_transit,
            progress_pct=49.0,
            speed_kmph=72.0,
            predicted_eta=now + timedelta(hours=6, minutes=30)
        )
        journey6 = models.Journey(
            consignment_id=consignment6.id,
            route_id=route_wdfc.id,
            current_station_code="BSR",
            status=models.JourneyStatus.in_transit,
            progress_pct=12.5,
            speed_kmph=84.0,
            predicted_eta=now + timedelta(hours=4, minutes=20)
        )
        journey7 = models.Journey(
            consignment_id=consignment7.id,
            route_id=route_edfc.id,
            current_station_code="DDU",
            status=models.JourneyStatus.in_transit,
            progress_pct=15.0,
            speed_kmph=68.0,
            predicted_eta=now + timedelta(hours=8, minutes=10)
        )
        db.add_all([journey1, journey2, journey3, journey4, journey5, journey6, journey7])
        db.commit()

        # Active Halts for Halted Rakes
        halt1 = models.Halt(
            journey_id=journey1.id,
            station_code="BRC",
            reason_id=reasons[0].id,
            logged_by=control.id,
            start_time=now - timedelta(minutes=45)
        )
        halt3 = models.Halt(
            journey_id=journey3.id,
            station_code="CNB",
            reason_id=reasons[2].id,
            logged_by=control.id,
            start_time=now - timedelta(minutes=135)
        )
        db.add_all([halt1, halt3])
        db.commit()

        # 8. Seed Initial Dual-Role Notifications
        alert_control_1 = models.Alert(
            user_id=control.id,
            journey_id=journey3.id,
            severity="critical",
            message="🚨 CONTROL ROOM ALERT: Rake #BOXNHL/31405 critical halt (>120m) at Kanpur Goods Yard due to Freight Yard Congestion.",
            created_at=now - timedelta(minutes=30),
            is_read=False
        )
        alert_control_2 = models.Alert(
            user_id=control.id,
            journey_id=journey1.id,
            severity="warning",
            message="⚠️ CONTROL ROOM ALERT: Rake #BCNA/28109 scheduled crew change delay at Vadodara Freight Yard.",
            created_at=now - timedelta(minutes=15),
            is_read=False
        )
        alert_customer_1 = models.Alert(
            user_id=customer1.id,
            journey_id=journey1.id,
            severity="warning",
            message="📦 CUSTOMER UPDATE: UltraTech Cement Rake #BCNA/28109 is currently halted at Vadodara Freight Yard. Revised ETA: 5h 15m.",
            created_at=now - timedelta(minutes=15),
            is_read=False
        )
        alert_customer_2 = models.Alert(
            user_id=customer1.id,
            journey_id=journey3.id,
            severity="critical",
            message="📦 CUSTOMER UPDATE: NTPC Coal Consignment on Rake #BOXNHL/31405 delayed at Kanpur Goods Yard (+168 mins delay).",
            created_at=now - timedelta(minutes=25),
            is_read=False
        )
        alert_customer_3 = models.Alert(
            user_id=customer2.id,
            journey_id=journey2.id,
            severity="info",
            message="📦 CUSTOMER UPDATE: CONCOR Container Express #BLCA/60012 crossed Rewari Freight Terminal On Schedule. ETA: 1h 45m.",
            created_at=now - timedelta(minutes=5),
            is_read=False
        )
        db.add_all([alert_control_1, alert_control_2, alert_customer_1, alert_customer_2, alert_customer_3])
        db.commit()
    finally:
        db.close()
