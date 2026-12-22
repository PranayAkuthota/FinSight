from collections import defaultdict
from datetime import date, timedelta
from typing import List, Tuple

import pandas as pd
from sqlalchemy.orm import Session

from models.transaction import Transaction
from schemas.transaction import (
    AnalyticsResponse,
    CategorySpend,
    KPIStats,
    MerchantSpend,
    RecurringExpense,
    SpendTrend,
)

TIMEFRAME_MONTHS = {"3m": 3, "6m": 6, "12m": 12}


def _filter_by_timeframe(tx_list: List[Transaction], timeframe: str) -> List[Transaction]:
    months = TIMEFRAME_MONTHS.get(timeframe.lower())
    if not months or not tx_list:
        return tx_list
    latest_date = max(tx.date for tx in tx_list)
    cutoff = latest_date - timedelta(days=months * 31)
    return [tx for tx in tx_list if tx.date >= cutoff]


def detect_recurring_expenses(tx_list: List[Transaction]) -> Tuple[List[RecurringExpense], float]:
    """Identify likely recurring bills & subscriptions using cadence and amount consistency."""
    by_merchant: dict = defaultdict(list)
    for tx in tx_list:
        if tx.amount < 0:
            by_merchant[tx.merchant].append(tx)

    recurring: List[RecurringExpense] = []
    monthly_total = 0.0

    for merchant, items in by_merchant.items():
        if len(items) < 3:
            continue
        sorted_items = sorted(items, key=lambda t: t.date)
        unique_dates: List[date] = []
        for item in sorted_items:
            if not unique_dates or item.date != unique_dates[-1]:
                unique_dates.append(item.date)
        if len(unique_dates) < 3:
            continue

        intervals = [(unique_dates[i] - unique_dates[i - 1]).days for i in range(1, len(unique_dates))]
        median_gap = float(pd.Series(intervals).median())

        amounts = [abs(t.amount) for t in sorted_items]
        avg_amt = float(sum(amounts) / len(amounts))
        if avg_amt <= 0:
            continue
        spread = (max(amounts) - min(amounts)) / avg_amt

        # Focus on recurring subscriptions, rent, utilities, or tight-variance charges
        dominant_category = max(
            set(t.category for t in sorted_items),
            key=lambda c: sum(1 for t in sorted_items if t.category == c),
        )
        is_fixed_category = dominant_category.lower() in {"rent", "subscriptions", "utilities"}
        if not (is_fixed_category or spread <= 0.35):
            continue

        if 25 <= median_gap <= 35:
            cadence = "Monthly"
            monthly_equiv = avg_amt
            annual_est = avg_amt * 12
        elif 12 <= median_gap <= 17:
            cadence = "Biweekly"
            monthly_equiv = avg_amt * 2.167
            annual_est = avg_amt * 26
        elif 6 <= median_gap <= 8 and is_fixed_category:
            cadence = "Weekly"
            monthly_equiv = avg_amt * 4.333
            annual_est = avg_amt * 52
        else:
            continue

        monthly_total += monthly_equiv
        recurring.append(
            RecurringExpense(
                merchant=merchant,
                category=dominant_category,
                average_amount=round(avg_amt, 2),
                cadence=cadence,
                occurrences=len(sorted_items),
                last_date=sorted_items[-1].date.isoformat(),
                annual_estimate=round(annual_est, 2),
            )
        )

    recurring.sort(key=lambda r: r.annual_estimate, reverse=True)
    return recurring[:12], round(monthly_total, 2)


def compute_analytics(db: Session, user_id: int, timeframe: str = "all") -> AnalyticsResponse:
    all_tx = db.query(Transaction).filter(Transaction.user_id == user_id).all()
    if not all_tx:
        return AnalyticsResponse(
            kpis=KPIStats(
                total_transactions=0,
                total_income=0.0,
                total_spending=0.0,
                net_cash_flow=0.0,
                savings_rate=0.0,
                average_spending=0.0,
                anomalies_count=0,
                pending_anomalies=0,
                recurring_monthly_estimate=0.0,
            ),
            monthly_spending=[],
            category_distribution=[],
            top_merchants=[],
            detected_recurring=[],
            timeframe=timeframe,
        )

    detected_recurring, recurring_monthly = detect_recurring_expenses(all_tx)
    tx_list = _filter_by_timeframe(all_tx, timeframe)

    expenses = [tx for tx in tx_list if tx.amount < 0]
    incomes = [tx for tx in tx_list if tx.amount > 0]

    total_spending = round(abs(sum(tx.amount for tx in expenses)), 2)
    total_income = round(sum(tx.amount for tx in incomes), 2)
    net_cash_flow = round(total_income - total_spending, 2)
    savings_rate = round((net_cash_flow / total_income) * 100, 1) if total_income > 0 else 0.0
    avg_spending = round(total_spending / len(expenses), 2) if expenses else 0.0

    anomalies_count = sum(1 for tx in tx_list if tx.is_anomaly)
    pending_anomalies = sum(
        1 for tx in tx_list if tx.is_anomaly and (tx.anomaly_status or "pending") == "pending"
    )

    kpis = KPIStats(
        total_transactions=len(tx_list),
        total_income=total_income,
        total_spending=total_spending,
        net_cash_flow=net_cash_flow,
        savings_rate=savings_rate,
        average_spending=avg_spending,
        anomalies_count=anomalies_count,
        pending_anomalies=pending_anomalies,
        recurring_monthly_estimate=recurring_monthly,
    )

    df = pd.DataFrame([{"date": tx.date, "amount": float(tx.amount)} for tx in tx_list])
    df["month"] = pd.to_datetime(df["date"]).dt.strftime("%Y-%m")

    monthly_data: List[SpendTrend] = []
    for month, group in df.groupby("month"):
        spending_val = round(float(abs(group[group["amount"] < 0]["amount"].sum())), 2)
        income_val = round(float(group[group["amount"] > 0]["amount"].sum()), 2)
        monthly_data.append(
            SpendTrend(
                month=str(month),
                spending=spending_val,
                income=income_val,
                net=round(income_val - spending_val, 2),
            )
        )
    monthly_data.sort(key=lambda item: item.month)

    category_totals: dict = defaultdict(float)
    category_counts: dict = defaultdict(int)
    for tx in expenses:
        category_totals[tx.category] += abs(tx.amount)
        category_counts[tx.category] += 1

    category_dist = [
        CategorySpend(
            category=cat,
            amount=round(amt, 2),
            percentage=round((amt / total_spending) * 100, 1) if total_spending > 0 else 0.0,
            count=category_counts[cat],
        )
        for cat, amt in category_totals.items()
    ]
    category_dist.sort(key=lambda item: item.amount, reverse=True)

    merchant_totals: dict = defaultdict(float)
    merchant_counts: dict = defaultdict(int)
    for tx in expenses:
        merchant_totals[tx.merchant] += abs(tx.amount)
        merchant_counts[tx.merchant] += 1

    top_merchants = sorted(
        [
            MerchantSpend(
                merchant=merchant,
                amount=round(amount, 2),
                count=merchant_counts[merchant],
            )
            for merchant, amount in merchant_totals.items()
        ],
        key=lambda item: item.amount,
        reverse=True,
    )[:7]

    return AnalyticsResponse(
        kpis=kpis,
        monthly_spending=monthly_data,
        category_distribution=category_dist,
        top_merchants=top_merchants,
        detected_recurring=detected_recurring,
        timeframe=timeframe,
    )

