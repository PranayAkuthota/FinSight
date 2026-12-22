import csv
from datetime import date as DateType
from io import StringIO
import math
import os
from typing import List, Optional
import uuid

from fastapi import APIRouter, BackgroundTasks, Depends, File, HTTPException, Query, UploadFile
from fastapi.responses import StreamingResponse
import pandas as pd
from sqlalchemy import asc, desc, or_, text
from sqlalchemy.orm import Session

from core.config import get_llm_model_name, is_llm_configured
from core.security import get_current_user
from database.connection import SessionLocal, get_db, is_sqlite_url, DATABASE_URL
from models.budget import Budget
from models.transaction import Transaction
from models.user import User
from schemas.budget import BudgetCreate, BudgetItemResponse, BudgetSummaryResponse, BudgetUpdate
from schemas.transaction import (
    AnalyticsResponse,
    AnomalyReviewRequest,
    ChatRequest,
    ChatResponse,
    HealthResponse,
    PaginatedTransactionsResponse,
    TransactionCreate,
    TransactionMetaResponse,
    TransactionResponse,
    TransactionUpdate,
)
from services.analytics_service import compute_analytics
from services.anomaly_service import retrain_anomaly_detector
from services.rag_service import get_faiss_index, index_transactions, query_rag

router = APIRouter(prefix="/api")

MAX_UPLOAD_BYTES = 5 * 1024 * 1024  # 5 MB
MAX_PAGE_SIZE = 100
DEFAULT_CATEGORIES = [
    "Salary",
    "Rent",
    "Groceries",
    "Restaurants",
    "Utilities",
    "Subscriptions",
    "Medical",
    "Travel",
    "Shopping",
]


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


def _safe_csv_cell(value: object) -> str:
    text_val = "" if value is None else str(value)
    if text_val and text_val[0] in ("=", "+", "-", "@", "\t", "\r"):
        return f"'{text_val}"
    return text_val


def _fetch_existing_transaction_ids(db: Session, user_id: int, candidate_ids: List[str]) -> set:
    existing = set()
    chunk_size = 500
    for idx in range(0, len(candidate_ids), chunk_size):
        chunk = candidate_ids[idx : idx + chunk_size]
        rows = (
            db.query(Transaction.transaction_id)
            .filter(Transaction.user_id == user_id, Transaction.transaction_id.in_(chunk))
            .all()
        )
        existing.update(row[0] for row in rows)
    return existing


def _reindex_user_in_background(user_id: int) -> None:
    db = SessionLocal()
    try:
        index_transactions(db, user_id=user_id)
    except Exception as exc:
        print(f"[Background Reindex] Skipped/failed for user_id={user_id}: {exc}")
    finally:
        db.close()


def _apply_transaction_filters(
    query,
    search: Optional[str] = None,
    category: Optional[str] = None,
    merchant: Optional[str] = None,
    tx_type: Optional[str] = None,
    date_from: Optional[DateType] = None,
    date_to: Optional[DateType] = None,
):
    if category and category.strip():
        query = query.filter(Transaction.category.ilike(category.strip()))
    if merchant and merchant.strip():
        query = query.filter(Transaction.merchant.ilike(f"%{merchant.strip()}%"))
    if search and search.strip():
        term = f"%{search.strip()}%"
        query = query.filter(
            or_(
                Transaction.merchant.ilike(term),
                Transaction.category.ilike(term),
                Transaction.description.ilike(term),
                Transaction.transaction_id.ilike(term),
            )
        )
    if tx_type:
        t_low = tx_type.strip().lower()
        if t_low == "expense":
            query = query.filter(Transaction.amount < 0)
        elif t_low == "income":
            query = query.filter(Transaction.amount > 0)
        elif t_low == "anomaly":
            query = query.filter(Transaction.is_anomaly == True)
    if date_from:
        query = query.filter(Transaction.date >= date_from)
    if date_to:
        query = query.filter(Transaction.date <= date_to)
    return query


@router.get("/health", response_model=HealthResponse, tags=["System"])
def health_check(db: Session = Depends(get_db)):
    db_status = "connected"
    dialect = "sqlite" if is_sqlite_url(DATABASE_URL) else "postgresql"
    try:
        db.execute(text("SELECT 1"))
        if db.bind is not None:
            dialect = db.bind.dialect.name
    except Exception as exc:
        db_status = f"error: {exc}"

    faiss_dir = os.path.join(os.path.dirname(os.path.dirname(__file__)), "faiss_index_store")
    has_index = bool(get_faiss_index(None)) or (
        os.path.isdir(faiss_dir) and any(os.scandir(faiss_dir))
    )
    faiss_status = "indexed_and_ready" if has_index else "not_indexed"

    llm_ok = is_llm_configured()
    return HealthResponse(
        status="ok" if db_status == "connected" else "degraded",
        database=db_status,
        database_dialect=dialect,
        faiss_status=faiss_status,
        llm_configured=llm_ok,
        llm_model=get_llm_model_name(),
        auth_enabled=True,
        version="2.0.0",
    )


@router.post("/upload", tags=["Transactions"])
async def upload_csv(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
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
            row_num = int(idx) + 2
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
                    "user_id": current_user.id,
                    "transaction_id": txn_id,
                    "date": date_val,
                    "merchant": merchant,
                    "category": category,
                    "amount": amount_val,
                    "balance": balance_val,
                    "description": desc,
                    "anomaly_status": "pending",
                }
            )

        existing_ids = _fetch_existing_transaction_ids(db, current_user.id, candidate_ids) if candidate_ids else set()

        inserted_count = 0
        for row_data in parsed_rows:
            if row_data["transaction_id"] in existing_ids:
                duplicate_count += 1
                continue
            db.add(Transaction(**row_data))
            inserted_count += 1

        db.commit()

        anomalies_flagged = 0
        if inserted_count > 0:
            anomalies_flagged = retrain_anomaly_detector(db, user_id=current_user.id)
            background_tasks.add_task(_reindex_user_in_background, current_user.id)

        return {
            "status": "success",
            "message": f"Imported {inserted_count} transaction(s), skipped {duplicate_count} duplicate(s).",
            "imported": inserted_count,
            "skipped": duplicate_count,
            "anomalies_flagged": anomalies_flagged,
        }
    except HTTPException:
        db.rollback()
        raise
    except Exception as exc:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Failed to process CSV file: {exc}")


@router.get("/transactions/meta", response_model=TransactionMetaResponse, tags=["Transactions"])
def get_transactions_meta(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    rows = db.query(Transaction).filter(Transaction.user_id == current_user.id).all()
    if not rows:
        return TransactionMetaResponse(
            categories=DEFAULT_CATEGORIES,
            merchants=[],
            min_date=None,
            max_date=None,
            total_transactions=0,
        )
    categories = sorted(set(DEFAULT_CATEGORIES) | {r.category for r in rows})
    merchants = sorted({r.merchant for r in rows})
    dates = [r.date for r in rows]
    return TransactionMetaResponse(
        categories=categories,
        merchants=merchants,
        min_date=min(dates).isoformat(),
        max_date=max(dates).isoformat(),
        total_transactions=len(rows),
    )


@router.get("/transactions/export", tags=["Transactions"])
def export_transactions_csv(
    search: Optional[str] = None,
    category: Optional[str] = None,
    merchant: Optional[str] = None,
    tx_type: Optional[str] = None,
    date_from: Optional[DateType] = None,
    date_to: Optional[DateType] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    query = db.query(Transaction).filter(Transaction.user_id == current_user.id)
    query = _apply_transaction_filters(query, search, category, merchant, tx_type, date_from, date_to)
    rows = query.order_by(Transaction.date.desc(), Transaction.id.desc()).all()

    buffer = StringIO()
    writer = csv.writer(buffer)
    writer.writerow(
        [
            "date",
            "transaction_id",
            "merchant",
            "category",
            "amount",
            "balance",
            "description",
            "is_anomaly",
            "anomaly_score",
            "anomaly_status",
        ]
    )
    for tx in rows:
        writer.writerow(
            [
                tx.date.isoformat(),
                _safe_csv_cell(tx.transaction_id),
                _safe_csv_cell(tx.merchant),
                _safe_csv_cell(tx.category),
                f"{tx.amount:.2f}",
                f"{tx.balance:.2f}",
                _safe_csv_cell(tx.description or ""),
                "true" if tx.is_anomaly else "false",
                f"{tx.anomaly_score:.4f}",
                tx.anomaly_status or "pending",
            ]
        )

    buffer.seek(0)
    return StreamingResponse(
        iter([buffer.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": 'attachment; filename="finsight_transactions_export.csv"'},
    )


@router.get("/transactions", response_model=PaginatedTransactionsResponse, tags=["Transactions"])
def get_transactions(
    page: int = 1,
    page_size: int = 25,
    search: Optional[str] = None,
    category: Optional[str] = None,
    merchant: Optional[str] = None,
    tx_type: Optional[str] = None,
    date_from: Optional[DateType] = None,
    date_to: Optional[DateType] = None,
    sort_by: str = Query(default="date", pattern="^(date|amount|merchant|category|anomaly_score)$"),
    sort_dir: str = Query(default="desc", pattern="^(asc|desc)$"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    safe_page = max(1, page)
    safe_page_size = max(1, min(MAX_PAGE_SIZE, page_size))

    query = db.query(Transaction).filter(Transaction.user_id == current_user.id)
    query = _apply_transaction_filters(query, search, category, merchant, tx_type, date_from, date_to)

    total = query.count()
    total_pages = max(1, math.ceil(total / safe_page_size)) if total > 0 else 1

    sort_col_map = {
        "date": Transaction.date,
        "amount": Transaction.amount,
        "merchant": Transaction.merchant,
        "category": Transaction.category,
        "anomaly_score": Transaction.anomaly_score,
    }
    sort_col = sort_col_map.get(sort_by, Transaction.date)
    order_fn = asc if sort_dir == "asc" else desc

    items = (
        query.order_by(order_fn(sort_col), desc(Transaction.id))
        .offset((safe_page - 1) * safe_page_size)
        .limit(safe_page_size)
        .all()
    )

    return PaginatedTransactionsResponse(
        items=[TransactionResponse.model_validate(item) for item in items],
        total=total,
        page=safe_page,
        page_size=safe_page_size,
        total_pages=total_pages,
    )


@router.post("/transactions", response_model=TransactionResponse, status_code=201, tags=["Transactions"])
def create_transaction(
    payload: TransactionCreate,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if not math.isfinite(payload.amount):
        raise HTTPException(status_code=400, detail="Amount must be a finite number.")

    tx_id = (payload.transaction_id or "").strip() or f"TXN-MAN-{uuid.uuid4().hex[:8].upper()}"
    duplicate = (
        db.query(Transaction)
        .filter(Transaction.user_id == current_user.id, Transaction.transaction_id == tx_id)
        .first()
    )
    if duplicate:
        raise HTTPException(status_code=409, detail=f"Transaction ID '{tx_id}' already exists.")

    balance = payload.balance
    if balance is None:
        latest = (
            db.query(Transaction)
            .filter(Transaction.user_id == current_user.id)
            .order_by(Transaction.date.desc(), Transaction.id.desc())
            .first()
        )
        balance = round((latest.balance if latest else 0.0) + payload.amount, 2)

    tx = Transaction(
        user_id=current_user.id,
        transaction_id=tx_id,
        date=payload.date,
        merchant=payload.merchant.strip(),
        category=payload.category.strip(),
        amount=round(payload.amount, 2),
        balance=round(balance, 2),
        description=(payload.description or "").strip() or f"Transaction at {payload.merchant.strip()}",
        anomaly_status="pending",
    )
    db.add(tx)
    db.commit()
    db.refresh(tx)

    retrain_anomaly_detector(db, user_id=current_user.id)
    db.refresh(tx)
    background_tasks.add_task(_reindex_user_in_background, current_user.id)
    return TransactionResponse.model_validate(tx)


@router.patch("/transactions/{tx_pk}", response_model=TransactionResponse, tags=["Transactions"])
def update_transaction(
    tx_pk: int,
    payload: TransactionUpdate,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    tx = (
        db.query(Transaction)
        .filter(Transaction.id == tx_pk, Transaction.user_id == current_user.id)
        .first()
    )
    if not tx:
        raise HTTPException(status_code=404, detail="Transaction not found.")

    update_data = payload.model_dump(exclude_unset=True)
    if "amount" in update_data and not math.isfinite(update_data["amount"]):
        raise HTTPException(status_code=400, detail="Amount must be a finite number.")

    for key, value in update_data.items():
        if isinstance(value, str):
            value = value.strip()
        setattr(tx, key, value)

    db.commit()
    db.refresh(tx)
    retrain_anomaly_detector(db, user_id=current_user.id)
    db.refresh(tx)
    background_tasks.add_task(_reindex_user_in_background, current_user.id)
    return TransactionResponse.model_validate(tx)


@router.delete("/transactions/{tx_pk}", tags=["Transactions"])
def delete_transaction(
    tx_pk: int,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    tx = (
        db.query(Transaction)
        .filter(Transaction.id == tx_pk, Transaction.user_id == current_user.id)
        .first()
    )
    if not tx:
        raise HTTPException(status_code=404, detail="Transaction not found.")

    db.delete(tx)
    db.commit()
    retrain_anomaly_detector(db, user_id=current_user.id)
    background_tasks.add_task(_reindex_user_in_background, current_user.id)
    return {"status": "deleted", "id": tx_pk}


@router.get("/anomalies", response_model=List[TransactionResponse], tags=["Anomalies"])
def get_anomalies(
    status: Optional[str] = Query(default=None, pattern="^(pending|confirmed|dismissed)$"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    query = db.query(Transaction).filter(
        Transaction.user_id == current_user.id,
        Transaction.is_anomaly == True,
    )
    if status:
        query = query.filter(Transaction.anomaly_status == status)
    return query.order_by(Transaction.anomaly_score.desc()).all()


@router.patch("/anomalies/{tx_pk}/review", response_model=TransactionResponse, tags=["Anomalies"])
def review_anomaly(
    tx_pk: int,
    payload: AnomalyReviewRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    tx = (
        db.query(Transaction)
        .filter(Transaction.id == tx_pk, Transaction.user_id == current_user.id)
        .first()
    )
    if not tx:
        raise HTTPException(status_code=404, detail="Anomaly transaction not found.")
    tx.anomaly_status = payload.status
    if payload.review_note is not None:
        tx.review_note = payload.review_note.strip() or None
    db.commit()
    db.refresh(tx)
    return TransactionResponse.model_validate(tx)


@router.get("/analytics", response_model=AnalyticsResponse, tags=["Analytics"])
def get_analytics(
    timeframe: str = Query(default="all", pattern="^(3m|6m|12m|all)$"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return compute_analytics(db, user_id=current_user.id, timeframe=timeframe)


@router.get("/budgets", response_model=BudgetSummaryResponse, tags=["Budgets"])
def get_budgets(
    month: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    all_tx = db.query(Transaction).filter(Transaction.user_id == current_user.id).all()
    available_months = sorted({tx.date.strftime("%Y-%m") for tx in all_tx}, reverse=True)
    selected_month = month if (month and month in available_months) else (
        available_months[0] if available_months else DateType.today().strftime("%Y-%m")
    )

    budgets = (
        db.query(Budget)
        .filter(Budget.user_id == current_user.id)
        .order_by(Budget.category.asc())
        .all()
    )

    month_spend_by_cat: dict = {}
    for tx in all_tx:
        if tx.amount < 0 and tx.date.strftime("%Y-%m") == selected_month:
            key = tx.category.lower()
            month_spend_by_cat[key] = month_spend_by_cat.get(key, 0.0) + abs(tx.amount)

    items: List[BudgetItemResponse] = []
    total_budgeted = 0.0
    total_spent = 0.0
    top_overspent = None
    top_over_pct = 0.0

    for b in budgets:
        spent = round(month_spend_by_cat.get(b.category.lower(), 0.0), 2)
        remaining = round(b.monthly_limit - spent, 2)
        util = round((spent / b.monthly_limit) * 100, 1) if b.monthly_limit > 0 else 0.0
        status = "exceeded" if util > 100 else ("warning" if util >= 80 else "on_track")
        if util > 100 and util > top_over_pct:
            top_over_pct = util
            top_overspent = b.category

        total_budgeted += b.monthly_limit
        total_spent += spent
        items.append(
            BudgetItemResponse(
                id=b.id,
                category=b.category,
                monthly_limit=round(b.monthly_limit, 2),
                spent=spent,
                remaining=remaining,
                utilization_pct=util,
                status=status,
            )
        )

    existing_cats = {b.category.lower() for b in budgets}
    all_cats = sorted(set(DEFAULT_CATEGORIES) | {tx.category for tx in all_tx if tx.amount < 0})
    suggested = [c for c in all_cats if c.lower() not in existing_cats and c.lower() != "salary"]
    overall_util = round((total_spent / total_budgeted) * 100, 1) if total_budgeted > 0 else 0.0

    return BudgetSummaryResponse(
        month=selected_month,
        total_budgeted=round(total_budgeted, 2),
        total_spent=round(total_spent, 2),
        overall_utilization_pct=overall_util,
        items=items,
        available_months=available_months or [selected_month],
        suggested_categories=suggested,
        top_overspent=top_overspent,
    )


@router.post("/budgets", response_model=BudgetItemResponse, status_code=201, tags=["Budgets"])
def create_budget(
    payload: BudgetCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    cat = payload.category.strip()
    existing = (
        db.query(Budget)
        .filter(Budget.user_id == current_user.id, Budget.category.ilike(cat))
        .first()
    )
    if existing:
        existing.monthly_limit = round(payload.monthly_limit, 2)
        db.commit()
        db.refresh(existing)
        target = existing
    else:
        target = Budget(user_id=current_user.id, category=cat, monthly_limit=round(payload.monthly_limit, 2))
        db.add(target)
        db.commit()
        db.refresh(target)

    return BudgetItemResponse(
        id=target.id,
        category=target.category,
        monthly_limit=target.monthly_limit,
        spent=0.0,
        remaining=target.monthly_limit,
        utilization_pct=0.0,
        status="on_track",
    )


@router.put("/budgets/{budget_id}", response_model=BudgetItemResponse, tags=["Budgets"])
def update_budget(
    budget_id: int,
    payload: BudgetUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    budget = (
        db.query(Budget)
        .filter(Budget.id == budget_id, Budget.user_id == current_user.id)
        .first()
    )
    if not budget:
        raise HTTPException(status_code=404, detail="Budget not found.")
    budget.monthly_limit = round(payload.monthly_limit, 2)
    db.commit()
    db.refresh(budget)
    return BudgetItemResponse(
        id=budget.id,
        category=budget.category,
        monthly_limit=budget.monthly_limit,
        spent=0.0,
        remaining=budget.monthly_limit,
        utilization_pct=0.0,
        status="on_track",
    )


@router.delete("/budgets/{budget_id}", tags=["Budgets"])
def delete_budget(
    budget_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    budget = (
        db.query(Budget)
        .filter(Budget.id == budget_id, Budget.user_id == current_user.id)
        .first()
    )
    if not budget:
        raise HTTPException(status_code=404, detail="Budget not found.")
    db.delete(budget)
    db.commit()
    return {"status": "deleted", "id": budget_id}


@router.post("/chat", response_model=ChatResponse, tags=["AI Copilot"])
def chat_query(
    request: ChatRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if not request.question.strip():
        raise HTTPException(status_code=400, detail="Question cannot be empty.")
    try:
        res = query_rag(request.question.strip(), db, user_id=current_user.id)
        return ChatResponse(**res)
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"RAG query execution failed: {exc}")
