from collections import defaultdict
import hashlib
import math
import os
from pathlib import Path
import re
import shutil
from typing import Any, Dict, List, Optional, Tuple

import numpy as np
from sqlalchemy.orm import Session

from core.config import (
    get_llm_model_name,
    get_openai_api_base,
    get_openai_api_key,
    is_llm_configured,
)
from models.budget import Budget
from models.transaction import Transaction
from schemas.transaction import ChatSource
from services.analytics_service import detect_recurring_expenses

# LangChain imports
from langchain_core.documents import Document
from langchain_core.embeddings import Embeddings
from langchain_core.output_parsers import StrOutputParser
from langchain_core.prompts import PromptTemplate
from langchain_openai import ChatOpenAI

try:
    from langchain_community.vectorstores import FAISS
except ImportError:  # pragma: no cover
    FAISS = None

try:
    import sentence_transformers  # noqa: F401
    from langchain_community.embeddings import HuggingFaceEmbeddings

    HAVE_HF = True
except Exception:
    HAVE_HF = False

FAISS_INDEX_PATH = str(Path(__file__).resolve().parents[1] / "faiss_index_store")
EMBEDDING_DIM = 384


class DeterministicHashEmbeddings(Embeddings):
    """
    Lightweight, zero-download semantic hashing embedder used when sentence-transformers
    isn't installed. Produces normalized 384-d token vectors so cosine/L2 search still
    ranks overlapping merchants, categories, dates, and descriptions meaningfully.
    """

    def _embed(self, text: str) -> List[float]:
        vec = np.zeros(EMBEDDING_DIM, dtype=np.float32)
        tokens = re.findall(r"[a-z0-9]+", (text or "").lower())
        if not tokens:
            return vec.tolist()
        for token in tokens:
            digest = hashlib.blake2b(token.encode("utf-8"), digest_size=8).digest()
            idx = int.from_bytes(digest[:4], "little") % EMBEDDING_DIM
            sign = 1.0 if digest[4] % 2 == 0 else -1.0
            vec[idx] += sign
        norm = float(np.linalg.norm(vec))
        if norm > 0:
            vec /= norm
        return vec.tolist()

    def embed_documents(self, texts: List[str]) -> List[List[float]]:
        return [self._embed(t) for t in texts]

    def embed_query(self, text: str) -> List[float]:
        return self._embed(text)

    def __call__(self, text: str) -> List[float]:
        return self._embed(text)


def _user_index_dir(user_id: Optional[int] = None) -> str:
    if user_id is None:
        return FAISS_INDEX_PATH
    return str(Path(FAISS_INDEX_PATH) / f"user_{user_id}")


def get_embeddings_model():
    embedding_type = (os.getenv("EMBEDDING_MODEL") or "local").strip().lower()
    if embedding_type == "openai" and is_llm_configured():
        from langchain_openai import OpenAIEmbeddings

        return OpenAIEmbeddings(
            openai_api_key=get_openai_api_key(),
            openai_api_base=get_openai_api_base(),
        )
    # Only load heavy PyTorch sentence-transformers when explicitly opted in
    if embedding_type == "huggingface" and HAVE_HF:
        try:
            return HuggingFaceEmbeddings(model_name="all-MiniLM-L6-v2")
        except Exception:
            pass
    return DeterministicHashEmbeddings()


def format_transaction_as_doc(tx: Transaction) -> Document:
    date_str = tx.date.strftime("%Y-%m-%d")
    anomaly_tag = f" [ANOMALY score={tx.anomaly_score:.2f} status={tx.anomaly_status}]" if tx.is_anomaly else ""
    if tx.amount > 0:
        content = (
            f"On {date_str}, income of ${tx.amount:.2f} from {tx.merchant} "
            f"({tx.category}). Description: {tx.description or 'None'}. "
            f"Balance: ${tx.balance:.2f}. ID: {tx.transaction_id}."
        )
    else:
        content = (
            f"On {date_str}, expense of ${abs(tx.amount):.2f} at {tx.merchant} "
            f"({tx.category}). Description: {tx.description or 'None'}. "
            f"Balance: ${tx.balance:.2f}. ID: {tx.transaction_id}{anomaly_tag}."
        )

    metadata = {
        "transaction_id": tx.transaction_id,
        "date": date_str,
        "merchant": tx.merchant,
        "category": tx.category,
        "amount": float(tx.amount),
        "description": tx.description or "",
    }
    return Document(page_content=content, metadata=metadata)


def index_transactions(db: Session, user_id: Optional[int] = None) -> bool:
    """Build or rebuild the FAISS semantic index for a user's transactions."""
    if FAISS is None:
        return False

    query = db.query(Transaction)
    if user_id is not None:
        query = query.filter(Transaction.user_id == user_id)
    tx_list = query.all()

    target_dir = _user_index_dir(user_id)
    if not tx_list:
        if os.path.exists(target_dir):
            shutil.rmtree(target_dir, ignore_errors=True)
        return False

    docs = [format_transaction_as_doc(tx) for tx in tx_list]
    embeddings = get_embeddings_model()

    try:
        vector_store = FAISS.from_documents(docs, embeddings)
        os.makedirs(Path(target_dir).parent, exist_ok=True)
        if os.path.exists(target_dir):
            shutil.rmtree(target_dir, ignore_errors=True)
        vector_store.save_local(target_dir)
        return True
    except Exception as exc:
        print(f"Error building FAISS index for user={user_id}: {exc}")
        return False


def get_faiss_index(user_id: Optional[int] = None):
    if FAISS is None:
        return None
    target_dir = _user_index_dir(user_id)
    if not os.path.exists(target_dir):
        return None
    try:
        embeddings = get_embeddings_model()
        return FAISS.load_local(target_dir, embeddings, allow_dangerous_deserialization=True)
    except Exception as exc:
        print(f"Error loading FAISS index for user={user_id}: {exc}")
        return None


def _compute_structured_facts(
    question: str,
    tx_list: List[Transaction],
    budgets: List[Budget],
) -> Tuple[str, List[str]]:
    """
    Compute exact SQL/Python financial aggregations to prevent LLM math hallucinations
    and power the local deterministic hybrid engine.
    """
    if not tx_list:
        return "No transactions found for this account.", []

    expenses = [tx for tx in tx_list if tx.amount < 0]
    incomes = [tx for tx in tx_list if tx.amount > 0]
    total_spend = abs(sum(tx.amount for tx in expenses))
    total_income = sum(tx.amount for tx in incomes)
    net_cash = total_income - total_spend
    savings_rate = (net_cash / total_income * 100) if total_income > 0 else 0.0

    cat_totals: dict = defaultdict(float)
    merchant_totals: dict = defaultdict(float)
    monthly_spend: dict = defaultdict(float)
    monthly_income: dict = defaultdict(float)

    for tx in tx_list:
        month_key = tx.date.strftime("%Y-%m")
        if tx.amount < 0:
            cat_totals[tx.category] += abs(tx.amount)
            merchant_totals[tx.merchant] += abs(tx.amount)
            monthly_spend[month_key] += abs(tx.amount)
        else:
            monthly_income[month_key] += tx.amount

    sorted_cats = sorted(cat_totals.items(), key=lambda x: x[1], reverse=True)
    sorted_merchants = sorted(merchant_totals.items(), key=lambda x: x[1], reverse=True)
    sorted_months = sorted(set(monthly_spend.keys()) | set(monthly_income.keys()))
    latest_month = sorted_months[-1] if sorted_months else None
    anomalies = [tx for tx in tx_list if tx.is_anomaly]
    pending_anoms = [tx for tx in anomalies if (tx.anomaly_status or "pending") == "pending"]
    recurring, recurring_monthly = detect_recurring_expenses(tx_list)

    lines = [
        f"Dataset: {len(tx_list)} transactions ({min(t.date for t in tx_list)} to {max(t.date for t in tx_list)}).",
        f"Total Income: ${total_income:,.2f} | Total Spending: ${total_spend:,.2f} | Net Cash Flow: ${net_cash:,.2f} | Savings Rate: {savings_rate:.1f}%.",
        f"Anomalies: {len(anomalies)} total ({len(pending_anoms)} pending review).",
        f"Estimated Recurring Monthly Spend: ${recurring_monthly:,.2f} across {len(recurring)} merchants.",
    ]
    metrics = ["Income/Expense Totals", "Savings Rate"]

    if sorted_cats:
        cat_str = ", ".join(f"{c}: ${a:,.2f}" for c, a in sorted_cats[:6])
        lines.append(f"Top Categories: {cat_str}.")
        metrics.append("Category Breakdown")

    if sorted_merchants:
        mer_str = ", ".join(f"{m}: ${a:,.2f}" for m, a in sorted_merchants[:6])
        lines.append(f"Top Merchants: {mer_str}.")
        metrics.append("Merchant Ranking")

    if latest_month:
        lines.append(
            f"Latest Month ({latest_month}): Income ${monthly_income[latest_month]:,.2f}, "
            f"Spending ${monthly_spend[latest_month]:,.2f}."
        )
        metrics.append("Monthly Cash Flow")

    if budgets and latest_month:
        b_lines = []
        for b in budgets:
            spent = sum(
                abs(tx.amount)
                for tx in expenses
                if tx.category.lower() == b.category.lower() and tx.date.strftime("%Y-%m") == latest_month
            )
            pct = (spent / b.monthly_limit * 100) if b.monthly_limit > 0 else 0.0
            b_lines.append(f"{b.category}: ${spent:,.2f}/${b.monthly_limit:,.2f} ({pct:.0f}%)")
        lines.append(f"Budgets ({latest_month}): " + "; ".join(b_lines) + ".")
        metrics.append("Budget Utilization")

    if "anomaly" in question.lower() or "suspicious" in question.lower() or "unusual" in question.lower():
        metrics.append("IsolationForest Scores")

    return "\n".join(lines), metrics


def query_rag(question: str, db: Session, user_id: Optional[int] = None) -> Dict[str, Any]:
    """
    Hybrid RAG Pipeline:
    1. Load user-scoped transactions & budgets for exact aggregations (no hallucinated math).
    2. Retrieve top semantic matches from the user's FAISS index.
    3. Call OpenAI-compatible LLM if configured with a valid key; otherwise use the
       deterministic hybrid financial engine.
    """
    tx_query = db.query(Transaction)
    budget_query = db.query(Budget)
    if user_id is not None:
        tx_query = tx_query.filter(Transaction.user_id == user_id)
        budget_query = budget_query.filter(Budget.user_id == user_id)

    tx_list = tx_query.all()
    budgets = budget_query.all()

    db_vector = get_faiss_index(user_id)
    if not db_vector and tx_list:
        if index_transactions(db, user_id=user_id):
            db_vector = get_faiss_index(user_id)

    sources: List[ChatSource] = []
    context_docs: List[str] = []

    if db_vector:
        results = db_vector.similarity_search_with_score(question, k=10)
        distances = [float(score) for _, score in results if math.isfinite(float(score))]
        avg_distance = float(np.mean(distances)) if distances else 1.0
        confidence = float(round(max(0.45, min(0.97, 1.0 - (avg_distance / 2.8))), 2))

        for doc, _score in results:
            context_docs.append(doc.page_content)
            sources.append(
                ChatSource(
                    transaction_id=doc.metadata["transaction_id"],
                    date=doc.metadata["date"],
                    merchant=doc.metadata["merchant"],
                    category=doc.metadata.get("category", ""),
                    amount=doc.metadata["amount"],
                    description=doc.metadata.get("description", ""),
                )
            )
    else:
        confidence = 0.85

    structured_facts, computed_metrics = _compute_structured_facts(question, tx_list, budgets)
    context_text = "\n".join(context_docs) if context_docs else "No vector matches available."

    if is_llm_configured():
        try:
            llm = ChatOpenAI(
                model=get_llm_model_name(),
                openai_api_key=get_openai_api_key(),
                openai_api_base=get_openai_api_base(),
                temperature=0,
            )
            prompt = PromptTemplate.from_template(
                """You are FinSight AI, a concise, accurate financial analyst assistant.
Use the EXACT Computed Financial Metrics for all totals, counts, percentages, and rankings so math is 100% accurate.
Use the Retrieved Transactions for specific dates, merchants, and line-item evidence.
If the data doesn't contain the answer, say so clearly.

Computed Financial Metrics:
{facts}

Retrieved Transactions:
{context}

Question: {question}

Answer concisely using clear bullet points and **bold** key numbers:"""
            )
            chain = prompt | llm | StrOutputParser()
            answer = chain.invoke({"facts": structured_facts, "context": context_text, "question": question})
            return {
                "answer": answer,
                "sources": sources,
                "confidence_score": confidence,
                "engine": get_llm_model_name(),
                "computed_metrics": computed_metrics,
            }
        except Exception as exc:
            print(f"LLM API execution failed ({exc}). Falling back to local hybrid engine.")

    answer = execute_mock_llm(question, db, context_docs, user_id=user_id, preloaded_tx=tx_list, preloaded_budgets=budgets)
    return {
        "answer": answer,
        "sources": sources,
        "confidence_score": 0.94 if tx_list else 0.5,
        "engine": "local-hybrid-engine",
        "computed_metrics": computed_metrics,
    }


def execute_mock_llm(
    question: str,
    db: Session,
    context_docs: List[str],
    user_id: Optional[int] = None,
    preloaded_tx: Optional[List[Transaction]] = None,
    preloaded_budgets: Optional[List[Budget]] = None,
) -> str:
    """Deterministic hybrid SQL/Python analyzer for zero-API-key operation."""
    q_lower = question.lower()
    if preloaded_tx is not None:
        tx_list = preloaded_tx
    else:
        query = db.query(Transaction)
        if user_id is not None:
            query = query.filter(Transaction.user_id == user_id)
        tx_list = query.all()

    if preloaded_budgets is not None:
        budgets = preloaded_budgets
    else:
        b_query = db.query(Budget)
        if user_id is not None:
            b_query = b_query.filter(Budget.user_id == user_id)
        budgets = b_query.all()

    if not tx_list:
        return "I couldn't find any financial transactions in your account yet. Upload a CSV or add a transaction to get started."

    expenses = [tx for tx in tx_list if tx.amount < 0]
    incomes = [tx for tx in tx_list if tx.amount > 0]
    total_spend = abs(sum(tx.amount for tx in expenses))
    total_income = sum(tx.amount for tx in incomes)
    net_cash = total_income - total_spend
    savings_rate = (net_cash / total_income * 100) if total_income > 0 else 0.0

    # 1. Highest / largest expense
    if any(k in q_lower for k in ("highest expense", "most expensive", "largest expense", "biggest expense")):
        if not expenses:
            return "There are no expenses recorded in your transaction ledger."
        highest = min(expenses, key=lambda x: x.amount)
        return (
            f"Your highest expense was **${abs(highest.amount):.2f}** at **{highest.merchant}** "
            f"on **{highest.date.strftime('%B %d, %Y')}** (Category: **{highest.category}**).\n"
            f"Description: '{highest.description or 'N/A'}'."
        )

    # 2. Highest income
    if any(k in q_lower for k in ("highest income", "highest deposit", "largest income", "biggest paycheck")):
        if not incomes:
            return "There are no income transactions recorded in your ledger."
        highest = max(incomes, key=lambda x: x.amount)
        return (
            f"Your highest income was **${highest.amount:,.2f}** from **{highest.merchant}** "
            f"on **{highest.date.strftime('%B %d, %Y')}**."
        )

    # 3. Anomalies / suspicious
    if any(k in q_lower for k in ("suspicious", "anomaly", "anomalies", "unusual", "fraud", "flagged")):
        anoms = sorted([tx for tx in tx_list if tx.is_anomaly], key=lambda x: x.anomaly_score, reverse=True)
        if not anoms:
            return "No unusual transactions are currently flagged by the Isolation Forest model."
        pending = sum(1 for tx in anoms if (tx.anomaly_status or "pending") == "pending")
        reply = f"Isolation Forest flagged **{len(anoms)} anomalous transaction(s)** (**{pending} pending review**):\n\n"
        for i, tx in enumerate(anoms[:6], 1):
            reason = f" — {tx.anomaly_reason}" if tx.anomaly_reason else ""
            reply += (
                f"{i}. **{tx.merchant}** (**${abs(tx.amount):,.2f}** on {tx.date.strftime('%Y-%m-%d')}, "
                f"score **{tx.anomaly_score:.2f}**, status: {tx.anomaly_status}){reason}\n"
            )
        if len(anoms) > 6:
            reply += f"\nOpen the **Anomalies** tab to review all {len(anoms)} flagged records."
        return reply

    # 4. Budgets / overspending
    if any(k in q_lower for k in ("budget", "overspend", "limit", "on track")):
        if not budgets:
            return "You haven't configured any monthly budgets yet. Visit the **Budgets** tab to set category spending caps."
        latest_month = max(tx.date for tx in tx_list).strftime("%Y-%m")
        reply = f"Here is your budget utilization for **{latest_month}**:\n\n"
        for b in budgets:
            spent = sum(
                abs(tx.amount)
                for tx in expenses
                if tx.category.lower() == b.category.lower() and tx.date.strftime("%Y-%m") == latest_month
            )
            pct = (spent / b.monthly_limit * 100) if b.monthly_limit > 0 else 0.0
            flag = "Exceeded" if pct > 100 else ("Warning" if pct >= 80 else "On track")
            reply += f"- **{b.category}**: **${spent:,.2f}** / ${b.monthly_limit:,.2f} (**{pct:.0f}%** — {flag})\n"
        return reply

    # 5. Recurring / subscriptions
    if any(k in q_lower for k in ("recurring", "subscription", "subscriptions", "bills")):
        recurring, monthly_est = detect_recurring_expenses(tx_list)
        if not recurring:
            return "I didn't detect any clear recurring subscriptions or bills yet."
        reply = f"I detected **{len(recurring)} recurring commitment(s)** totaling ~**${monthly_est:,.2f}/month**:\n\n"
        for r in recurring[:6]:
            reply += (
                f"- **{r.merchant}** ({r.category}): **${r.average_amount:,.2f}** {r.cadence.lower()} "
                f"(~**${r.annual_estimate:,.2f}/yr**)\n"
            )
        return reply

    # 6. Summary / cash flow / savings rate
    if any(k in q_lower for k in ("summary", "overview", "savings", "cash flow", "net", "how much did i save", "total spending")):
        return (
            f"Here is your financial snapshot across **{len(tx_list)} transactions**:\n\n"
            f"- Total Income: **${total_income:,.2f}**\n"
            f"- Total Spending: **${total_spend:,.2f}**\n"
            f"- Net Cash Flow: **${net_cash:,.2f}**\n"
            f"- Savings Rate: **{savings_rate:.1f}%**\n"
            f"- Flagged Anomalies: **{sum(1 for t in tx_list if t.is_anomaly)}**"
        )

    # 7. Food / groceries / restaurants
    if any(k in q_lower for k in ("food", "restaurant", "restaurants", "grocery", "groceries", "dining", "eat")):
        food_tx = [tx for tx in expenses if tx.category.lower() in ("restaurants", "groceries")]
        total_food = sum(abs(tx.amount) for tx in food_tx)
        rest_spent = sum(abs(tx.amount) for tx in food_tx if tx.category.lower() == "restaurants")
        groc_spent = sum(abs(tx.amount) for tx in food_tx if tx.category.lower() == "groceries")
        return (
            f"You spent **${total_food:,.2f}** total on food (**{len(food_tx)} transactions**):\n\n"
            f"- Restaurants: **${rest_spent:,.2f}**\n"
            f"- Groceries: **${groc_spent:,.2f}**"
        )

    # 8. Top merchants
    if any(k in q_lower for k in ("merchant", "merchants", "where do i spend", "top store")):
        merchant_spend: dict = defaultdict(float)
        for tx in expenses:
            merchant_spend[tx.merchant] += abs(tx.amount)
        sorted_merchants = sorted(merchant_spend.items(), key=lambda x: x[1], reverse=True)
        reply = "Here are your top merchants by total spending:\n\n"
        for i, (m, amt) in enumerate(sorted_merchants[:5], 1):
            reply += f"{i}. **{m}**: **${amt:,.2f}**\n"
        return reply

    # 9. Rent
    if "rent" in q_lower:
        rent_tx = [tx for tx in expenses if tx.category.lower() == "rent"]
        if not rent_tx:
            return "No rent payments were found in your ledger."
        total_rent = sum(abs(tx.amount) for tx in rent_tx)
        avg_rent = total_rent / len(rent_tx)
        return (
            f"You paid **${total_rent:,.2f}** in rent across **{len(rent_tx)} payments** "
            f"(average **${avg_rent:,.2f}/month** to **{rent_tx[0].merchant}**)."
        )

    # 10. Dynamic category check (matches any category in the user's ledger)
    categories_present = {tx.category.lower(): tx.category for tx in expenses}
    for cat_low, cat_label in categories_present.items():
        if cat_low in q_lower:
            cat_tx = [tx for tx in expenses if tx.category == cat_label]
            cat_sum = sum(abs(tx.amount) for tx in cat_tx)
            return (
                f"You spent **${cat_sum:,.2f}** in **{cat_label}** across **{len(cat_tx)} transactions** "
                f"(average **${cat_sum / len(cat_tx):,.2f}** per transaction)."
            )

    # 11. Semantic fallback using retrieved documents
    if context_docs:
        intro = "Here are the most relevant records retrieved from your ledger:\n\n"
        for doc in context_docs[:5]:
            intro += f"- {doc}\n"
        intro += (
            "\nYou can also ask about **cash flow summary**, **budgets**, **recurring subscriptions**, "
            "**suspicious anomalies**, **top merchants**, or any **category**."
        )
        return intro

    return (
        "Try asking about your **cash flow summary**, **highest expense**, **budgets**, "
        "**recurring bills**, **suspicious transactions**, **top merchants**, or a specific category."
    )
