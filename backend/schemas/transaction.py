from datetime import date as DateType
from typing import List, Literal, Optional
from pydantic import BaseModel, ConfigDict, Field


class TransactionBase(BaseModel):
    transaction_id: str = Field(..., min_length=1, max_length=100)
    date: DateType
    merchant: str = Field(..., min_length=1, max_length=150)
    category: str = Field(..., min_length=1, max_length=100)
    amount: float
    balance: float
    description: Optional[str] = Field(default=None, max_length=500)


class TransactionCreate(TransactionBase):
    transaction_id: Optional[str] = Field(default=None, max_length=100)
    balance: Optional[float] = None


class TransactionUpdate(BaseModel):
    date: Optional[DateType] = None
    merchant: Optional[str] = Field(default=None, min_length=1, max_length=150)
    category: Optional[str] = Field(default=None, min_length=1, max_length=100)
    amount: Optional[float] = None
    balance: Optional[float] = None
    description: Optional[str] = Field(default=None, max_length=500)


class AnomalyReviewRequest(BaseModel):
    status: Literal["pending", "confirmed", "dismissed"]
    review_note: Optional[str] = Field(default=None, max_length=500)


class TransactionResponse(TransactionBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    is_anomaly: bool
    anomaly_score: float
    anomaly_status: str = "pending"
    anomaly_reason: Optional[str] = None
    review_note: Optional[str] = None


class PaginatedTransactionsResponse(BaseModel):
    items: List[TransactionResponse]
    total: int
    page: int
    page_size: int
    total_pages: int


class TransactionMetaResponse(BaseModel):
    categories: List[str]
    merchants: List[str]
    min_date: Optional[str] = None
    max_date: Optional[str] = None
    total_transactions: int


class ChatRequest(BaseModel):
    question: str = Field(..., min_length=1, max_length=1000)


class ChatSource(BaseModel):
    transaction_id: str
    date: str
    merchant: str
    category: str = ""
    amount: float
    description: Optional[str] = None


class ChatResponse(BaseModel):
    answer: str
    sources: List[ChatSource]
    confidence_score: float
    engine: str = "local-hybrid-engine"
    computed_metrics: List[str] = []


class KPIStats(BaseModel):
    total_transactions: int
    total_income: float = 0.0
    total_spending: float
    net_cash_flow: float = 0.0
    savings_rate: float = 0.0
    average_spending: float
    anomalies_count: int
    pending_anomalies: int = 0
    recurring_monthly_estimate: float = 0.0


class SpendTrend(BaseModel):
    month: str
    spending: float
    income: float
    net: float = 0.0


class CategorySpend(BaseModel):
    category: str
    amount: float
    percentage: float
    count: int = 0


class MerchantSpend(BaseModel):
    merchant: str
    amount: float
    count: int = 0


class RecurringExpense(BaseModel):
    merchant: str
    category: str
    average_amount: float
    cadence: str
    occurrences: int
    last_date: str
    annual_estimate: float


class AnalyticsResponse(BaseModel):
    kpis: KPIStats
    monthly_spending: List[SpendTrend]
    category_distribution: List[CategorySpend]
    top_merchants: List[MerchantSpend]
    detected_recurring: List[RecurringExpense] = []
    timeframe: str = "all"


class HealthResponse(BaseModel):
    status: str
    database: str
    database_dialect: str = "sqlite"
    faiss_status: str
    llm_configured: bool
    llm_model: str
    auth_enabled: bool = True
    version: str = "2.0.0"
