import json

from fastapi import APIRouter, Body, Depends, File, Form, HTTPException, Query, UploadFile, status

from app.database import get_database
from app.models.property import ExpireResponse, PendingSellerApprovalResponse, PropertyCreate, PropertyListResponse, PropertyPublic, PurchaseRequest, SellerApproveResponse, SellerRejectResponse
from app.services.property_service import (
    add_property,
    auto_expire_pending_sales,
    buy_property,
    get_property_by_id,
    list_lifestyle_tags,
    list_purchased_properties,
    list_recently_viewed,
    list_trending,
    mark_property_for_resale,
    search_properties,
    seller_approve_sale,
    seller_reject_sale,
    track_property_view,
)
from app.utils.dependencies import get_current_user, require_roles


router = APIRouter(prefix="/properties", tags=["Properties"])


def _parse_lifestyle_tags(raw_value: str) -> list[str]:
    text = (raw_value or "").strip()
    if not text:
        return []

    try:
        parsed = json.loads(text)
    except json.JSONDecodeError:
        return [item.strip() for item in text.split(",") if item.strip()]

    if isinstance(parsed, list):
        return [str(item).strip() for item in parsed if str(item).strip()]

    if isinstance(parsed, str):
        return [item.strip() for item in parsed.split(",") if item.strip()]

    raise HTTPException(
        status_code=status.HTTP_400_BAD_REQUEST,
        detail='lifestyle_tags must be a JSON array or comma-separated string, e.g. ["metro","gated"]',
    )


@router.post("", response_model=PropertyPublic, status_code=status.HTTP_201_CREATED)
async def create_property(
    title: str = Form(...),
    description: str = Form(...),
    city: str = Form(...),
    area_name: str = Form(...),
    bhk: int = Form(...),
    bathrooms: int = Form(...),
    square_feet: int = Form(...),
    price: float = Form(...),
    lifestyle_tags: str = Form("[]"),
    images: list[UploadFile] = File(default=[]),
    image: UploadFile | None = File(default=None),
    current_user: dict = Depends(get_current_user),
):
    database = get_database()
    tags = _parse_lifestyle_tags(lifestyle_tags)

    payload = PropertyCreate(
        title=title,
        description=description,
        city=city,
        area_name=area_name,
        bhk=bhk,
        bathrooms=bathrooms,
        square_feet=square_feet,
        price=price,
        lifestyle_tags=tags,
    )
    uploaded_images = list(images)
    if image is not None:
        uploaded_images.insert(0, image)
    return await add_property(payload, current_user["id"], uploaded_images, database)


@router.get("", response_model=PropertyListResponse)
async def list_properties(
    city: str | None = Query(default=None),
    bhk: int | None = Query(default=None, ge=1, le=15),
    bathrooms: int | None = Query(default=None, ge=1, le=15),
    min_price: float | None = Query(default=None, ge=0),
    max_price: float | None = Query(default=None, ge=0),
    lifestyle_tag: str | None = Query(default=None),
    sort_by: str | None = Query(default="newest"),
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=12, ge=1, le=50),
):
    database = get_database()
    return await search_properties(
        database=database,
        city=city,
        bhk=bhk,
        bathrooms=bathrooms,
        min_price=min_price,
        max_price=max_price,
        lifestyle_tag=lifestyle_tag,
        sort_by=sort_by,
        page=page,
        limit=limit,
    )


@router.get("/user/pending-approvals", response_model=list[PropertyPublic])
async def pending_approvals(current_user: dict = Depends(get_current_user)):
    """Properties where the current user is the seller and a buyer is awaiting approval."""
    database = get_database()
    docs = await database["properties"].find(
        {"current_owner_id": current_user["id"], "status": "pending_seller_approval"}
    ).to_list(length=20)
    from app.services.property_service import _doc_to_public
    return [_doc_to_public(doc) for doc in docs]


@router.get("/user/recently-viewed", response_model=list[PropertyPublic])
async def recently_viewed(current_user: dict = Depends(get_current_user)):
    database = get_database()
    return await list_recently_viewed(user_id=current_user["id"], database=database)


@router.get("/trending", response_model=list[PropertyPublic])
async def trending_properties(limit: int = Query(default=8, ge=1, le=20)):
    database = get_database()
    return await list_trending(database=database, limit=limit)


@router.get("/user/purchased", response_model=list[PropertyPublic])
async def purchased_properties(current_user: dict = Depends(get_current_user), limit: int = Query(default=20, ge=1, le=50)):
    database = get_database()
    return await list_purchased_properties(user_id=current_user["id"], database=database, limit=limit)


@router.get("/lifestyle-tags", response_model=list[str])
async def lifestyle_tags():
    database = get_database()
    return await list_lifestyle_tags(database=database)


@router.get("/{property_id}", response_model=PropertyPublic)
async def get_property(property_id: str):
    database = get_database()
    return await get_property_by_id(property_id, database)


@router.post("/{property_id}/view")
async def track_view(property_id: str, current_user: dict = Depends(get_current_user)):
    database = get_database()
    await track_property_view(property_id=property_id, user_id=current_user["id"], database=database)
    return {"message": "View tracked"}


@router.post("/{property_id}/buy", response_model=PendingSellerApprovalResponse)
async def purchase_property(
    property_id: str,
    payload: PurchaseRequest | None = Body(default=None),
    current_user: dict = Depends(get_current_user),
):
    database = get_database()
    return await buy_property(property_id, current_user["id"], database, payload)


@router.post("/{property_id}/seller-approve", response_model=SellerApproveResponse)
async def seller_approve_route(property_id: str, current_user: dict = Depends(get_current_user)):
    """Seller confirms payment received and approves ownership transfer (card or cash)."""
    database = get_database()
    return await seller_approve_sale(property_id, current_user["id"], database)


@router.post("/{property_id}/seller-reject", response_model=SellerRejectResponse)
async def seller_reject_route(property_id: str, current_user: dict = Depends(get_current_user)):
    """Seller rejects the pending sale — property returns to available and buyer is refunded."""
    database = get_database()
    return await seller_reject_sale(property_id, current_user["id"], database)


@router.post("/admin/expire-pending", response_model=ExpireResponse)
async def expire_pending_route(hours: int = Query(default=24, ge=1), current_user: dict = Depends(require_roles(["admin"]))):
    """Expire pending sales older than `hours` hours and reset them to available (auto-refund)."""
    database = get_database()
    return await auto_expire_pending_sales(database, hours=hours)


@router.post("/{property_id}/resell", response_model=PropertyPublic)
async def resell_property(property_id: str, current_user: dict = Depends(get_current_user)):
    database = get_database()
    return await mark_property_for_resale(property_id, current_user["id"], database)
