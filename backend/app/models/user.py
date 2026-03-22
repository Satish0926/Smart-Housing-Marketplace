from datetime import datetime
from pydantic import BaseModel, ConfigDict, EmailStr, Field


class UserInDB(BaseModel):
    id: str | None = Field(default=None, alias="_id")
    name: str
    email: EmailStr
    phone: str
    hashed_password: str
    role: str = "user"
    address: str | None = None
    is_active: bool = True
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(populate_by_name=True)


class UserPublic(BaseModel):
    id: str
    name: str
    email: EmailStr
    phone: str
    role: str
    address: str | None = None
    created_at: datetime
