import os
from sqlalchemy import create_engine
from sqlalchemy.orm import declarative_base, sessionmaker

DATABASE_URL = os.getenv("DATABASE_URL", "postgresql://postgres:postgrespassword@localhost:5432/finsight")

# Try to connect to PostgreSQL, fall back to SQLite if it fails to ensure the app is 100% runnable out of the box
try:
    if "postgresql" in DATABASE_URL:
        # Create engine with a short timeout so fallback happens quickly
        engine = create_engine(DATABASE_URL, connect_args={"connect_timeout": 3})
        # Test the connection
        with engine.connect() as conn:
            pass
    else:
        engine = create_engine(DATABASE_URL)
except Exception as e:
    print(f"\n[Database Warning] Failed to connect to PostgreSQL at {DATABASE_URL}. Error: {str(e)}")
    print("[Database Fallback] Starting local SQLite database (finsight.db) in root directory for seamless offline running.\n")
    DATABASE_URL = "sqlite:///../finsight.db"
    # SQLite requires check_same_thread=False for FastAPI multithreaded requests
    engine = create_engine(DATABASE_URL, connect_args={"check_same_thread": False})

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

def init_db():
    # Automatically create tables if they do not exist
    Base.metadata.create_all(bind=engine)
