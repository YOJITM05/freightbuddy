import sys
import os

# Add root and backend to python path
sys.path.insert(0, os.path.dirname(os.path.dirname(__file__)))
sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(__file__)), "backend"))

from backend.main import app, auto_seed_if_empty, Base, engine

# Create tables in /tmp/freightbuddy.db on Vercel and seed demo accounts automatically
Base.metadata.create_all(bind=engine)
auto_seed_if_empty()
