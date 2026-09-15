import sys
import os

# Automatically ensure backend folder is in sys.path when uvicorn is started from root folder
backend_dir = os.path.dirname(os.path.abspath(__file__))
if backend_dir not in sys.path:
    sys.path.insert(0, backend_dir)

from fastapi import FastAPI, APIRouter
from fastapi.middleware.cors import CORSMiddleware
from app.database import engine, Base
from app.seed_data import auto_seed_if_empty
from app.ml.eta_predictor import get_model_and_metadata
from app.routers import auth, dashboard, tracking, halts, analytics, notifications, simulation

# Create database tables & seed if missing
Base.metadata.create_all(bind=engine)
auto_seed_if_empty()

# Ensure ML model is trained and loaded into RAM at startup
# This prevents cold-start latency on Vercel serverless deployments
try:
    _ = get_model_and_metadata()
    print("[STARTUP] ML model loaded successfully into RAM.")
except Exception as e:
    print(f"[STARTUP] ML model init warning: {e}. Model will be trained on first inference.")

app = FastAPI(
    title="FreightBuddy API",
    description="Real-Time Goods Train Intelligence for Indian Railways",
    version="1.0.0"
)

# CORS Policy configuration
# Note: allow_credentials=True with allow_origins=["*"] is rejected by browsers (security policy)
# Use specific origins in production; for development, list known origins
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://127.0.0.1:8000", "http://localhost:8000", "http://localhost:3000", "https://project-sem-v.vercel.app"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register routers under both root and /api prefix for Vercel Serverless compatibility
api_router = APIRouter(prefix="/api")
api_router.include_router(auth.router)
api_router.include_router(dashboard.router)
api_router.include_router(tracking.router)
api_router.include_router(halts.router)
api_router.include_router(analytics.router)
api_router.include_router(notifications.router)
api_router.include_router(simulation.router)

app.include_router(auth.router)
app.include_router(dashboard.router)
app.include_router(tracking.router)
app.include_router(halts.router)
app.include_router(analytics.router)
app.include_router(notifications.router)
app.include_router(simulation.router)
app.include_router(api_router)



@app.get("/")
def root():
    return {
        "project": "FreightBuddy API",
        "status": "operational",
        "modules": [
            "Module 1: Auth",
            "Module 2: Dashboard",
            "Module 3: Live Tracking",
            "Module 4: Halt Management",
            "Module 5: Analytics & Reporting",
            "Module 6: Notifications & Alerts"
        ]
    }

