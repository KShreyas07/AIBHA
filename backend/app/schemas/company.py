import uuid
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class CompanyBase(BaseModel):
    name: str = Field(min_length=1, max_length=200)
    industry: str = Field(min_length=1, max_length=120)
    country: str = Field(min_length=1, max_length=100)
    financial_year: str = Field(min_length=1, max_length=20)
    business_size: Literal["micro", "small", "medium"]
    employees: int = Field(0, ge=0)
    currency: Literal["INR", "USD", "EUR", "GBP", "JPY"] = "USD"  # the codes preprocessing.CURRENCY_TO_USD can convert


class CompanyCreate(CompanyBase):
    pass


class CompanyUpdate(BaseModel):  # currency is deliberately not editable: stored amounts are in it
    name: str | None = Field(None, min_length=1, max_length=200)
    industry: str | None = Field(None, min_length=1, max_length=120)
    country: str | None = Field(None, min_length=1, max_length=100)
    financial_year: str | None = Field(None, min_length=1, max_length=20)
    business_size: Literal["micro", "small", "medium"] | None = None
    employees: int | None = Field(None, ge=0)


class CompanyOut(CompanyBase):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    owner_id: uuid.UUID
    created_at: datetime
    updated_at: datetime
