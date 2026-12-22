from contextlib import asynccontextmanager
import threading
import time

from dotenv import load_dotenv
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware

load_dotenv()

from api.auth import router as auth_router
from api.endpoints import router as api_router
from core.config import get_cors_config, is_using_default_jwt_secret
from database.connection import SessionLocal, init_db
from services.anomaly_service import retrain_anomaly_detector
from services.rag_service import index_transactions
from utils.data_generator import seed_database_if_empty


def _seed_and_index_background():
    db = SessionLocal()
    try:
        demo_user = seed_database_if_empty(db)
        retrain_anomaly_detector(db, user_id=demo_user.id)
        index_transactions(db, user_id=demo_user.id)
        print("Background seeding & FAISS indexing complete.")
    except Exception as exc:
        print(f"Error during startup seeding/indexing: {exc}")
    finally:
        db.close()


def run_startup_tasks():
    print("Initializing FinSight AI v2 database...")
    if is_using_default_jwt_secret():
        print("[Security Notice] Using default dev JWT_SECRET_KEY. Set JWT_SECRET_KEY in production!")
    init_db()
    # Seed & index on a daemon thread so uvicorn binds $PORT immediately on low-CPU hosts
    threading.Thread(target=_seed_and_index_background, daemon=True).start()
    print("Startup complete. FinSight AI backend is accepting requests.")


@asynccontextmanager
async def lifespan(_app: FastAPI):
    run_startup_tasks()
    yield


app = FastAPI(
    title="FinSight AI API",
    description="Multi-tenant Financial Intelligence, Anomaly Detection & Hybrid RAG Platform",
    version="2.0.0",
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


@app.middleware("http")
async def add_security_and_timing_headers(request: Request, call_next):
    start = time.perf_counter()
    response = await call_next(request)
    elapsed_ms = (time.perf_counter() - start) * 1000
    response.headers["X-Process-Time-Ms"] = f"{elapsed_ms:.1f}"
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    return response


app.include_router(auth_router)
app.include_router(api_router)


@app.get("/")
def read_root():
    return {
        "name": "FinSight AI API",
        "version": "2.0.0",
        "docs": "/docs",
        "health": "/api/health",
    }
