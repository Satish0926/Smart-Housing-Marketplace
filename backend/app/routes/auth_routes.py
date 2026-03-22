from fastapi import APIRouter, Depends, HTTPException, status
from bson import ObjectId

from app.database import get_database
from app.models.auth import (
    ChangePasswordRequest,
    ForgotPasswordRequest,
    LoginRequest,
    LogoutRequest,
    ProfileUpdateRequest,
    RegisterRequest,
    ResetPasswordRequest,
    TokenPairResponse,
    TokenRefreshRequest,
)
from app.models.user import UserPublic
from app.services.auth_service import (
    change_password,
    forgot_password,
    login_user,
    logout_all_devices,
    logout_single_device,
    refresh_user_tokens,
    register_user,
    reset_password,
    update_profile,
)
from app.utils.dependencies import get_current_user
from app.utils.security import TokenError


router = APIRouter(prefix="/auth", tags=["Authentication"])


@router.post("/register", response_model=UserPublic, status_code=status.HTTP_201_CREATED)
async def register(payload: RegisterRequest):
    database = get_database()
    return await register_user(payload, database)


@router.post("/login", response_model=TokenPairResponse)
async def login(payload: LoginRequest):
    database = get_database()
    return await login_user(payload, database)


@router.post("/refresh", response_model=TokenPairResponse)
async def refresh_token(payload: TokenRefreshRequest):
    database = get_database()
    try:
        return await refresh_user_tokens(payload.refresh_token, database)
    except TokenError as exc:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid refresh token") from exc


@router.post("/logout")
async def logout(payload: LogoutRequest):
    database = get_database()
    try:
        await logout_single_device(payload.refresh_token, database)
    except TokenError as exc:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid refresh token") from exc
    return {"message": "Logged out from current device"}


@router.post("/logout-all")
async def logout_all(current_user: dict = Depends(get_current_user)):
    database = get_database()
    revoked = await logout_all_devices(current_user["id"], database)
    return {"message": "Logged out from all devices", "revoked_sessions": revoked}


@router.get("/me", response_model=UserPublic)
async def get_profile(current_user: dict = Depends(get_current_user)):
    database = get_database()
    user = await database["users"].find_one({"_id": ObjectId(current_user["id"])})
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")
    return UserPublic(
        id=str(user["_id"]),
        name=user["name"],
        email=user["email"],
        phone=user["phone"],
        role=user.get("role", "user"),
        address=user.get("address"),
        created_at=user["created_at"],
    )


@router.put("/me", response_model=UserPublic)
async def update_profile_route(payload: ProfileUpdateRequest, current_user: dict = Depends(get_current_user)):
    database = get_database()
    return await update_profile(
        user_id=current_user["id"],
        name=payload.name,
        phone=payload.phone,
        address=payload.address,
        database=database,
    )


@router.post("/forgot-password")
async def forgot_password_route(payload: ForgotPasswordRequest):
    database = get_database()
    token = await forgot_password(payload.email, database)
    # In production this token would be emailed. For demo we return it directly.
    return {"message": "If this email is registered, a reset token has been issued.", "reset_token": token}


@router.post("/reset-password")
async def reset_password_route(payload: ResetPasswordRequest):
    database = get_database()
    await reset_password(payload.token, payload.new_password, database)
    return {"message": "Password reset successfully. Please log in with your new password."}


@router.post("/change-password")
async def change_password_route(payload: ChangePasswordRequest, current_user: dict = Depends(get_current_user)):
    database = get_database()
    await change_password(
        user_id=current_user["id"],
        current_password=payload.current_password,
        new_password=payload.new_password,
        database=database,
    )
    return {"message": "Password updated. Please login again on all devices."}

