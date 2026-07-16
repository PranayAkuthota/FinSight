from fastapi import APIRouter, Depends, UploadFile, File, HTTPException, status
from sqlalchemy.orm import Session
from sqlalchemy import func
from io import StringIO
import pandas as pd
from typing import List, Optional
from datetime import datetime

# Local imports
from database.connection import get_db
from models.transaction import Transaction
from schemas.transaction import (
    TransactionResponse, ChatRequest, ChatResponse, AnalyticsResponse,
    KPIStats, SpendTrend, CategorySpend, MerchantSpend, HealthResponse
)
from services.anomaly_service import retrain_anomaly_detector
from services.rag_service import query_rag, index_transactions, get_faiss_index
import os

router = APIRouter(prefix="/api")

@router.get("/health", response_model=HealthResponse)
def health_check(db: Session = Depends(get_db)):
    db_status = "connected"
    try:
        db.execute(func.now())
    except Exception as e:
        db_status = f"error: {str(e)}"
        
    faiss_status = "not_indexed"
    index = get_faiss_index()
    if index:
        faiss_status = "indexed_and_ready"
        
    openai_key = os.getenv("OPENAI_API_KEY")
    llm_configured = bool(openai_key and openai_key.strip())
    llm_model = os.getenv("MODEL_NAME", "gpt-4o-mini") if llm_configured else "local-mock-fallback"
    
    return HealthResponse(
        status="ok",
        database=db_status,
        faiss_status=faiss_status,
        llm_configured=llm_configured,
        llm_model=llm_model
    )

@router.post("/upload")
async def upload_csv(file: UploadFile = File(...), db: Session = Depends(get_db)):
    if not file.filename.endswith('.csv'):
        raise HTTPException(status_code=400, detail="Only CSV files are allowed.")
        
    try:
        contents = await file.read()
        csv_data = contents.decode("utf-8")
        df = pd.read_csv(StringIO(csv_data))
        
        # Standardize columns (lowercase, remove spaces and dashes)
        df.columns = [col.lower().strip().replace(' ', '_').replace('-', '_') for col in df.columns]
        
        # Verify required columns
        required_cols = {"date", "transaction_id", "merchant", "category", "amount", "balance"}
        missing_cols = required_cols - set(df.columns)
        if missing_cols:
            raise HTTPException(
                status_code=400, 
                detail=f"Missing required columns in CSV: {', '.join(missing_cols)}"
            )
            
        inserted_count = 0
        duplicate_count = 0
        
        # Insert records into DB
        for _, row in df.iterrows():
            # Check for existing transaction_id to avoid duplication
            txn_id = str(row["transaction_id"])
            existing = db.query(Transaction).filter(Transaction.transaction_id == txn_id).first()
            if existing:
                duplicate_count += 1
                continue
                
            # Parse Date
            try:
                date_val = pd.to_datetime(row["date"]).date()
            except Exception:
                # Fallback if date format is odd
                date_val = datetime.strptime(str(row["date"]), "%Y-%m-%d").date()
                
            desc = str(row["description"]) if "description" in df.columns and not pd.isna(row["description"]) else f"Transaction at {row['merchant']}"
            
            db_txn = Transaction(
                transaction_id=txn_id,
                date=date_val,
                merchant=str(row["merchant"]),
                category=str(row["category"]),
                amount=float(row["amount"]),
                balance=float(row["balance"]),
                description=desc
            )
            db.add(db_txn)
            inserted_count += 1
            
        db.commit()
        
        # Retrain Anomaly detector & FAISS Index if items were uploaded
        if inserted_count > 0:
            print("New data uploaded. Re-running Anomaly Detection and Vector Indexing...")
            retrain_anomaly_detector(db)
            index_transactions(db)
            
        return {
            "status": "success",
            "message": f"CSV uploaded successfully. {inserted_count} transactions imported, {duplicate_count} skipped duplicates.",
            "imported": inserted_count,
            "skipped": duplicate_count
        }
        
    except HTTPException as he:
        raise he
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Failed to process CSV file: {str(e)}")

@router.post("/chat", response_model=ChatResponse)
def chat_query(request: ChatRequest, db: Session = Depends(get_db)):
    if not request.question.strip():
        raise HTTPException(status_code=400, detail="Question cannot be empty.")
    try:
        res = query_rag(request.question, db)
        return ChatResponse(**res)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"RAG query execution failed: {str(e)}")

@router.get("/transactions", response_model=List[TransactionResponse])
def get_transactions(
    page: int = 1,
    page_size: int = 50,
    category: Optional[str] = None,
    merchant: Optional[str] = None,
    db: Session = Depends(get_db)
):
    query = db.query(Transaction)
    
    if category:
        query = query.filter(Transaction.category.ilike(category))
    if merchant:
        query = query.filter(Transaction.merchant.ilike(merchant))
        
    # Sort by date descending, then ID descending
    query = query.order_by(Transaction.date.desc(), Transaction.id.desc())
    
    offset = (page - 1) * page_size
    return query.offset(offset).limit(page_size).all()

@router.get("/anomalies", response_model=List[TransactionResponse])
def get_anomalies(db: Session = Depends(get_db)):
    # Returns flagged anomalies sorted by anomaly score descending (most severe first)
    return db.query(Transaction).filter(Transaction.is_anomaly == True).order_by(Transaction.anomaly_score.desc()).all()

@router.get("/analytics", response_model=AnalyticsResponse)
def get_analytics(db: Session = Depends(get_db)):
    tx_list = db.query(Transaction).all()
    if not tx_list:
        return AnalyticsResponse(
            kpis=KPIStats(total_transactions=0, total_spending=0.0, average_spending=0.0, anomalies_count=0),
            monthly_spending=[],
            category_distribution=[],
            top_merchants=[]
        )
        
    # Calculate KPIs
    expenses = [tx.amount for tx in tx_list if tx.amount < 0]
    total_spending = abs(sum(expenses))
    avg_spending = total_spending / len(expenses) if expenses else 0.0
    anomalies_count = db.query(Transaction).filter(Transaction.is_anomaly == True).count()
    
    kpis = KPIStats(
        total_transactions=len(tx_list),
        total_spending=round(total_spending, 2),
        average_spending=round(avg_spending, 2),
        anomalies_count=anomalies_count
    )
    
    # 1. Monthly Spending (Cash Flow)
    df = pd.DataFrame([{
        "date": tx.date,
        "amount": tx.amount,
        "is_expense": tx.amount < 0
    } for tx in tx_list])
    
    df["month"] = pd.to_datetime(df["date"]).dt.strftime("%Y-%m")
    
    # Group by month and calculate spending (expenses) and income (deposits)
    monthly_data = []
    for month, group in df.groupby("month"):
        spending_val = abs(group[group["amount"] < 0]["amount"].sum())
        income_val = group[group["amount"] > 0]["amount"].sum()
        monthly_data.append(SpendTrend(
            month=month,
            spending=round(float(spending_val), 2),
            income=round(float(income_val), 2)
        ))
    monthly_data = sorted(monthly_data, key=lambda x: x.month)
    
    # 2. Category Distribution (Expenses only)
    expense_txs = [tx for tx in tx_list if tx.amount < 0]
    category_totals = {}
    for tx in expense_txs:
        category_totals[tx.category] = category_totals.get(tx.category, 0.0) + abs(tx.amount)
        
    total_expense = sum(category_totals.values())
    category_dist = []
    for cat, amt in category_totals.items():
        pct = (amt / total_expense * 100) if total_expense > 0 else 0.0
        category_dist.append(CategorySpend(
            category=cat,
            amount=round(amt, 2),
            percentage=round(pct, 1)
        ))
    # Sort by amount descending
    category_dist = sorted(category_dist, key=lambda x: x.amount, reverse=True)
    
    # 3. Top Merchants (Expenses only)
    merchant_totals = {}
    for tx in expense_txs:
        merchant_totals[tx.merchant] = merchant_totals.get(tx.merchant, 0.0) + abs(tx.amount)
        
    merchant_list = [MerchantSpend(merchant=m, amount=round(a, 2)) for m, a in merchant_totals.items()]
    top_merchants = sorted(merchant_list, key=lambda x: x.amount, reverse=True)[:5]
    
    return AnalyticsResponse(
        kpis=kpis,
        monthly_spending=monthly_data,
        category_distribution=category_dist,
        top_merchants=top_merchants
    )
