import random
import uuid
from datetime import datetime, date, timedelta
from sqlalchemy.orm import Session
from models.transaction import Transaction

# Constants for transaction generation
CATEGORIES = {
    "Salary": ["FinSight Corp", "Tech Solutions Inc"],
    "Rent": ["Apex Properties", "Metro Living"],
    "Groceries": ["Whole Foods", "Trader Joe's", "Safeway", "Walmart"],
    "Restaurants": ["Starbucks", "Olive Garden", "Chipotle", "UberEats", "McDonald's"],
    "Utilities": ["PG&E", "Comcast", "Municipal Water", "Verizon"],
    "Subscriptions": ["Netflix", "Spotify", "Amazon Prime", "Adobe", "ChatGPT Plus"],
    "Medical": ["CVS Pharmacy", "Walgreens", "General Health Clinic"],
    "Travel": ["Uber", "Lyft", "Shell Gas", "Chevron", "Delta Air", "Airbnb"],
    "Shopping": ["Amazon", "Flipkart", "Target", "Best Buy", "Nike"]
}

def generate_transactions(count: int = 1000) -> list:
    transactions = []
    
    # Start date 365 days ago
    start_date = datetime.now() - timedelta(days=365)
    current_balance = 5000.0  # Starting balance
    
    # Pre-calculate salary and rent schedule
    salary_days = [1, 15]
    rent_day = 5
    
    # Generate dates sequentially to simulate real balance progression
    dates = []
    for i in range(count):
        days_offset = (i / count) * 365
        txn_date = start_date + timedelta(days=days_offset)
        dates.append(txn_date.date())
        
    dates.sort()
    
    for i, txn_date in enumerate(dates):
        # Determine category and merchant
        # Monthly salary
        if txn_date.day in salary_days and not any(t["category"] == "Salary" and t["date"] == txn_date for t in transactions):
            category = "Salary"
            merchant = random.choice(CATEGORIES["Salary"])
            amount = float(random.randint(2500, 4500))
        # Monthly rent
        elif txn_date.day == rent_day and not any(t["category"] == "Rent" and t["date"] == txn_date for t in transactions):
            category = "Rent"
            merchant = random.choice(CATEGORIES["Rent"])
            amount = -float(random.randint(1200, 2000))
        # Regular expenses
        else:
            category = random.choice([c for c in CATEGORIES.keys() if c not in ["Salary", "Rent"]])
            merchant = random.choice(CATEGORIES[category])
            
            # Category-specific pricing
            if category == "Groceries":
                amount = -float(random.uniform(30, 180))
            elif category == "Restaurants":
                amount = -float(random.uniform(8, 75))
            elif category == "Utilities":
                amount = -float(random.uniform(50, 150))
            elif category == "Subscriptions":
                amount = -float(random.uniform(10, 30))
            elif category == "Medical":
                amount = -float(random.uniform(15, 120))
            elif category == "Travel":
                amount = -float(random.uniform(10, 60))
                if random.random() < 0.05:  # Rare expensive flights
                    amount = -float(random.uniform(300, 800))
            else:  # Shopping
                amount = -float(random.uniform(10, 350))
                
        # Format amounts to 2 decimal places
        amount = round(amount, 2)
        current_balance = round(current_balance + amount, 2)
        
        # Descriptions
        desc = f"Transaction at {merchant} for {category.lower()}"
        if category == "Salary":
            desc = "Monthly salary payout"
        elif category == "Rent":
            desc = "Monthly apartment rent payment"
            
        transactions.append({
            "transaction_id": f"TXN-{txn_date.strftime('%Y%m%d')}-{i:04d}",
            "date": txn_date,
            "merchant": merchant,
            "category": category,
            "amount": amount,
            "balance": current_balance,
            "description": desc
        })
        
    # Inject specific, recognizable anomalies for detection
    anomalies = [
        # Huge spending anomaly
        {
            "merchant": "Fine Dining Bistro",
            "category": "Restaurants",
            "amount": -4500.00,
            "description": "Corporate dinner event hosting"
        },
        # Electronic shopping anomaly
        {
            "merchant": "Best Buy",
            "category": "Shopping",
            "amount": -8200.00,
            "description": "High-end developer workspace setups"
        },
        # Subscription anomaly
        {
            "merchant": "Netflix",
            "category": "Subscriptions",
            "amount": -999.00,
            "description": "Premium multi-room package subscription billing error"
        },
        # High frequency anomalies (same merchant, same day, high amounts)
        {
            "merchant": "Apple Store",
            "category": "Shopping",
            "amount": -1200.00,
            "description": "Apple iPad Pro purchase"
        },
        {
            "merchant": "Apple Store",
            "category": "Shopping",
            "amount": -1200.00,
            "description": "Apple iPad Pro purchase duplicate"
        },
        {
            "merchant": "Apple Store",
            "category": "Shopping",
            "amount": -1200.00,
            "description": "Apple iPad Pro purchase duplicate 2"
        }
    ]
    
    # Distribute anomalies throughout the timeline
    for idx, anomaly in enumerate(anomalies):
        pos = random.randint(100, len(transactions) - 50)
        target_date = transactions[pos]["date"]
        
        # Update balance
        prev_balance = transactions[pos-1]["balance"]
        amount = anomaly["amount"]
        new_balance = round(prev_balance + amount, 2)
        
        # Update transactions in place or insert
        anomaly_txn = {
            "transaction_id": f"TXN-ANOM-{target_date.strftime('%Y%m%d')}-{idx}",
            "date": target_date,
            "merchant": anomaly["merchant"],
            "category": anomaly["category"],
            "amount": amount,
            "balance": new_balance,
            "description": anomaly["description"]
        }
        transactions.insert(pos, anomaly_txn)
        
        # Recalculate subsequent balances
        running_bal = new_balance
        for p in range(pos + 1, len(transactions)):
            running_bal = round(running_bal + transactions[p]["amount"], 2)
            transactions[p]["balance"] = running_bal
            
    return transactions

def seed_database_if_empty(db: Session):
    existing_count = db.query(Transaction).count()
    if existing_count > 0:
        print(f"Database already contains {existing_count} transactions. Seeding skipped.")
        return
        
    print("Seeding database with 1000+ realistic transactions...")
    tx_data = generate_transactions(1000)
    
    db_transactions = []
    for tx in tx_data:
        db_txn = Transaction(
            transaction_id=tx["transaction_id"],
            date=tx["date"],
            merchant=tx["merchant"],
            category=tx["category"],
            amount=tx["amount"],
            balance=tx["balance"],
            description=tx["description"]
        )
        db_transactions.append(db_txn)
        
    # Bulk save
    db.bulk_save_objects(db_transactions)
    db.commit()
    print("Database seeding completed.")
