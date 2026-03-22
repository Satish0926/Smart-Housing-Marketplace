from datetime import UTC, datetime, timedelta
from pathlib import Path
from uuid import uuid4

from bson import ObjectId
from fastapi import HTTPException, UploadFile, status
from motor.motor_asyncio import AsyncIOMotorDatabase

from app.config import settings
from app.models.property import ExpireResponse, PendingSellerApprovalResponse, PropertyCreate, PropertyListResponse, PropertyPublic, PurchaseRequest, SellerApproveResponse, SellerRejectResponse
from app.repositories.property_repository import PropertyRepository
from app.repositories.user_repository import UserRepository
from app.utils.pdf_generator import generate_agreement_pdf


def _ensure_utc(dt: datetime | None) -> datetime | None:
    if dt is None:
        return None
    if dt.tzinfo is None:
        return dt.replace(tzinfo=UTC)
    return dt.astimezone(UTC)


def _doc_to_public(doc: dict) -> PropertyPublic:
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
        seller_name=doc.get("seller_name"),
        status=doc.get("status", "available"),
        is_available=bool(doc.get("is_available", doc.get("status", "available") == "available")),
        view_count=int(doc.get("view_count", 0)),
        agreement_url=doc.get("agreement_url"),
        payment_method=doc.get("payment_method"),
        visit_slot=_ensure_utc(doc.get("visit_slot")),
        reserved_for_user_id=doc.get("reserved_for_user_id"),
        reservation_source=doc.get("reservation_source"),
        pending_buyer_id=doc.get("pending_buyer_id"),
        pending_since=_ensure_utc(doc.get("pending_since")),
        created_at=_ensure_utc(doc["created_at"]) or doc["created_at"],
        purchased_at=_ensure_utc(doc.get("purchased_at")),
        resale_available_at=_ensure_utc(doc.get("resale_available_at")),
    )


async def save_property_images(images: list[UploadFile]) -> list[str]:
    image_urls: list[str] = []
    for image in images[:10]:
        if image is None or not image.filename:
            continue
        suffix = Path(image.filename).suffix.lower()
        if suffix not in {".jpg", ".jpeg", ".png", ".webp", ".svg"}:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Unsupported image type")

        filename = f"{uuid4()}{suffix}"
        output_path = settings.property_image_dir / filename
        output_path.parent.mkdir(parents=True, exist_ok=True)

        content = await image.read()
        if len(content) > 5 * 1024 * 1024:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Image too large, max 5MB per file")
        with open(output_path, "wb") as file_obj:
            file_obj.write(content)
        image_urls.append(f"/uploads/properties/{filename}")
    return image_urls


async def add_property(
    payload: PropertyCreate,
    owner_id: str,
    images: list[UploadFile],
    database: AsyncIOMotorDatabase,
) -> PropertyPublic:
    property_repo = PropertyRepository(database)
    user_repo = UserRepository(database)
    now = datetime.now(UTC)
    gallery_image_urls = await save_property_images(images)
    image_url = gallery_image_urls[0] if gallery_image_urls else None
    owner = await user_repo.find_user_by_id(owner_id)
    seller_name = owner.get("name") if owner else None
    doc = {
        "title": payload.title.strip(),
        "description": payload.description.strip(),
        "city": payload.city.strip(),
        "area_name": payload.area_name.strip(),
        "bhk": payload.bhk,
        "bathrooms": payload.bathrooms,
        "square_feet": payload.square_feet,
        "price": payload.price,
        "lifestyle_tags": payload.lifestyle_tags,
        "image_url": image_url,
        "gallery_image_urls": gallery_image_urls,
        "owner_id": owner_id,
        "current_owner_id": owner_id,
        "seller_name": seller_name,
        "status": "available",
        "is_available": True,
        "view_count": 0,
        "created_at": now,
        "updated_at": now,
        "purchased_at": None,
        "resale_available_at": None,
        "agreement_url": None,
        "payment_method": None,
        "visit_slot": None,
        "reserved_for_user_id": None,
        "reservation_source": None,
        "pending_buyer_id": None,
        "pending_since": None,
    }
    saved = await property_repo.create(doc)
    return _doc_to_public(saved)


def _get_sort(sort_by: str | None) -> list[tuple[str, int]]:
    mapping = {
        "newest": [("created_at", -1)],
        "price_low_high": [("price", 1)],
        "price_high_low": [("price", -1)],
        "most_viewed": [("view_count", -1), ("created_at", -1)],
    }
    return mapping.get(sort_by or "newest", [("created_at", -1)])


async def search_properties(
    database: AsyncIOMotorDatabase,
    city: str | None = None,
    bhk: int | None = None,
    bathrooms: int | None = None,
    min_price: float | None = None,
    max_price: float | None = None,
    lifestyle_tag: str | None = None,
    sort_by: str | None = "newest",
    page: int = 1,
    limit: int = 12,
) -> PropertyListResponse:
    query: dict = {"status": "available"}
    if city:
        query["city"] = {"$regex": city.strip(), "$options": "i"}
    if bhk is not None:
        query["bhk"] = bhk
    if bathrooms is not None:
        query["bathrooms"] = bathrooms
    if lifestyle_tag:
        query["lifestyle_tags"] = {"$in": [lifestyle_tag.strip().lower()]}
    if min_price is not None or max_price is not None:
        query["price"] = {}
        if min_price is not None:
            query["price"]["$gte"] = min_price
        if max_price is not None:
            query["price"]["$lte"] = max_price

    property_repo = PropertyRepository(database)
    skip = (page - 1) * limit
    docs, total = await property_repo.search(query, _get_sort(sort_by), skip, limit)
    total_pages = max(1, (total + limit - 1) // limit)
    return PropertyListResponse(
        items=[_doc_to_public(item) for item in docs],
        total=total,
        page=page,
        limit=limit,
        total_pages=total_pages,
    )


async def get_property_by_id(property_id: str, database: AsyncIOMotorDatabase) -> PropertyPublic:
    property_repo = PropertyRepository(database)
    user_repo = UserRepository(database)
    if not ObjectId.is_valid(property_id):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid property ID")
    doc = await property_repo.find_by_id(property_id)
    if not doc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Property not found")
    if not doc.get("seller_name"):
        owner = await user_repo.find_user_by_id(doc["current_owner_id"])
        if owner:
            doc["seller_name"] = owner.get("name")
    return _doc_to_public(doc)


async def track_property_view(property_id: str, user_id: str, database: AsyncIOMotorDatabase) -> None:
    property_repo = PropertyRepository(database)
    await property_repo.increment_view_count(property_id)
    await database["recently_viewed"].update_one(
        {"user_id": user_id, "property_id": property_id},
        {"$set": {"updated_at": datetime.now(UTC)}, "$setOnInsert": {"created_at": datetime.now(UTC)}},
        upsert=True,
    )


async def list_recently_viewed(user_id: str, database: AsyncIOMotorDatabase, limit: int = 8) -> list[PropertyPublic]:
    recent_cursor = (
        database["recently_viewed"]
        .find({"user_id": user_id})
        .sort([("updated_at", -1)])
        .limit(limit)
    )
    recent_docs = await recent_cursor.to_list(length=limit)
    if not recent_docs:
        return []

    property_ids = [ObjectId(rec["property_id"]) for rec in recent_docs if ObjectId.is_valid(rec["property_id"])]
    if not property_ids:
        return []

    property_repo = PropertyRepository(database)
    docs_cursor = property_repo.collection.find({"_id": {"$in": property_ids}})
    docs_list = await docs_cursor.to_list(length=limit)
    docs_map = {str(doc["_id"]): doc for doc in docs_list}

    return [_doc_to_public(docs_map[rec["property_id"]]) for rec in recent_docs if rec["property_id"] in docs_map]


async def list_trending(database: AsyncIOMotorDatabase, limit: int = 8) -> list[PropertyPublic]:
    property_repo = PropertyRepository(database)
    docs = await property_repo.find_trending(limit=limit)
    return [_doc_to_public(doc) for doc in docs]


async def list_lifestyle_tags(database: AsyncIOMotorDatabase) -> list[str]:
    property_repo = PropertyRepository(database)
    return await property_repo.list_lifestyle_tags(status="available")


async def list_purchased_properties(user_id: str, database: AsyncIOMotorDatabase, limit: int = 20) -> list[PropertyPublic]:
    property_repo = PropertyRepository(database)
    docs = await property_repo.find_purchased_by_user(user_id=user_id, limit=limit)
    return [_doc_to_public(doc) for doc in docs]


async def buy_property(
    property_id: str,
    buyer_id: str,
    database: AsyncIOMotorDatabase,
    purchase_request: PurchaseRequest | None = None,
) -> PendingSellerApprovalResponse:
    property_repo = PropertyRepository(database)
    user_repo = UserRepository(database)

    prop = await property_repo.find_by_id(property_id)
    if not prop:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Property not found")
    if prop.get("status") != "available":
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Property is not available for sale")
    if prop["current_owner_id"] == buyer_id:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Owner cannot buy own property")

    resale_available_at = _ensure_utc(prop.get("resale_available_at"))
    if resale_available_at and datetime.now(UTC) < resale_available_at:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Property cannot be sold before {resale_available_at.isoformat()}",
        )

    seller = await user_repo.find_user_by_id(prop["current_owner_id"])
    if not seller:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Seller not found")

    request_payload = purchase_request or PurchaseRequest()
    payment_method = request_payload.payment_method
    visit_slot = _ensure_utc(request_payload.visit_slot)
    if payment_method == "cash" and visit_slot is None:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Visit slot is required for cash payment")

    now = datetime.now(UTC)

    # Both card and cash → pending_seller_approval. Seller must confirm before ownership transfers.
    await property_repo.update_by_id(
        property_id,
        {
            "status": "pending_seller_approval",
            "is_available": False,
            "pending_buyer_id": buyer_id,
            "pending_since": now,
            "payment_method": payment_method,
            "visit_slot": visit_slot,
            "reservation_source": payment_method,
            "reserved_for_user_id": buyer_id,
            "buyer_name": request_payload.buyer_name or seller.get("name"),
            "updated_at": now,
        },
    )
    return PendingSellerApprovalResponse(
        property_id=property_id,
        buyer_id=buyer_id,
        payment_method=payment_method,
        visit_slot=visit_slot,
        owner_phone=seller.get("phone"),
        status="pending_seller_approval",
    )


async def seller_approve_sale(property_id: str, seller_id: str, database: AsyncIOMotorDatabase) -> SellerApproveResponse:
    """Seller confirms they received payment (card or cash) and approves ownership transfer."""
    property_repo = PropertyRepository(database)
    user_repo = UserRepository(database)

    prop = await property_repo.find_by_id(property_id)
    if not prop:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Property not found")
    if prop.get("status") != "pending_seller_approval":
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="No pending sale to approve on this property")
    if str(prop.get("current_owner_id", "")) != str(seller_id):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only the property owner can approve this sale")

    buyer_id = prop.get("pending_buyer_id")
    if not buyer_id:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="No pending buyer found")

    seller = await user_repo.find_user_by_id(seller_id)
    buyer = await user_repo.find_user_by_id(buyer_id)
    if not seller or not buyer:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Buyer or seller not found")

    now = datetime.now(UTC)
    resale_date = now + timedelta(days=180)
    agreement_filename = f"agreement_{property_id}_{buyer_id}_{uuid4()}.pdf"
    agreement_path = settings.agreement_dir / agreement_filename

    generate_agreement_pdf(
        output_path=agreement_path,
        property_title=prop["title"],
        property_city=prop["city"],
        property_area=prop["area_name"],
        price=float(prop["price"]),
        seller_name=seller["name"],
        buyer_name=prop.get("buyer_name") or buyer["name"],
        purchase_date=now.isoformat(),
        resale_date=resale_date.isoformat(),
    )

    await property_repo.update_by_id(
        property_id,
        {
            "owner_id": buyer_id,
            "current_owner_id": buyer_id,
            "status": "sold",
            "is_available": False,
            "purchased_at": now,
            "resale_available_at": resale_date,
            "agreement_url": f"/uploads/agreements/{agreement_filename}",
            "pending_buyer_id": None,
            "pending_since": None,
            "reserved_for_user_id": None,
            "reservation_source": None,
            "updated_at": now,
        },
    )
    return SellerApproveResponse(
        property_id=property_id,
        agreement_url=f"/uploads/agreements/{agreement_filename}",
        purchased_at=now,
        resale_available_at=resale_date,
    )


async def seller_reject_sale(property_id: str, seller_id: str, database: AsyncIOMotorDatabase) -> SellerRejectResponse:
    """Seller rejects the pending sale — property goes back to available (simulates refund)."""
    property_repo = PropertyRepository(database)

    prop = await property_repo.find_by_id(property_id)
    if not prop:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Property not found")
    if prop.get("status") != "pending_seller_approval":
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="No pending sale to reject on this property")
    if str(prop.get("current_owner_id", "")) != str(seller_id):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only the property owner can reject this sale")

    now = datetime.now(UTC)
    await property_repo.update_by_id(
        property_id,
        {
            "status": "available",
            "is_available": True,
            "pending_buyer_id": None,
            "pending_since": None,
            "payment_method": None,
            "visit_slot": None,
            "reserved_for_user_id": None,
            "reservation_source": None,
            "updated_at": now,
        },
    )
    return SellerRejectResponse(
        property_id=property_id,
        message="Sale rejected. Payment will be refunded to the buyer within 1 business day.",
    )


async def auto_expire_pending_sales(database: AsyncIOMotorDatabase, hours: int = 24) -> ExpireResponse:
    """Reset properties stuck in pending_seller_approval for longer than `hours`. Simulates auto-refund."""
    property_repo = PropertyRepository(database)
    cutoff = datetime.now(UTC) - timedelta(hours=hours)
    expired = await property_repo.find_expired_pending_sales(cutoff)

    now = datetime.now(UTC)
    for prop in expired:
        await property_repo.update_by_id(
            str(prop["_id"]),
            {
                "status": "available",
                "is_available": True,
                "pending_buyer_id": None,
                "pending_since": None,
                "payment_method": None,
                "visit_slot": None,
                "reserved_for_user_id": None,
                "reservation_source": None,
                "updated_at": now,
            },
        )
    return ExpireResponse(expired_count=len(expired))


async def mark_property_for_resale(property_id: str, owner_id: str, database: AsyncIOMotorDatabase) -> PropertyPublic:
    property_repo = PropertyRepository(database)
    prop = await property_repo.find_by_id(property_id)
    if not prop:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Property not found")
    if prop["current_owner_id"] != owner_id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only owner can relist property")

    resale_available_at = _ensure_utc(prop.get("resale_available_at"))
    if resale_available_at and datetime.now(UTC) < resale_available_at:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Resale is blocked until {resale_available_at.isoformat()}",
        )

    now = datetime.now(UTC)
    await property_repo.update_by_id(
        property_id,
        {
            "status": "available",
            "is_available": True,
            "reserved_for_user_id": None,
            "reservation_source": None,
            "updated_at": now,
        },
    )
    fresh = await property_repo.find_by_id(property_id)
    if not fresh:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Property not found after update")
    return _doc_to_public(fresh)
