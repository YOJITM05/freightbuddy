"""Wipes the local database and fills it with the sample trains again: python seed.py"""
from app.database import Base, engine
from app.seed_data import auto_seed_if_empty

Base.metadata.drop_all(bind=engine)
auto_seed_if_empty()
print("Sample data ready.")
