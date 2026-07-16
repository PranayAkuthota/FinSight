import os
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from dotenv import load_dotenv

# Load env variables
load_dotenv()

# Local imports
from database.connection import init_db, SessionLocal
from utils.data_generator import seed_database_if_empty
from services.anomaly_service import retrain_anomaly_detector
from services.rag_service import index_transactions
from api.endpoints import router as api_router

app = FastAPI(
    title="FinSight AI API",
    description="LLM-Powered Financial Analysis & Anomaly Detection Platform Backend",
    version="1.0.0"
)

# CORS configuration
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Allow all hosts in dev mode; configure strictly in prod
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register API Router
app.include_router(api_router)

@app.on_event("startup")
def startup_event():
    print("Initializing FinSight database and engines...")
    # Initialize SQL database structure
    init_db()
    
    # Run seeding if empty
    db = SessionLocal()
    try:
        # Check if DB has transactions, seed 1000 if not
        seed_database_if_empty(db)
        
        # Trigger initial anomaly training to flag normal/abnormal transactions
        retrain_anomaly_detector(db)
        
        # Build FAISS vector database representation for semantic queries
        index_transactions(db)
    except Exception as e:
        print(f"Error during startup seeder/indexing: {str(e)}")
    finally:
        db.close()
    print("Startup sequence complete. FinSight backend is online.")

@app.get("/")
def read_root():
    return {
        "message": "Welcome to the FinSight AI API",
        "docs": "/docs",
        "health": "/api/health"
    }
