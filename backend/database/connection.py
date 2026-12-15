import os
from pathlib import Path
from typing import Optional, Tuple
from sqlalchemy import create_engine, text
from sqlalchemy.engine import Engine
from sqlalchemy.orm import declarative_base, sessionmaker

# Resolve project root reliably regardless of the current working directory
PROJECT_ROOT = Path(__file__).resolve().parents[2]
DEFAULT_SQLITE_URL = f"sqlite:///{PROJECT_ROOT / 'finsight.db'}"


def is_sqlite_url(url: str) -> bool:
    return url.startswith("sqlite:")


def build_engine(database_url: Optional[str] = None) -> Tuple[Engine, str]:
    """
    Create a SQLAlchemy engine using DATABASE_URL (PostgreSQL or SQLite).
    Falls back to a project-root SQLite database when PostgreSQL is unreachable.
    """
    configured_url = database_url or os.getenv(
        "DATABASE_URL",
        "postgresql://postgres:postgrespassword@localhost:5432/finsight",
    )

    if "postgresql" in configured_url:
        try:
            pg_engine = create_engine(configured_url, connect_args={"connect_timeout": 3})
            with pg_engine.connect() as conn:
                conn.execute(text("SELECT 1"))
            return pg_engine, configured_url
        except Exception as exc:
            print(f"\n[Database Warning] Failed to connect to PostgreSQL at {configured_url}. Error: {exc}")
            print(f"[Database Fallback] Using local SQLite database at {DEFAULT_SQLITE_URL}\n")
            sqlite_engine = create_engine(
                DEFAULT_SQLITE_URL,
                connect_args={"check_same_thread": False},
            )
            return sqlite_engine, DEFAULT_SQLITE_URL

    connect_args = {"check_same_thread": False} if is_sqlite_url(configured_url) else {}
    return create_engine(configured_url, connect_args=connect_args), configured_url


engine, DATABASE_URL = build_engine()
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def init_db(target_engine: Optional[Engine] = None):
    """Automatically create database tables if they do not exist."""
    Base.metadata.create_all(bind=target_engine or engine)
