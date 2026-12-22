import random
from datetime import datetime, timedelta
from sqlalchemy.orm import Session

from core.config import DEMO_USER_EMAIL, DEMO_USER_NAME, DEMO_USER_PASSWORD
from core.security import hash_password
from models.budget import Budget
from models.transaction import Transaction
from models.user import User

CATEGORIES = {
    "Salary": ["FinSight Corp", "Tech Solutions Inc"],
    "Rent": ["Apex Properties", "Metro Living"],
    "Groceries": ["Whole Foods", "Trader Joe's", "Safeway", "Walmart"],
    "Restaurants": ["Starbucks", "Olive Garden", "Chipotle", "UberEats", "McDonald's"],
    "Utilities": ["PG&E", "Comcast", "Municipal Water", "Verizon"],
    "Subscriptions": ["Netflix", "Spotify", "Amazon Prime", "Adobe", "ChatGPT Plus"],
    "Medical": ["CVS Pharmacy", "Walgreens", "General Health Clinic"],
    "Travel": ["Uber", "Lyft", "Shell Gas", "Chevron", "Delta Air", "Airbnb"],
    "Shopping": ["Amazon", "Flipkart", "Target", "Best Buy", "Nike"],
}

DEFAULT_DEMO_BUDGETS = {
    "Rent": 2000.0,
    "Groceries": 900.0,
    "Restaurants": 450.0,
    "Utilities": 350.0,
    "Subscriptions": 120.0,
    "Medical": 250.0,
    "Travel": 500.0,
    "Shopping": 650.0,
}


def generate_transactions(count: int = 1000) -> list:
    rng = random.Random(42)
    transactions = []
    start_date = datetime.now() - timedelta(days=365)
    current_balance = 8500.0

    salary_days = [1, 15]
    rent_day = 5

    dates = sorted(
        (start_date + timedelta(days=(i / count) * 365)).date()
        for i in range(count)
    )

    # Consistent monthly subscription cadence for recurring detection
    for month_offset in range(12):
        sub_date = (datetime.now() - timedelta(days=month_offset * 30)).date()
        for merchant, amt, cat in [
            ("Netflix", -15.99, "Subscriptions"),
            ("Spotify", -11.99, "Subscriptions"),
            ("ChatGPT Plus", -20.00, "Subscriptions"),
            ("Comcast", -84.50, "Utilities"),
        ]:
            transactions.append(
                {
                    "transaction_id": f"TXN-REC-{sub_date.strftime('%Y%m%d')}-{merchant[:3].upper()}",
                    "date": sub_date,
                    "merchant": merchant,
                    "category": cat,
                    "amount": amt,
                    "balance": 0.0,
                    "description": f"Recurring monthly {merchant} charge",
                }
            )

    for i, txn_date in enumerate(dates):
        if txn_date.day in salary_days and not any(
            t["category"] == "Salary" and t["date"] == txn_date for t in transactions
        ):
            category = "Salary"
            merchant = "FinSight Corp"
            amount = float(rng.randint(3600, 4400))
        elif txn_date.day == rent_day and not any(
            t["category"] == "Rent" and t["date"] == txn_date for t in transactions
        ):
            category = "Rent"
            merchant = "Apex Properties"
            amount = -1850.00
        else:
            category = rng.choice([c for c in CATEGORIES.keys() if c not in ["Salary", "Rent"]])
            merchant = rng.choice(CATEGORIES[category])

            if category == "Groceries":
                amount = -float(rng.uniform(28, 165))
            elif category == "Restaurants":
                amount = -float(rng.uniform(8, 72))
            elif category == "Utilities":
                amount = -float(rng.uniform(45, 130))
            elif category == "Subscriptions":
                amount = -float(rng.uniform(9, 28))
            elif category == "Medical":
                amount = -float(rng.uniform(15, 115))
            elif category == "Travel":
                amount = -float(rng.uniform(10, 58))
                if rng.random() < 0.05:
                    amount = -float(rng.uniform(280, 720))
            else:
                amount = -float(rng.uniform(12, 240))

        amount = round(amount, 2)
        desc = f"Purchase at {merchant} ({category.lower()})"
        if category == "Salary":
            desc = "Biweekly payroll direct deposit"
        elif category == "Rent":
            desc = "Monthly apartment lease payment"

        transactions.append(
            {
                "transaction_id": f"TXN-{txn_date.strftime('%Y%m%d')}-{i:04d}",
                "date": txn_date,
                "merchant": merchant,
                "category": category,
                "amount": amount,
                "balance": 0.0,
                "description": desc,
            }
        )

    transactions.sort(key=lambda t: t["date"])

    # Inject realistic anomalies (explained dynamically by IsolationForest stats)
    anomalies = [
        {"merchant": "Fine Dining Bistro", "category": "Restaurants", "amount": -4500.00, "description": "Corporate dinner event hosting"},
        {"merchant": "Best Buy", "category": "Shopping", "amount": -8200.00, "description": "High-end developer workstation purchase"},
        {"merchant": "Netflix", "category": "Subscriptions", "amount": -999.00, "description": "Unexpected annual enterprise billing charge"},
        {"merchant": "Apple Store", "category": "Shopping", "amount": -1299.00, "description": "iPad Pro purchase"},
        {"merchant": "Apple Store", "category": "Shopping", "amount": -1299.00, "description": "Duplicate iPad Pro charge"},
        {"merchant": "Apple Store", "category": "Shopping", "amount": -1299.00, "description": "Duplicate iPad Pro charge #2"},
    ]

    for idx, anomaly in enumerate(anomalies):
        pos = rng.randint(120, len(transactions) - 60)
        target_date = transactions[pos]["date"]
        transactions.insert(
            pos,
            {
                "transaction_id": f"TXN-ANOM-{target_date.strftime('%Y%m%d')}-{idx}",
                "date": target_date,
                "merchant": anomaly["merchant"],
                "category": anomaly["category"],
                "amount": anomaly["amount"],
                "balance": 0.0,
                "description": anomaly["description"],
            },
        )

    # Recalculate sequential running balance cleanly
    running_bal = current_balance
    for tx in transactions:
        running_bal = round(running_bal + tx["amount"], 2)
        tx["balance"] = running_bal

    return transactions


def ensure_demo_user(db: Session) -> User:
    demo_user = db.query(User).filter(User.email == DEMO_USER_EMAIL).first()
    if demo_user:
        return demo_user

    demo_user = User(
        email=DEMO_USER_EMAIL,
        full_name=DEMO_USER_NAME,
        hashed_password=hash_password(DEMO_USER_PASSWORD),
        role="reviewer",
        is_demo=True,
    )
    db.add(demo_user)
    db.commit()
    db.refresh(demo_user)
    return demo_user


def seed_budgets_if_empty(db: Session, user_id: int) -> None:
    existing = db.query(Budget).filter(Budget.user_id == user_id).count()
    if existing > 0:
        return
    for category, limit in DEFAULT_DEMO_BUDGETS.items():
        db.add(Budget(user_id=user_id, category=category, monthly_limit=limit))
    db.commit()


def seed_database_if_empty(db: Session, user_id: int = None) -> User:
    """
    Ensure the demo user exists, attach any legacy orphan transactions to it,
    and seed realistic transactions + monthly budgets if empty.
    """
    demo_user = ensure_demo_user(db)
    target_user_id = user_id or demo_user.id

    # Migrate legacy rows created before multi-tenant auth
    orphans = db.query(Transaction).filter(Transaction.user_id.is_(None)).all()
    if orphans:
        for row in orphans:
            row.user_id = demo_user.id
        db.commit()

    existing_count = db.query(Transaction).filter(Transaction.user_id == target_user_id).count()
    if existing_count == 0:
        print(f"Seeding realistic financial dataset for user_id={target_user_id}...")
        tx_data = generate_transactions(950)
        db_transactions = [
            Transaction(
                user_id=target_user_id,
                transaction_id=tx["transaction_id"],
                date=tx["date"],
                merchant=tx["merchant"],
                category=tx["category"],
                amount=tx["amount"],
                balance=tx["balance"],
                description=tx["description"],
                anomaly_status="pending",
            )
            for tx in tx_data
        ]
        db.bulk_save_objects(db_transactions)
        db.commit()
        print("Database seeding completed.")

    seed_budgets_if_empty(db, target_user_id)
    return demo_user
