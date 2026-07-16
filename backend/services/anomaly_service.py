import pandas as pd
import numpy as np
from sklearn.ensemble import IsolationForest
from sklearn.preprocessing import LabelEncoder
from sqlalchemy.orm import Session
from models.transaction import Transaction

def retrain_anomaly_detector(db: Session):
    """
    Retrieves all transactions, trains an Isolation Forest model, 
    and updates the anomaly flags and scores in the database.
    """
    # 1. Fetch transactions
    tx_list = db.query(Transaction).all()
    if len(tx_list) < 15:
        # Not enough data to train Isolation Forest reliably
        print("Not enough transactions to run anomaly detection. Minimum required: 15")
        return
    
    # 2. Build DataFrame
    data = []
    for tx in tx_list:
        data.append({
            "id": tx.id,
            "date": tx.date,
            "merchant": tx.merchant,
            "category": tx.category,
            "amount": tx.amount
        })
    df = pd.DataFrame(data)
    
    # 3. Feature Engineering
    # A. Daily spending: total negative transactions on that day
    expenses_df = df[df["amount"] < 0].copy()
    daily_spend = expenses_df.groupby("date")["amount"].sum().abs().reset_index()
    daily_spend.rename(columns={"amount": "daily_spending"}, inplace=True)
    
    # B. Daily frequency: total transactions on that day
    daily_freq = df.groupby("date")["id"].count().reset_index()
    daily_freq.rename(columns={"id": "daily_frequency"}, inplace=True)
    
    # Merge features back to main DataFrame
    df = df.merge(daily_spend, on="date", how="left").fillna({"daily_spending": 0.0})
    df = df.merge(daily_freq, on="date", how="left").fillna({"daily_frequency": 1})
    
    # C. Label encode categorical fields
    le_merchant = LabelEncoder()
    df["merchant_encoded"] = le_merchant.fit_transform(df["merchant"])
    
    le_category = LabelEncoder()
    df["category_encoded"] = le_category.fit_transform(df["category"])
    
    # Features for Isolation Forest
    # We focus on amount, daily spending total, daily frequency, and the category/merchant codes
    features = ["amount", "daily_spending", "daily_frequency", "merchant_encoded", "category_encoded"]
    X = df[features].values
    
    # 4. Train Isolation Forest
    # Contamination set to 2% to flag highly unusual transactions
    model = IsolationForest(
        n_estimators=100, 
        contamination=0.02, 
        random_state=42
    )
    
    # Fit and predict (-1 for anomalies, 1 for normal)
    predictions = model.fit_predict(X)
    
    # The decision function returns scores where negative values represent anomalies.
    # We convert it so that a higher positive score means more anomalous.
    decision_scores = model.decision_function(X)
    anomaly_scores = -decision_scores
    
    # Normalize anomaly score to be roughly between 0 and 1 for easier interpretation
    min_score = np.min(anomaly_scores)
    max_score = np.max(anomaly_scores)
    if max_score > min_score:
        normalized_scores = (anomaly_scores - min_score) / (max_score - min_score)
    else:
        normalized_scores = np.zeros_like(anomaly_scores)
        
    # 5. Save results back to database
    # Create map for quick updating
    id_to_anomaly = {}
    for idx, row in df.iterrows():
        id_to_anomaly[int(row["id"])] = {
            "is_anomaly": bool(predictions[idx] == -1),
            "anomaly_score": float(normalized_scores[idx])
        }
        
    # Update transactions
    for tx in tx_list:
        res = id_to_anomaly.get(tx.id)
        if res:
            tx.is_anomaly = res["is_anomaly"]
            tx.anomaly_score = res["anomaly_score"]
            
    db.commit()
    print(f"Anomaly detection complete. Flagged {sum(1 for val in predictions if val == -1)} transactions as anomalous.")
