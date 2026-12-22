from datetime import date

import api.endpoints as endpoints
from models.transaction import Transaction


def test_upload_csv_handles_intra_csv_and_db_duplicates(client, db_session, test_user, auth_headers, monkeypatch):
    monkeypatch.setattr(endpoints, "retrain_anomaly_detector", lambda db, user_id=None: 0)
    monkeypatch.setattr(endpoints, "index_transactions", lambda db, user_id=None: True)

    db_session.add(
        Transaction(
            user_id=test_user.id,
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
        headers=auth_headers,
        files={"file": ("statement.csv", csv_body.encode("utf-8"), "text/csv")},
    )
    assert response.status_code == 200
    data = response.json()
    assert data["imported"] == 1
    assert data["skipped"] == 2
    assert db_session.query(Transaction).filter(Transaction.user_id == test_user.id).count() == 2


def test_upload_csv_validation_rejects_bad_rows_empty_and_oversized(client, db_session, auth_headers, monkeypatch):
    assert client.post(
        "/api/upload", headers=auth_headers, files={"file": ("notes.txt", b"hello", "text/plain")}
    ).status_code == 400
    assert client.post(
        "/api/upload", headers=auth_headers, files={"file": ("empty.csv", b"", "text/csv")}
    ).status_code == 400

    bad_date_csv = "date,transaction_id,merchant,category,amount,balance\nnot-a-date,TXN-BAD-1,Store,Shopping,-10.0,90.0\n"
    assert client.post(
        "/api/upload", headers=auth_headers, files={"file": ("bad_date.csv", bad_date_csv.encode("utf-8"), "text/csv")}
    ).status_code == 400

    nan_csv = (
        "date,transaction_id,merchant,category,amount,balance\n"
        "2026-01-03,TXN-OK,Store,Shopping,-10.0,90.0\n"
        "2026-01-04,TXN-BAD,Store,Shopping,NaN,80.0\n"
    )
    assert client.post(
        "/api/upload", headers=auth_headers, files={"file": ("bad_amt.csv", nan_csv.encode("utf-8"), "text/csv")}
    ).status_code == 400
    assert db_session.query(Transaction).count() == 0

    monkeypatch.setattr(endpoints, "MAX_UPLOAD_BYTES", 32)
    assert client.post(
        "/api/upload", headers=auth_headers, files={"file": ("big.csv", b"a" * 64, "text/csv")}
    ).status_code == 413


def test_transactions_crud_filter_pagination_and_export(client, auth_headers):
    create_res = client.post(
        "/api/transactions",
        headers=auth_headers,
        json={
            "date": "2026-02-10",
            "merchant": "=FormulaCafe",
            "category": "Restaurants",
            "amount": -22.5,
            "description": "Lunch",
        },
    )
    assert create_res.status_code == 201
    created = create_res.json()
    tx_pk = created["id"]

    # Search + pagination bounds
    list_res = client.get("/api/transactions?page=-3&page_size=0&search=Formula", headers=auth_headers)
    assert list_res.status_code == 200
    assert list_res.json()["total"] == 1
    assert len(list_res.json()["items"]) == 1

    # Update
    patch_res = client.patch(
        f"/api/transactions/{tx_pk}",
        headers=auth_headers,
        json={"category": "Groceries", "amount": -35.0},
    )
    assert patch_res.status_code == 200
    assert patch_res.json()["category"] == "Groceries"

    # CSV export neutralizes formula prefix
    export_res = client.get("/api/transactions/export", headers=auth_headers)
    assert export_res.status_code == 200
    assert "'=FormulaCafe" in export_res.text

    # Delete
    del_res = client.delete(f"/api/transactions/{tx_pk}", headers=auth_headers)
    assert del_res.status_code == 200
    assert client.get("/api/transactions", headers=auth_headers).json()["total"] == 0


def test_budgets_lifecycle_and_utilization(client, db_session, test_user, auth_headers):
    db_session.add(
        Transaction(
            user_id=test_user.id,
            transaction_id="TXN-B-1",
            date=date(2026, 6, 5),
            merchant="Trader Joe's",
            category="Groceries",
            amount=-450.0,
            balance=2000.0,
            description="Monthly groceries",
        )
    )
    db_session.commit()

    c = client.post(
        "/api/budgets",
        headers=auth_headers,
        json={"category": "Groceries", "monthly_limit": 400.0},
    )
    assert c.status_code == 201
    budget_id = c.json()["id"]

    summary = client.get("/api/budgets?month=2026-06", headers=auth_headers).json()
    assert summary["total_budgeted"] == 400.0
    assert summary["total_spent"] == 450.0
    assert summary["top_overspent"] == "Groceries"
    assert summary["items"][0]["status"] == "exceeded"

    u = client.put(f"/api/budgets/{budget_id}", headers=auth_headers, json={"monthly_limit": 600.0})
    assert u.status_code == 200
    assert u.json()["monthly_limit"] == 600.0

    assert client.delete(f"/api/budgets/{budget_id}", headers=auth_headers).status_code == 200
