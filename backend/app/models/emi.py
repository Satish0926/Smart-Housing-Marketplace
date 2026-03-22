from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.models.property import PropertyPublic


class EMIApplyRequest(BaseModel):
    property_id: str = Field(min_length=12, max_length=64)
    loan_amount: float = Field(gt=0)
    interest_rate: float = Field(gt=0, le=40)
    tenure: int = Field(ge=6, le=36)
    full_name: str = Field(min_length=2, max_length=120)
    email: str = Field(min_length=5, max_length=120)
    phone: str = Field(min_length=10, max_length=20)
    monthly_income: float = Field(gt=0)
    employment_type: str = Field(min_length=2, max_length=60)
    company_name: str = Field(min_length=2, max_length=120)

    @field_validator("tenure")
    @classmethod
    def validate_tenure(cls, value: int) -> int:
        if value not in {6, 12, 24, 36}:
            raise ValueError("tenure must be one of 6, 12, 24, or 36 months")
        return value

    @field_validator("interest_rate")
    @classmethod
    def validate_interest_rate(cls, value: float) -> float:
        cleaned = round(float(value), 2)
        if cleaned not in {8.0, 10.0}:
            raise ValueError("interest_rate must be either 8 or 10")
        return cleaned

    @field_validator("full_name", "email", "phone", "employment_type", "company_name")
    @classmethod
    def strip_text(cls, value: str) -> str:
        return value.strip()


class EMIApplicationPublic(BaseModel):
    id: str
    user_id: str
    property_id: str
    loan_amount: float
    interest_rate: float
    tenure: int
    monthly_emi: float
    total_amount: float
    interest_amount: float
    monthly_income: float
    employment_type: str
    company_name: str
    full_name: str
    email: str
    phone: str
    status: str
    property: PropertyPublic | None = None
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)
