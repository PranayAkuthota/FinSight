from datetime import date

from models.transaction import Transaction


def test_auth_register_login_and_me(client):
    reg = client.post(
        "/api/auth/register",
        json={"full_name": "Jane Doe", "email": "jane@example.com", "password": "Password123!"},
    )
    assert reg.status_code == 201
    token = reg.json()["access_token"]
    assert reg.json()["user"]["email"] == "jane@example.com"

    dup = client.post(
        "/api/auth/register",
        json={"full_name": "Jane Doe", "email": "jane@example.com", "password": "Password123!"},
    )
    assert dup.status_code == 409

    bad_login = client.post("/api/auth/login", json={"email": "jane@example.com", "password": "WrongPassword"})
    assert bad_login.status_code == 401

    good_login = client.post("/api/auth/login", json={"email": "jane@example.com", "password": "Password123!"})
    assert good_login.status_code == 200

    me = client.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert me.status_code == 200
    assert me.json()["full_name"] == "Jane Doe"


def test_protected_endpoints_require_auth(client):
    assert client.get("/api/transactions").status_code == 401
    assert client.get("/api/analytics").status_code == 401
    assert client.get("/api/budgets").status_code == 401
    assert client.get("/api/anomalies").status_code == 401
    assert client.post("/api/chat", json={"question": "hi"}).status_code == 401


def test_demo_login_seeds_data(client):
    res = client.post("/api/auth/demo")
    assert res.status_code == 200
    data = res.json()
    assert data["user"]["is_demo"] is True
    headers = {"Authorization": f"Bearer {data['access_token']}"}
    analytics = client.get("/api/analytics", headers=headers)
    assert analytics.status_code == 200
    assert analytics.json()["kpis"]["total_transactions"] > 500
    assert analytics.json()["kpis"]["total_income"] > 0


def test_multi_tenant_isolation(client, db_session, test_user, second_user, auth_headers, second_auth_headers):
    tx_alice = Transaction(
        user_id=test_user.id,
        transaction_id="TXN-SHARED-ID",
        date=date(2026, 5, 1),
        merchant="Alice Cafe",
        category="Restaurants",
        amount=-25.0,
        balance=975.0,
        description="Alice secret latte",
    )
    tx_bob = Transaction(
        user_id=second_user.id,
        transaction_id="TXN-SHARED-ID",
        date=date(2026, 5, 1),
        merchant="Bob Hardware",
        category="Shopping",
        amount=-120.0,
        balance=880.0,
        description="Bob drill",
    )
    db_session.add_all([tx_alice, tx_bob])
    db_session.commit()
    db_session.refresh(tx_bob)

    alice_list = client.get("/api/transactions", headers=auth_headers).json()
    assert alice_list["total"] == 1
    assert alice_list["items"][0]["merchant"] == "Alice Cafe"

    # Alice cannot update or delete Bob's transaction
    assert client.patch(f"/api/transactions/{tx_bob.id}", json={"merchant": "Hacked"}, headers=auth_headers).status_code == 404
    assert client.delete(f"/api/transactions/{tx_bob.id}", headers=auth_headers).status_code == 404

