from datetime import date
from pathlib import Path

from models.transaction import Transaction
from services.anomaly_service import retrain_anomaly_detector
import services.rag_service as rag_service


def test_faiss_index_path_is_absolute():
    assert Path(rag_service.FAISS_INDEX_PATH).is_absolute()


def test_isolation_forest_anomaly_detector_flags_outlier(db_session):
    for i in range(20):
        is_outlier = i == 19
        db_session.add(
            Transaction(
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

    retrain_anomaly_detector(db_session)

    flagged = db_session.query(Transaction).filter(Transaction.is_anomaly == True).all()
    assert len(flagged) >= 1
    assert any(tx.transaction_id == "TXN-IF-19" for tx in flagged)


def test_rag_chat_works_in_local_mock_fallback_and_handles_empty_db(client, db_session, monkeypatch):
    # Prevent FAISS / HuggingFace network download in unit tests
    monkeypatch.setattr(rag_service, "get_faiss_index", lambda: None)
    monkeypatch.setattr(rag_service, "index_transactions", lambda db: False)

    empty_res = client.post("/api/chat", json={"question": "What was my highest expense?"})
    assert empty_res.status_code == 200
    assert "couldn't find any financial transactions" in empty_res.json()["answer"].lower()

    db_session.add(
        Transaction(
            transaction_id="TXN-CHAT-1",
            date=date(2026, 4, 1),
            merchant="Apex Properties",
            category="Rent",
            amount=-1800.0,
            balance=3200.0,
            description="April rent",
        )
    )
    db_session.commit()

    chat_res = client.post("/api/chat", json={"question": "What was my highest expense?"})
    assert chat_res.status_code == 200
    payload = chat_res.json()
    assert "$1800.00" in payload["answer"]
    assert "Apex Properties" in payload["answer"]
    assert payload["confidence_score"] == 0.95

