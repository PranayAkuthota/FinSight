from datetime import date
from pathlib import Path

from models.transaction import Transaction
from services.analytics_service import detect_recurring_expenses
from services.anomaly_service import retrain_anomaly_detector
import services.rag_service as rag_service


def test_faiss_index_path_is_absolute():
    assert Path(rag_service.FAISS_INDEX_PATH).is_absolute()


def test_isolation_forest_flags_outlier_and_generates_dynamic_reason(client, db_session, test_user, auth_headers):
    for i in range(25):
        is_outlier = i == 24
        db_session.add(
            Transaction(
                user_id=test_user.id,
                transaction_id=f"TXN-IF-{i}",
                date=date(2026, 3, (i % 10) + 1),
                merchant="Grocery" if not is_outlier else "LuxuryWatch",
                category="Groceries" if not is_outlier else "Shopping",
                amount=-45.0 if not is_outlier else -9500.0,
                balance=2000.0,
                description="Normal" if not is_outlier else "High value outlier",
            )
        )
    db_session.commit()

    flagged_count = retrain_anomaly_detector(db_session, user_id=test_user.id)
    assert flagged_count >= 1

    outlier = db_session.query(Transaction).filter(Transaction.transaction_id == "TXN-IF-24").first()
    assert outlier.is_anomaly is True
    assert outlier.anomaly_reason is not None and "9,500" in outlier.anomaly_reason

    # Human-in-the-loop review persists across retrains
    rev = client.patch(
        f"/api/anomalies/{outlier.id}/review",
        headers=auth_headers,
        json={"status": "confirmed", "review_note": "Verified fraud alert"},
    )
    assert rev.status_code == 200
    assert rev.json()["anomaly_status"] == "confirmed"

    retrain_anomaly_detector(db_session, user_id=test_user.id)
    db_session.refresh(outlier)
    assert outlier.anomaly_status == "confirmed"


def test_recurring_expense_detection():
    txs = [
        Transaction(
            user_id=1,
            transaction_id=f"REC-{m}",
            date=date(2026, m, 15),
            merchant="Netflix",
            category="Subscriptions",
            amount=-15.99,
            balance=1000.0,
        )
        for m in range(1, 5)
    ]
    recurring, monthly = detect_recurring_expenses(txs)
    assert len(recurring) == 1
    assert recurring[0].merchant == "Netflix"
    assert recurring[0].cadence == "Monthly"
    assert monthly == 15.99


def test_rag_chat_local_hybrid_engine_and_empty_db(client, db_session, test_user, auth_headers, monkeypatch):
    monkeypatch.setattr(rag_service, "get_faiss_index", lambda user_id=None: None)
    monkeypatch.setattr(rag_service, "index_transactions", lambda db, user_id=None: False)

    empty_res = client.post("/api/chat", headers=auth_headers, json={"question": "What was my highest expense?"})
    assert empty_res.status_code == 200
    assert "couldn't find any financial transactions" in empty_res.json()["answer"].lower()

    db_session.add_all(
        [
            Transaction(
                user_id=test_user.id,
                transaction_id="TXN-CHAT-INC",
                date=date(2026, 4, 1),
                merchant="FinSight Corp",
                category="Salary",
                amount=5000.0,
                balance=5000.0,
                description="April salary",
            ),
            Transaction(
                user_id=test_user.id,
                transaction_id="TXN-CHAT-1",
                date=date(2026, 4, 2),
                merchant="Apex Properties",
                category="Rent",
                amount=-1800.0,
                balance=3200.0,
                description="April rent",
            ),
        ]
    )
    db_session.commit()

    chat_res = client.post("/api/chat", headers=auth_headers, json={"question": "What was my highest expense?"})
    assert chat_res.status_code == 200
    payload = chat_res.json()
    assert "$1800.00" in payload["answer"]
    assert "Apex Properties" in payload["answer"]
    assert payload["engine"] == "local-hybrid-engine"

    summary_res = client.post("/api/chat", headers=auth_headers, json={"question": "Give me my cash flow summary"})
    assert summary_res.status_code == 200
    assert "64.0%" in summary_res.json()["answer"]
