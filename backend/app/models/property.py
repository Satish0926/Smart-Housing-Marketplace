from datetime import datetime
from pydantic import BaseModel, ConfigDict, Field, field_validator


class PropertyCreate(BaseModel):
    title: str = Field(min_length=3, max_length=120)
    description: str = Field(min_length=10, max_length=2000)
    city: str = Field(min_length=2, max_length=80)
    area_name: str = Field(min_length=2, max_length=120)
    bhk: int = Field(ge=1, le=15)
    bathrooms: int = Field(ge=1, le=15)
    square_feet: int = Field(ge=100, le=100000)
    price: float = Field(gt=0)
    lifestyle_tags: list[str] = Field(default_factory=list)

    @field_validator("lifestyle_tags")
    @classmethod
    def normalize_tags(cls, value: list[str]) -> list[str]:
        cleaned = []
        for item in value:
            token = item.strip().lower()
            if token:
                cleaned.append(token)
        return cleaned[:15]


class PropertySearchQuery(BaseModel):
    city: str | None = None
    bhk: int | None = Field(default=None, ge=1, le=15)
    bathrooms: int | None = Field(default=None, ge=1, le=15)
    min_price: float | None = Field(default=None, ge=0)
    max_price: float | None = Field(default=None, ge=0)
    lifestyle_tag: str | None = None
    sort_by: str | None = "newest"
    page: int = Field(default=1, ge=1)
    limit: int = Field(default=12, ge=1, le=50)


class PropertyPublic(BaseModel):
    id: str
    title: str
    description: str
    city: str
    area_name: str
    bhk: int
    bathrooms: int
    square_feet: int
    price: float
    lifestyle_tags: list[str]
    image_url: str | None
    gallery_image_urls: list[str] = Field(default_factory=list)
    owner_id: str | None = None
    current_owner_id: str
    seller_name: str | None = None
    status: str
    is_available: bool = True
    view_count: int = 0
    agreement_url: str | None = None
    payment_method: str | None = None
    visit_slot: datetime | None = None
    reserved_for_user_id: str | None = None
    reservation_source: str | None = None
    pending_buyer_id: str | None = None
    pending_since: datetime | None = None
    created_at: datetime
    purchased_at: datetime | None = None
    resale_available_at: datetime | None = None

    model_config = ConfigDict(from_attributes=True)


class PurchaseResponse(BaseModel):
    property_id: str
    buyer_id: str
    agreement_url: str | None = None
    purchased_at: datetime | None = None
    resale_available_at: datetime | None = None
    payment_method: str = "card"
    visit_slot: datetime | None = None
    owner_phone: str | None = None
    status: str = "sold"


class PendingSellerApprovalResponse(BaseModel):
    property_id: str
    buyer_id: str
    payment_method: str
    visit_slot: datetime | None = None
    owner_phone: str | None = None
    status: str = "pending_seller_approval"


class SellerApproveResponse(BaseModel):
    property_id: str
    agreement_url: str
    purchased_at: datetime
    resale_available_at: datetime


class SellerRejectResponse(BaseModel):
    property_id: str
    message: str


class ExpireResponse(BaseModel):
    expired_count: int


class CashConfirmResponse(BaseModel):
    property_id: str
    buyer_id: str
    agreement_url: str
    purchased_at: datetime
    resale_available_at: datetime


class PurchaseRequest(BaseModel):
    payment_method: str = "card"
    visit_slot: datetime | None = None
    buyer_name: str | None = None

    @field_validator("payment_method")
    @classmethod
    def validate_payment_method(cls, value: str) -> str:
        cleaned = value.strip().lower()
        if cleaned not in {"card", "cash"}:
            raise ValueError("payment_method must be either card or cash")
        return cleaned


class PropertyListResponse(BaseModel):
    items: list[PropertyPublic]
    total: int
    page: int
    limit: int
    total_pages: int
