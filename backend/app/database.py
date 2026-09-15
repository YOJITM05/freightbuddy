import os
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, declarative_base
from dotenv import load_dotenv

load_dotenv()

# On Vercel serverless environment, place SQLite db in the writable /tmp folder
if os.getenv("VERCEL") or os.getenv("VERCEL_ENV"):
    DATABASE_URL = "sqlite:////tmp/freightbuddy.db"
else:
    DATABASE_URL = os.getenv("DATABASE_URL", "sqlite:///./freightbuddy.db")

connect_args = {"check_same_thread": False} if DATABASE_URL.startswith("sqlite") else {}
engine = create_engine(DATABASE_URL, pool_pre_ping=True, connect_args=connect_args)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
