from datetime import UTC, datetime

from bson import ObjectId
from fastapi import HTTPException, status
from motor.motor_asyncio import AsyncIOMotorDatabase

from app.models.emi import EMIApplicationPublic, EMIApplyRequest
from app.models.property import PropertyPublic
from app.repositories.emi_repository import EMIRepository
from app.repositories.property_repository import PropertyRepository


def _to_property_public(doc: dict) -> PropertyPublic:
    gallery = doc.get("gallery_image_urls", [])
    if not gallery and doc.get("image_url"):
        gallery = [doc["image_url"]]
    return PropertyPublic(
        id=str(doc["_id"]),
        title=doc["title"],
        description=doc["description"],
        city=doc["city"],
        area_name=doc["area_name"],
        bhk=doc["bhk"],
        bathrooms=doc["bathrooms"],
        square_feet=doc["square_feet"],
        price=float(doc["price"]),
        lifestyle_tags=doc.get("lifestyle_tags", []),
        image_url=doc.get("image_url"),
        gallery_image_urls=gallery,
        owner_id=doc.get("owner_id") or doc.get("current_owner_id"),
        current_owner_id=doc["current_owner_id"],
        status=doc.get("status", "available"),
        is_available=bool(doc.get("is_available", doc.get("status", "available") == "available")),
        view_count=int(doc.get("view_count", 0)),
        agreement_url=doc.get("agreement_url"),
        payment_method=doc.get("payment_method"),
        visit_slot=doc.get("visit_slot"),
        reserved_for_user_id=doc.get("reserved_for_user_id"),
        reservation_source=doc.get("reservation_source"),
        created_at=doc["created_at"],
        purchased_at=doc.get("purchased_at"),
        resale_available_at=doc.get("resale_available_at"),
    )


def calculate_emi(loan_amount: float, annual_rate: float, months: int) -> tuple[float, float, float]:
    principal = float(loan_amount)
    monthly_rate = (float(annual_rate) / 12) / 100

    if monthly_rate <= 0:
        monthly_emi = principal / months
        total_amount = monthly_emi * months
        return round(monthly_emi, 2), round(total_amount, 2), round(total_amount - principal, 2)

    growth = (1 + monthly_rate) ** months
    monthly_emi = (principal * monthly_rate * growth) / (growth - 1)
    total_amount = monthly_emi * months
    interest_amount = total_amount - principal
    return round(monthly_emi, 2), round(total_amount, 2), round(interest_amount, 2)


def get_approval_status(monthly_income: float, monthly_emi: float) -> str:
    threshold = max(120000, monthly_emi * 0.65)
    return "approved" if float(monthly_income) >= threshold else "pending"


def _to_application_public(doc: dict, property_doc: dict | None = None) -> EMIApplicationPublic:
    return EMIApplicationPublic(
        id=str(doc["_id"]),
        user_id=doc["user_id"],
        property_id=doc["property_id"],
        loan_amount=float(doc["loan_amount"]),
        interest_rate=float(doc["interest_rate"]),
        tenure=int(doc["tenure"]),
        monthly_emi=float(doc["monthly_emi"]),
        total_amount=float(doc["total_amount"]),
        interest_amount=float(doc["interest_amount"]),
        monthly_income=float(doc["monthly_income"]),
        employment_type=doc["employment_type"],
        company_name=doc["company_name"],
        full_name=doc["full_name"],
        email=doc["email"],
        phone=doc["phone"],
        status=doc["status"],
        property=_to_property_public(property_doc) if property_doc else None,
        created_at=doc["created_at"],
    )


async def apply_for_emi(
    payload: EMIApplyRequest,
    user_id: str,
    database: AsyncIOMotorDatabase,
) -> EMIApplicationPublic:
    property_repo = PropertyRepository(database)
    emi_repo = EMIRepository(database)

    property_doc = await property_repo.find_by_id(payload.property_id)
    if not property_doc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Property not found")
    if property_doc.get("status") != "available":
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Property is not available for EMI")
    if str(property_doc.get("current_owner_id")) == str(user_id):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Owner cannot apply EMI on own property")

    monthly_emi, total_amount, interest_amount = calculate_emi(payload.loan_amount, payload.interest_rate, payload.tenure)
    decision = get_approval_status(payload.monthly_income, monthly_emi)
    now = datetime.now(UTC)

    doc = {
        "user_id": user_id,
        "property_id": payload.property_id,
        "loan_amount": payload.loan_amount,
        "interest_rate": payload.interest_rate,
        "tenure": payload.tenure,
        "monthly_emi": monthly_emi,
        "total_amount": total_amount,
        "interest_amount": interest_amount,
        "monthly_income": payload.monthly_income,
        "employment_type": payload.employment_type,
        "company_name": payload.company_name,
        "full_name": payload.full_name,
        "email": payload.email,
        "phone": payload.phone,
        "status": decision,
        "created_at": now,
    }

    saved = await emi_repo.create(doc)

    if decision == "approved":
        await property_repo.update_by_id(
            payload.property_id,
            {
                "status": "reserved",
                "is_available": False,
                "reserved_for_user_id": user_id,
                "reservation_source": "emi",
                "payment_method": "emi",
                "updated_at": now,
            },
        )
        property_doc = await property_repo.find_by_id(payload.property_id)

    return _to_application_public(saved, property_doc)


async def get_emi_application(application_id: str, user_id: str, database: AsyncIOMotorDatabase) -> EMIApplicationPublic:
    emi_repo = EMIRepository(database)
    property_repo = PropertyRepository(database)

    doc = await emi_repo.find_by_id(application_id)
    if not doc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="EMI application not found")
    if str(doc["user_id"]) != str(user_id):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="You cannot access this EMI application")

    property_doc = await property_repo.find_by_id(doc["property_id"])
    return _to_application_public(doc, property_doc)


async def list_emi_applications(
    user_id: str,
    database: AsyncIOMotorDatabase,
    status_filter: str | None = None,
    limit: int = 20,
) -> list[EMIApplicationPublic]:
    emi_repo = EMIRepository(database)
    property_repo = PropertyRepository(database)

    docs = await emi_repo.find_by_user(user_id=user_id, status=status_filter, limit=limit)
    if not docs:
        return []

    property_ids = [ObjectId(doc["property_id"]) for doc in docs if ObjectId.is_valid(doc["property_id"])]
    props_cursor = property_repo.collection.find({"_id": {"$in": property_ids}})
    props_list = await props_cursor.to_list(length=len(property_ids))
    props_map = {str(p["_id"]): p for p in props_list}

    return [
        _to_application_public(doc, props_map.get(doc["property_id"]))
        for doc in docs
    ]
