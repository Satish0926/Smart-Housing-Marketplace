from fastapi import APIRouter, Depends, Query, status

from app.database import get_database
from app.models.emi import EMIApplicationPublic, EMIApplyRequest
from app.services.emi_service import apply_for_emi, get_emi_application, list_emi_applications
from app.utils.dependencies import get_current_user


router = APIRouter(prefix="/emi", tags=["EMI"])


@router.post("/apply", response_model=EMIApplicationPublic, status_code=status.HTTP_201_CREATED)
async def apply_emi(payload: EMIApplyRequest, current_user: dict = Depends(get_current_user)):
    database = get_database()
    return await apply_for_emi(payload=payload, user_id=current_user["id"], database=database)


@router.get("/applications/me", response_model=list[EMIApplicationPublic])
async def my_emi_applications(
    current_user: dict = Depends(get_current_user),
    status_filter: str | None = Query(default=None, alias="status"),
    limit: int = Query(default=20, ge=1, le=50),
):
    database = get_database()
    return await list_emi_applications(
        user_id=current_user["id"],
        database=database,
        status_filter=status_filter,
        limit=limit,
    )


@router.get("/applications/{application_id}", response_model=EMIApplicationPublic)
async def emi_application_detail(application_id: str, current_user: dict = Depends(get_current_user)):
    database = get_database()
    return await get_emi_application(application_id=application_id, user_id=current_user["id"], database=database)
