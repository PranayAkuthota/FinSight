from datetime import datetime
from io import StringIO
import math
import os
from typing import List, Optional

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
import pandas as pd
from sqlalchemy import text
from sqlalchemy.orm import Session

from database.connection import get_db
from models.transaction import Transaction
from schemas.transaction import (
    AnalyticsResponse,
    CategorySpend,
    ChatRequest,
    ChatResponse,
    HealthResponse,
    KPIStats,
    MerchantSpend,
    SpendTrend,
    TransactionResponse,
)
from services.anomaly_service import retrain_anomaly_detector
from services.rag_service import get_faiss_index, index_transactions, query_rag

router = APIRouter(prefix="/api")

MAX_UPLOAD_BYTES = 5 * 1024 * 1024  # 5 MB
MAX_PAGE_SIZE = 100


def _is_missing(value) -> bool:
    return value is None or (isinstance(value, float) and math.isnan(value)) or pd.isna(value)


def _parse_finite_float(value, field_name: str, row_num: int) -> float:
    if _is_missing(value):
        raise HTTPException(status_code=400, detail=f"Row {row_num}: '{field_name}' is required.")
    try:
        parsed = float(value)
    except (TypeError, ValueError):
        raise HTTPException(status_code=400, detail=f"Row {row_num}: invalid numeric '{field_name}' ({value}).")
    if not math.isfinite(parsed):
        raise HTTPException(status_code=400, detail=f"Row {row_num}: '{field_name}' must be a finite number.")
    return parsed


def _parse_date(value, row_num: int):
    if _is_missing(value) or not str(value).strip():
        raise HTTPException(status_code=400, detail=f"Row {row_num}: 'date' is required.")
    try:
        parsed = pd.to_datetime(str(value).strip(), errors="raise")
        return parsed.date()
    except Exception:
        raise HTTPException(status_code=400, detail=f"Row {row_num}: invalid date '{value}'.")


def _fetch_existing_transaction_ids(db: Session, candidate_ids: List[str]) -> set:
    existing = set()
    chunk_size = 500
    for idx in range(0, len(candidate_ids), chunk_size):
        chunk = candidate_ids[idx : idx + chunk_size]
        rows = (
            db.query(Transaction.transaction_id)
            .filter(Transaction.transaction_id.in_(chunk))
            .all()
        )
        existing.update(row[0] for row in rows)
    return existing


@router.get("/health", response_model=HealthResponse)
def health_check(db: Session = Depends(get_db)):
    db_status = "connected"
    try:
        db.execute(text("SELECT 1"))
    except Exception as exc:
        db_status = f"error: {exc}"

    faiss_status = "not_indexed"
    index = get_faiss_index()
    if index:
        faiss_status = "indexed_and_ready"

    openai_key = (os.getenv("OPENAI_API_KEY") or "").strip()
    llm_configured = bool(openai_key and openai_key != "your-api-key-here")
    llm_model = os.getenv("MODEL_NAME", "gpt-4o-mini") if llm_configured else "local-mock-fallback"

    return HealthResponse(
        status="ok",
        database=db_status,
        faiss_status=faiss_status,
        llm_configured=llm_configured,
        llm_model=llm_model,
    )


@router.post("/upload")
async def upload_csv(file: UploadFile = File(...), db: Session = Depends(get_db)):
    filename = file.filename or ""
    if not filename.lower().endswith(".csv"):
        raise HTTPException(status_code=400, detail="Only CSV files are allowed.")

    contents = await file.read()
    if len(contents) == 0:
        raise HTTPException(status_code=400, detail="Uploaded CSV file is empty.")
    if len(contents) > MAX_UPLOAD_BYTES:
        raise HTTPException(
            status_code=413,
            detail=f"CSV file exceeds maximum allowed size of {MAX_UPLOAD_BYTES // (1024 * 1024)} MB.",
        )

    try:
        csv_data = contents.decode("utf-8-sig")
    except UnicodeDecodeError:
        raise HTTPException(status_code=400, detail="CSV file must be valid UTF-8 text.")

    try:
        df = pd.read_csv(StringIO(csv_data))
    except (pd.errors.EmptyDataError, pd.errors.ParserError) as exc:
        raise HTTPException(status_code=400, detail=f"Invalid CSV format: {exc}")

    if df.empty:
        raise HTTPException(status_code=400, detail="CSV contains headers but no transaction rows.")

    df.columns = [col.lower().strip().replace(" ", "_").replace("-", "_") for col in df.columns]

    required_cols = {"date", "transaction_id", "merchant", "category", "amount", "balance"}
    missing_cols = sorted(required_cols - set(df.columns))
    if missing_cols:
        raise HTTPException(
            status_code=400,
            detail=f"Missing required columns in CSV: {', '.join(missing_cols)}",
        )

    try:
        parsed_rows = []
        candidate_ids = []
        seen_in_csv = set()
        duplicate_count = 0

        for idx, row in df.iterrows():
            row_num = int(idx) + 2  # 1-based header + 1-based row
            raw_txn_id = row["transaction_id"]
            if _is_missing(raw_txn_id) or not str(raw_txn_id).strip():
                raise HTTPException(status_code=400, detail=f"Row {row_num}: 'transaction_id' is required.")

            txn_id = str(raw_txn_id).strip()
            if txn_id in seen_in_csv:
                duplicate_count += 1
                continue

            raw_merchant = row["merchant"]
            raw_category = row["category"]
            if _is_missing(raw_merchant) or not str(raw_merchant).strip():
                raise HTTPException(status_code=400, detail=f"Row {row_num}: 'merchant' is required.")
            if _is_missing(raw_category) or not str(raw_category).strip():
                raise HTTPException(status_code=400, detail=f"Row {row_num}: 'category' is required.")

            merchant = str(raw_merchant).strip()
            category = str(raw_category).strip()
            date_val = _parse_date(row["date"], row_num)
            amount_val = _parse_finite_float(row["amount"], "amount", row_num)
            balance_val = _parse_finite_float(row["balance"], "balance", row_num)

            desc = (
                str(row["description"]).strip()
                if "description" in df.columns and not _is_missing(row["description"])
                else f"Transaction at {merchant}"
            )

            seen_in_csv.add(txn_id)
            candidate_ids.append(txn_id)
            parsed_rows.append(
                {
                    "transaction_id": txn_id,
                    "date": date_val,
                    "merchant": merchant,
                    "category": category,
                    "amount": amount_val,
                    "balance": balance_val,
                    "description": desc,
                }
            )

        existing_ids = _fetch_existing_transaction_ids(db, candidate_ids) if candidate_ids else set()

        inserted_count = 0
        for row_data in parsed_rows:
            if row_data["transaction_id"] in existing_ids:
                duplicate_count += 1
                continue
            db.add(Transaction(**row_data))
            inserted_count += 1

        db.commit()

        if inserted_count > 0:
            print("New data uploaded. Re-running Anomaly Detection and Vector Indexing...")
            retrain_anomaly_detector(db)
            index_transactions(db)

        return {
            "status": "success",
            "message": f"CSV uploaded successfully. {inserted_count} transactions imported, {duplicate_count} skipped duplicates.",
            "imported": inserted_count,
            "skipped": duplicate_count,
        }
    except HTTPException:
        db.rollback()
        raise
    except Exception as exc:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Failed to process CSV file: {exc}")


@router.post("/chat", response_model=ChatResponse)
def chat_query(request: ChatRequest, db: Session = Depends(get_db)):
    if not request.question.strip():
        raise HTTPException(status_code=400, detail="Question cannot be empty.")
    try:
        res = query_rag(request.question, db)
        return ChatResponse(**res)
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"RAG query execution failed: {exc}")


@router.get("/transactions", response_model=List[TransactionResponse])
def get_transactions(
    page: int = 1,
    page_size: int = 50,
    category: Optional[str] = None,
    merchant: Optional[str] = None,
    db: Session = Depends(get_db),
):
    safe_page = max(1, page)
    safe_page_size = max(1, min(MAX_PAGE_SIZE, page_size))

    query = db.query(Transaction)

    if category:
        query = query.filter(Transaction.category.ilike(category))
    if merchant:
        query = query.filter(Transaction.merchant.ilike(merchant))

    query = query.order_by(Transaction.date.desc(), Transaction.id.desc())

    offset = (safe_page - 1) * safe_page_size
    return query.offset(offset).limit(safe_page_size).all()


@router.get("/anomalies", response_model=List[TransactionResponse])
def get_anomalies(db: Session = Depends(get_db)):
    return (
        db.query(Transaction)
        .filter(Transaction.is_anomaly == True)
        .order_by(Transaction.anomaly_score.desc())
        .all()
    )


@router.get("/analytics", response_model=AnalyticsResponse)
def get_analytics(db: Session = Depends(get_db)):
    tx_list = db.query(Transaction).all()
    if not tx_list:
        return AnalyticsResponse(
            kpis=KPIStats(total_transactions=0, total_spending=0.0, average_spending=0.0, anomalies_count=0),
            monthly_spending=[],
            category_distribution=[],
            top_merchants=[],
        )

    expenses = [tx.amount for tx in tx_list if tx.amount < 0]
    total_spending = abs(sum(expenses))
    avg_spending = total_spending / len(expenses) if expenses else 0.0
    anomalies_count = db.query(Transaction).filter(Transaction.is_anomaly == True).count()

    kpis = KPIStats(
        total_transactions=len(tx_list),
        total_spending=round(total_spending, 2),
        average_spending=round(avg_spending, 2),
        anomalies_count=anomalies_count,
    )

    df = pd.DataFrame(
        [{"date": tx.date, "amount": tx.amount, "is_expense": tx.amount < 0} for tx in tx_list]
    )
    df["month"] = pd.to_datetime(df["date"]).dt.strftime("%Y-%m")

    monthly_data = []
    for month, group in df.groupby("month"):
        spending_val = abs(group[group["amount"] < 0]["amount"].sum())
        income_val = group[group["amount"] > 0]["amount"].sum()
        monthly_data.append(
            SpendTrend(
                month=month,
                spending=round(float(spending_val), 2),
                income=round(float(income_val), 2),
            )
        )
    monthly_data = sorted(monthly_data, key=lambda x: x.month)

    expense_txs = [tx for tx in tx_list if tx.amount < 0]
    category_totals = {}
    for tx in expense_txs:
        category_totals[tx.category] = category_totals.get(tx.category, 0.0) + abs(tx.amount)

    total_expense = sum(category_totals.values())
    category_dist = []
    for cat, amt in category_totals.items():
        pct = (amt / total_expense * 100) if total_expense > 0 else 0.0
        category_dist.append(
            CategorySpend(
                category=cat,
                amount=round(amt, 2),
                percentage=round(pct, 1),
            )
        )
    category_dist = sorted(category_dist, key=lambda x: x.amount, reverse=True)

    merchant_totals = {}
    for tx in expense_txs:
        merchant_totals[tx.merchant] = merchant_totals.get(tx.merchant, 0.0) + abs(tx.amount)

    merchant_list = [MerchantSpend(merchant=m, amount=round(a, 2)) for m, a in merchant_totals.items()]
    top_merchants = sorted(merchant_list, key=lambda x: x.amount, reverse=True)[:5]

    return AnalyticsResponse(
        kpis=kpis,
        monthly_spending=monthly_data,
        category_distribution=category_dist,
        top_merchants=top_merchants,
    )
