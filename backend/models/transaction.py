from sqlalchemy import Column, Integer, String, Float, Boolean, Date
from database.connection import Base

class Transaction(Base):
    __tablename__ = "transactions"

    id = Column(Integer, primary_key=True, index=True)
    transaction_id = Column(String, unique=True, index=True, nullable=False)
    date = Column(Date, nullable=False)
    merchant = Column(String, nullable=False)
    category = Column(String, nullable=False)
    amount = Column(Float, nullable=False)
    balance = Column(Float, nullable=False)
    description = Column(String, nullable=True)
    
    # Anomaly detection results
    is_anomaly = Column(Boolean, default=False)
    anomaly_score = Column(Float, default=0.0)
