from contextlib import asynccontextmanager
import os
from typing import List, Tuple

from dotenv import load_dotenv
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

load_dotenv()

from api.endpoints import router as api_router
from database.connection import SessionLocal, init_db
from services.anomaly_service import retrain_anomaly_detector
from services.rag_service import index_transactions
from utils.data_generator import seed_database_if_empty

DEFAULT_CORS_ORIGINS = (
    "http://localhost:3000,"
    "http://127.0.0.1:3000,"
    "http://localhost:5173,"
    "http://127.0.0.1:5173"
)


def get_cors_config(raw_origins: str = None) -> Tuple[List[str], bool]:
    """
    Parse CORS_ORIGINS and ensure allow_credentials is never paired with wildcard '*'.
    """
    value = raw_origins if raw_origins is not None else os.getenv("CORS_ORIGINS", DEFAULT_CORS_ORIGINS)
    origins = [origin.strip() for origin in value.split(",") if origin.strip()]
    if not origins:
        origins = [origin.strip() for origin in DEFAULT_CORS_ORIGINS.split(",")]
    allow_credentials = "*" not in origins
    return origins, allow_credentials


def run_startup_tasks():
    print("Initializing FinSight database and engines...")
    init_db()

    db = SessionLocal()
    try:
        seed_database_if_empty(db)
        retrain_anomaly_detector(db)
        index_transactions(db)
    except Exception as exc:
        print(f"Error during startup seeder/indexing: {exc}")
    finally:
        db.close()
    print("Startup sequence complete. FinSight backend is online.")


@asynccontextmanager
async def lifespan(_app: FastAPI):
    run_startup_tasks()
    yield


app = FastAPI(
    title="FinSight AI API",
    description="LLM-Powered Financial Analysis & Anomaly Detection Platform Backend",
    version="1.0.0",
    lifespan=lifespan,
)

allowed_origins, allow_credentials = get_cors_config()
app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=allow_credentials,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(api_router)


@app.get("/")
def read_root():
    return {
        "message": "Welcome to the FinSight AI API",
        "docs": "/docs",
        "health": "/api/health",
    }
