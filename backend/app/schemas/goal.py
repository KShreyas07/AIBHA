import uuid
from datetime import date, datetime

from pydantic import BaseModel, ConfigDict, Field, model_validator


class GoalCreate(BaseModel):
    label: str = Field(min_length=1, max_length=200)
    metric: str  # revenue/profit/expenses/cash_flow
    target_value: float
    target_date: date

    @model_validator(mode="after")
    def _sensible_target(self) -> "GoalCreate":
        if self.target_date <= date.today():
            raise ValueError("Target date must be in the future")
        if self.metric != "profit" and self.target_value <= 0:  # only profit can sensibly aim below zero (cutting a loss)
            raise ValueError("Target value must be greater than zero")
        return self


class GoalOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    label: str
    metric: str
    target_value: float
    target_date: date
    baseline_value: float
    current_value: float
    progress_pct: float
    achieved: bool
    on_track: bool | None = None
    projected_value: float | None = None
    created_at: datetime
