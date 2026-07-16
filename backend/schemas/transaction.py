from pydantic import BaseModel
from datetime import date
from typing import List, Optional, Dict, Any

class TransactionBase(BaseModel):
    transaction_id: str
    date: date
    merchant: str
    category: str
    amount: float
    balance: float
    description: Optional[str] = None

class TransactionCreate(TransactionBase):
    pass

class TransactionResponse(TransactionBase):
    id: int
    is_anomaly: bool
    anomaly_score: float

    class Config:
        from_attributes = True

class ChatRequest(BaseModel):
    question: str

class ChatSource(BaseModel):
    transaction_id: str
    date: str
    merchant: str
    amount: float
    description: Optional[str] = None

class ChatResponse(BaseModel):
    answer: str
    sources: List[ChatSource]
    confidence_score: float

class KPIStats(BaseModel):
    total_transactions: int
    total_spending: float
    average_spending: float
    anomalies_count: int

class SpendTrend(BaseModel):
    month: str
    spending: float
    income: float

class CategorySpend(BaseModel):
    category: str
    amount: float
    percentage: float

class MerchantSpend(BaseModel):
    merchant: str
    amount: float

class AnalyticsResponse(BaseModel):
    kpis: KPIStats
    monthly_spending: List[SpendTrend]
    category_distribution: List[CategorySpend]
    top_merchants: List[MerchantSpend]

class HealthResponse(BaseModel):
    status: str
    database: str
    faiss_status: str
    llm_configured: bool
    llm_model: str
