from typing import List, Optional
from pydantic import BaseModel, ConfigDict, Field


class BudgetCreate(BaseModel):
    category: str = Field(..., min_length=1, max_length=100)
    monthly_limit: float = Field(..., gt=0)


class BudgetUpdate(BaseModel):
    monthly_limit: float = Field(..., gt=0)


class BudgetItemResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    category: str
    monthly_limit: float
    spent: float
    remaining: float
    utilization_pct: float
    status: str  # on_track | warning | exceeded


class BudgetSummaryResponse(BaseModel):
    month: str
    total_budgeted: float
    total_spent: float
    overall_utilization_pct: float
    items: List[BudgetItemResponse]
    available_months: List[str]
    suggested_categories: List[str]
    top_overspent: Optional[str] = None

