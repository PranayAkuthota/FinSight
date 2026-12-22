from typing import Dict, List, Optional
import numpy as np
import pandas as pd
from sklearn.ensemble import IsolationForest
from sklearn.preprocessing import LabelEncoder
from sqlalchemy.orm import Session

from models.transaction import Transaction


def _build_anomaly_reason(
    row: pd.Series,
    category_medians: Dict[str, float],
    category_stds: Dict[str, float],
    category_counts: Dict[str, int],
    global_expense_median: float,
    same_day_merchant_counts: Dict[tuple, int],
    daily_spend_median: float,
) -> str:
    reasons: List[str] = []
    amount_abs = abs(float(row["amount"]))
    category = str(row["category"])
    merchant = str(row["merchant"])
    is_expense = float(row["amount"]) < 0

    dup_count = same_day_merchant_counts.get((row["date"], merchant.lower()), 1)
    if dup_count >= 2:
        reasons.append(f"{dup_count} charges at {merchant} on the same day (velocity spike)")

    if is_expense:
        cat_med = category_medians.get(category, 0.0)
        cat_std = category_stds.get(category, 0.0)
        cat_count = category_counts.get(category, 0)
        if cat_count >= 3 and cat_med > 0 and amount_abs >= max(cat_med * 3.0, cat_med + 150.0):
            multiple = amount_abs / cat_med
            reasons.append(
                f"${amount_abs:,.2f} is {multiple:.1f}x the {category} median (${cat_med:,.2f})"
            )
        elif cat_count >= 3 and cat_std > 0 and (amount_abs - cat_med) / cat_std >= 2.5:
            z_score = (amount_abs - cat_med) / cat_std
            reasons.append(f"Amount sits {z_score:.1f}σ above typical {category} spend")
        elif global_expense_median > 0 and amount_abs >= max(global_expense_median * 5.0, 500.0):
            multiple = amount_abs / global_expense_median
            reasons.append(
                f"${amount_abs:,.2f} is {multiple:.1f}x the overall median expense (${global_expense_median:,.2f})"
            )

    daily_spend = float(row["daily_spending"])
    if daily_spend_median > 0 and daily_spend >= max(daily_spend_median * 3.0, 1000.0):
        reasons.append(f"Daily outflow (${daily_spend:,.2f}) sharply exceeds typical day (${daily_spend_median:,.2f})")

    if not reasons:
        direction = "outflow" if is_expense else "inflow"
        reasons.append(
            f"Unusual {direction} pattern for {merchant} ({category}) flagged across amount, frequency, and daily volume"
        )
    return "; ".join(reasons) + "."


def retrain_anomaly_detector(db: Session, user_id: Optional[int] = None) -> int:
    """
    Train an IsolationForest model scoped to a user (or all transactions if user_id is None).
    Updates anomaly flags, normalized scores, and dynamic statistical explanations while
    preserving previously confirmed/dismissed review decisions.
    Returns the number of transactions flagged as anomalies.
    """
    query = db.query(Transaction)
    if user_id is not None:
        query = query.filter(Transaction.user_id == user_id)

    tx_list = query.all()
    if len(tx_list) < 15:
        for tx in tx_list:
            tx.is_anomaly = False
            tx.anomaly_score = 0.0
            tx.anomaly_reason = None
        db.commit()
        return 0

    df = pd.DataFrame(
        [
            {
                "id": tx.id,
                "date": tx.date,
                "merchant": tx.merchant,
                "category": tx.category,
                "amount": float(tx.amount),
            }
            for tx in tx_list
        ]
    )

    expenses_df = df[df["amount"] < 0].copy()
    daily_spend = (
        expenses_df.groupby("date", as_index=False)["amount"]
        .sum()
        .assign(daily_spending=lambda frame: frame["amount"].abs())[["date", "daily_spending"]]
    )
    daily_freq = (
        df.groupby("date", as_index=False)["id"]
        .count()
        .rename(columns={"id": "daily_frequency"})
    )

    df = df.merge(daily_spend, on="date", how="left")
    df["daily_spending"] = df["daily_spending"].fillna(0.0)
    df = df.merge(daily_freq, on="date", how="left")
    df["daily_frequency"] = df["daily_frequency"].fillna(1)

    le_merchant = LabelEncoder()
    df["merchant_encoded"] = le_merchant.fit_transform(df["merchant"])
    le_category = LabelEncoder()
    df["category_encoded"] = le_category.fit_transform(df["category"])

    # Compute statistical baselines for human-readable explanations
    category_medians: Dict[str, float] = {}
    category_stds: Dict[str, float] = {}
    category_counts: Dict[str, int] = {}
    global_expense_median = 0.0
    if not expenses_df.empty:
        expenses_df["abs_amount"] = expenses_df["amount"].abs()
        global_expense_median = float(expenses_df["abs_amount"].median())
        for cat, grp in expenses_df.groupby("category"):
            category_medians[str(cat)] = float(grp["abs_amount"].median())
            category_stds[str(cat)] = float(grp["abs_amount"].std(ddof=0)) if len(grp) > 1 else 0.0
            category_counts[str(cat)] = len(grp)

    daily_spend_median = float(daily_spend["daily_spending"].median()) if not daily_spend.empty else 0.0
    same_day_merchant_counts = (
        df.assign(merchant_key=df["merchant"].str.lower())
        .groupby(["date", "merchant_key"])["id"]
        .count()
        .to_dict()
    )

    features = ["amount", "daily_spending", "daily_frequency", "merchant_encoded", "category_encoded"]
    X = df[features].to_numpy()

    model = IsolationForest(n_estimators=100, contamination=0.02, random_state=42)
    predictions = model.fit_predict(X)
    decision_scores = -model.decision_function(X)

    min_score = float(np.min(decision_scores))
    max_score = float(np.max(decision_scores))
    if max_score > min_score:
        normalized_scores = (decision_scores - min_score) / (max_score - min_score)
    else:
        normalized_scores = np.zeros_like(decision_scores)

    id_to_result: Dict[int, Dict[str, object]] = {}
    flagged_count = 0
    for idx, row in df.iterrows():
        is_anom = bool(predictions[idx] == -1)
        reason = None
        if is_anom:
            flagged_count += 1
            reason = _build_anomaly_reason(
                row,
                category_medians,
                category_stds,
                category_counts,
                global_expense_median,
                same_day_merchant_counts,
                daily_spend_median,
            )
        id_to_result[int(row["id"])] = {
            "is_anomaly": is_anom,
            "anomaly_score": float(round(float(normalized_scores[idx]), 4)),
            "anomaly_reason": reason,
        }

    for tx in tx_list:
        res = id_to_result.get(tx.id)
        if not res:
            continue
        tx.is_anomaly = bool(res["is_anomaly"])
        tx.anomaly_score = float(res["anomaly_score"])
        tx.anomaly_reason = res["anomaly_reason"]  # type: ignore[assignment]
        if tx.is_anomaly and not tx.anomaly_status:
            tx.anomaly_status = "pending"
        elif not tx.is_anomaly and tx.anomaly_status not in ("confirmed", "dismissed"):
            tx.anomaly_status = "pending"

    db.commit()
    return flagged_count
