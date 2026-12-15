from datetime import date

import api.endpoints as endpoints
from models.transaction import Transaction


def test_upload_csv_handles_intra_csv_and_db_duplicates(client, db_session, monkeypatch):
    monkeypatch.setattr(endpoints, "retrain_anomaly_detector", lambda db: None)
    monkeypatch.setattr(endpoints, "index_transactions", lambda db: True)

    db_session.add(
        Transaction(
            transaction_id="TXN-EXISTING",
            date=date(2026, 1, 1),
            merchant="Whole Foods",
            category="Groceries",
            amount=-45.5,
            balance=954.5,
            description="Existing",
        )
    )
    db_session.commit()

    csv_body = (
        "date,transaction_id,merchant,category,amount,balance,description\n"
        "2026-01-02,TXN-NEW-1,Trader Joe's,Groceries,-30.00,924.50,Weekly food\n"
        "2026-01-02,TXN-NEW-1,Trader Joe's,Groceries,-30.00,924.50,Duplicate inside CSV\n"
        "2026-01-01,TXN-EXISTING,Whole Foods,Groceries,-45.50,954.50,Already in DB\n"
    )

    response = client.post(
        "/api/upload",
        files={"file": ("statement.csv", csv_body.encode("utf-8"), "text/csv")},
    )
    assert response.status_code == 200
    data = response.json()
    assert data["imported"] == 1
    assert data["skipped"] == 2
    assert db_session.query(Transaction).count() == 2


def test_upload_csv_validation_rejects_bad_rows_empty_and_oversized(client, db_session, monkeypatch):
    bad_ext = client.post(
        "/api/upload",
        files={"file": ("notes.txt", b"hello", "text/plain")},
    )
    assert bad_ext.status_code == 400

    empty_file = client.post(
        "/api/upload",
        files={"file": ("empty.csv", b"", "text/csv")},
    )
    assert empty_file.status_code == 400

    bad_date_csv = (
        "date,transaction_id,merchant,category,amount,balance\n"
        "not-a-date,TXN-BAD-1,Store,Shopping,-10.0,90.0\n"
    )
    bad_date_res = client.post(
        "/api/upload",
        files={"file": ("bad_date.csv", bad_date_csv.encode("utf-8"), "text/csv")},
    )
    assert bad_date_res.status_code == 400
    assert db_session.query(Transaction).count() == 0

    nan_amount_csv = (
        "date,transaction_id,merchant,category,amount,balance\n"
        "2026-01-03,TXN-VALID-BEFORE-ERR,Store,Shopping,-10.0,90.0\n"
        "2026-01-04,TXN-BAD-AMT,Store,Shopping,NaN,80.0\n"
    )
    bad_amt_res = client.post(
        "/api/upload",
        files={"file": ("bad_amt.csv", nan_amount_csv.encode("utf-8"), "text/csv")},
    )
    assert bad_amt_res.status_code == 400
    assert db_session.query(Transaction).count() == 0

    monkeypatch.setattr(endpoints, "MAX_UPLOAD_BYTES", 32)
    oversized = client.post(
        "/api/upload",
        files={"file": ("big.csv", b"a" * 64, "text/csv")},
    )
    assert oversized.status_code == 413


def test_transactions_pagination_clamps_bounds(client, db_session):
    for i in range(5):
        db_session.add(
            Transaction(
                transaction_id=f"TXN-PG-{i}",
                date=date(2026, 2, i + 1),
                merchant="Cafe",
                category="Restaurants",
                amount=-12.0,
                balance=500.0 - i * 12.0,
                description="Coffee",
            )
        )
    db_session.commit()

    neg_page = client.get("/api/transactions?page=-3&page_size=0")
    assert neg_page.status_code == 200
    assert len(neg_page.json()) == 1

    huge_limit = client.get("/api/transactions?page=1&page_size=5000")
    assert huge_limit.status_code == 200
    assert len(huge_limit.json()) == 5

