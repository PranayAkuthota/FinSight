import os
from pathlib import Path
from typing import Optional, Tuple
from sqlalchemy import create_engine, inspect, text
from sqlalchemy.engine import Engine
from sqlalchemy.orm import declarative_base, sessionmaker

# Resolve project root reliably regardless of the current working directory
PROJECT_ROOT = Path(__file__).resolve().parents[2]
DEFAULT_SQLITE_URL = f"sqlite:///{PROJECT_ROOT / 'finsight.db'}"


def is_sqlite_url(url: str) -> bool:
    return url.startswith("sqlite:")


def _normalize_postgres_url(url: str) -> str:
    """Support postgres:// aliases and prefer psycopg2 driver when psycopg v3 is not installed."""
    if url.startswith("postgres://"):
        url = "postgresql://" + url[len("postgres://") :]
    if url.startswith("postgresql://"):
        try:
            __import__("psycopg")
        except ImportError:
            url = "postgresql+psycopg2://" + url[len("postgresql://") :]
    return url


def build_engine(database_url: Optional[str] = None) -> Tuple[Engine, str]:
    """
    Create a SQLAlchemy engine using DATABASE_URL (PostgreSQL or SQLite).
    Falls back to a project-root SQLite database when PostgreSQL is unreachable.
    """
    configured_url = database_url or os.getenv(
        "DATABASE_URL",
        "postgresql://postgres:postgrespassword@localhost:5432/finsight",
    )

    if "postgres" in configured_url:
        pg_url = _normalize_postgres_url(configured_url)
        try:
            pg_engine = create_engine(
                pg_url,
                connect_args={"connect_timeout": 3},
                pool_pre_ping=True,
            )
            with pg_engine.connect() as conn:
                conn.execute(text("SELECT 1"))
            return pg_engine, pg_url
        except Exception as exc:
            print(f"\n[Database Warning] Failed to connect to PostgreSQL at {configured_url}. Error: {exc}")
            print(f"[Database Fallback] Using local SQLite database at {DEFAULT_SQLITE_URL}\n")
            sqlite_engine = create_engine(
                DEFAULT_SQLITE_URL,
                connect_args={"check_same_thread": False},
            )
            return sqlite_engine, DEFAULT_SQLITE_URL

    connect_args = {"check_same_thread": False} if is_sqlite_url(configured_url) else {}
    return create_engine(configured_url, connect_args=connect_args, pool_pre_ping=True), configured_url


engine, DATABASE_URL = build_engine()
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def _reconcile_legacy_columns(target_engine: Engine) -> None:
    """Add newly introduced columns to legacy installations without data loss."""
    inspector = inspect(target_engine)
    if "transactions" not in inspector.get_table_names():
        return

    existing_cols = {col["name"] for col in inspector.get_columns("transactions")}
    statements = []
    if "user_id" not in existing_cols:
        statements.append("ALTER TABLE transactions ADD COLUMN user_id INTEGER")
    if "anomaly_status" not in existing_cols:
        statements.append("ALTER TABLE transactions ADD COLUMN anomaly_status VARCHAR DEFAULT 'pending'")
    if "anomaly_reason" not in existing_cols:
        statements.append("ALTER TABLE transactions ADD COLUMN anomaly_reason VARCHAR")
    if "review_note" not in existing_cols:
        statements.append("ALTER TABLE transactions ADD COLUMN review_note VARCHAR")

    if not statements:
        return

    with target_engine.begin() as conn:
        for stmt in statements:
            conn.execute(text(stmt))


def init_db(target_engine: Optional[Engine] = None):
    """Automatically create database tables and reconcile legacy columns."""
    import models  # noqa: F401 — ensure all SQLAlchemy models are registered

    resolved_engine = target_engine or engine
    Base.metadata.create_all(bind=resolved_engine)
    _reconcile_legacy_columns(resolved_engine)
