import hashlib
import secrets
from datetime import UTC, datetime, timedelta

from bson import ObjectId
from fastapi import HTTPException, status
from motor.motor_asyncio import AsyncIOMotorDatabase

from app.models.auth import LoginRequest, RegisterRequest, TokenPairResponse
from app.models.user import UserPublic
from app.repositories.user_repository import UserRepository
from app.utils.security import (
    TokenError,
    create_access_token,
    create_refresh_token,
    decode_token,
    hash_password,
    hash_refresh_token,
    verify_password,
)


def _parse_user_public(user_doc: dict) -> UserPublic:
    return UserPublic(
        id=str(user_doc["_id"]),
        name=user_doc["name"],
        email=user_doc["email"],
        phone=user_doc["phone"],
        role=user_doc.get("role", "user"),
        address=user_doc.get("address"),
        created_at=user_doc["created_at"],
    )


async def register_user(payload: RegisterRequest, database: AsyncIOMotorDatabase) -> UserPublic:
    user_repo = UserRepository(database)
    existing = await user_repo.find_user_by_email(payload.email.lower())
    if existing:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Email is already registered")

    now = datetime.now(UTC)
    doc = {
        "name": payload.name.strip(),
        "email": payload.email.lower(),
        "phone": payload.phone.strip(),
        "hashed_password": hash_password(payload.password),
        "role": "user",
        "is_active": True,
        "created_at": now,
        "updated_at": now,
    }
    doc = await user_repo.create_user(doc)
    return _parse_user_public(doc)


async def login_user(payload: LoginRequest, database: AsyncIOMotorDatabase) -> TokenPairResponse:
    user_repo = UserRepository(database)
    sessions = database["sessions"]

    user = await user_repo.find_user_by_email(payload.email.lower())
    if not user or not verify_password(payload.password, user["hashed_password"]):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid credentials")
    if not user.get("is_active", True):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="User account is disabled")

    user_id = str(user["_id"])
    access_token = create_access_token(subject=user_id, role=user.get("role", "user"))
    refresh_token, jti, refresh_expire = create_refresh_token(subject=user_id)
    now = datetime.now(UTC)
    await sessions.insert_one(
        {
            "user_id": user_id,
            "jti": jti,
            "token_hash": hash_refresh_token(refresh_token),
            "expires_at": refresh_expire,
            "revoked": False,
            "created_at": now,
            "updated_at": now,
        }
    )
    return TokenPairResponse(access_token=access_token, refresh_token=refresh_token)


async def refresh_user_tokens(refresh_token: str, database: AsyncIOMotorDatabase) -> TokenPairResponse:
    sessions = database["sessions"]
    user_repo = UserRepository(database)

    payload = decode_token(refresh_token)
    if payload.get("type") != "refresh":
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid token type")

    user_id = payload.get("sub")
    jti = payload.get("jti")
    if not user_id or not jti:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid refresh token payload")

    session = await sessions.find_one(
        {
            "user_id": user_id,
            "jti": jti,
            "token_hash": hash_refresh_token(refresh_token),
            "revoked": False,
            "expires_at": {"$gt": datetime.now(UTC)},
        }
    )
    if not session:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Refresh session not found")

    user = await user_repo.find_user_by_id(user_id)
    if user and not user.get("is_active", True):
        user = None
    if not user:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User no longer active")

    access_token = create_access_token(subject=user_id, role=user.get("role", "user"))
    new_refresh_token, new_jti, refresh_expire = create_refresh_token(subject=user_id)

    now = datetime.now(UTC)
    await sessions.update_one({"_id": session["_id"]}, {"$set": {"revoked": True, "updated_at": now}})
    await sessions.insert_one(
        {
            "user_id": user_id,
            "jti": new_jti,
            "token_hash": hash_refresh_token(new_refresh_token),
            "expires_at": refresh_expire,
            "revoked": False,
            "created_at": now,
            "updated_at": now,
        }
    )
    return TokenPairResponse(access_token=access_token, refresh_token=new_refresh_token)


async def logout_single_device(refresh_token: str, database: AsyncIOMotorDatabase) -> None:
    sessions = database["sessions"]
    payload = decode_token(refresh_token)
    if payload.get("type") != "refresh":
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid token type")

    user_id = payload.get("sub")
    jti = payload.get("jti")
    if not user_id or not jti:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid refresh token payload")

    result = await sessions.update_one(
        {
            "user_id": user_id,
            "jti": jti,
            "token_hash": hash_refresh_token(refresh_token),
            "revoked": False,
        },
        {"$set": {"revoked": True, "updated_at": datetime.now(UTC)}},
    )
    if result.modified_count == 0:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Session not found")


async def logout_all_devices(user_id: str, database: AsyncIOMotorDatabase) -> int:
    sessions = database["sessions"]
    result = await sessions.update_many(
        {"user_id": user_id, "revoked": False},
        {"$set": {"revoked": True, "updated_at": datetime.now(UTC)}},
    )
    return result.modified_count


async def update_profile(user_id: str, name: str, phone: str, address: str | None, database: AsyncIOMotorDatabase) -> UserPublic:
    user_repo = UserRepository(database)
    update_data = {"name": name.strip(), "phone": phone.strip()}
    if address is not None:
        update_data["address"] = address.strip()
    updated = await user_repo.update_user(user_id, update_data)
    if not updated:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")
    user = await user_repo.find_user_by_id(user_id)
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")
    return _parse_user_public(user)


async def change_password(
    user_id: str,
    current_password: str,
    new_password: str,
    database: AsyncIOMotorDatabase,
) -> None:
    user_repo = UserRepository(database)
    user = await user_repo.find_user_by_id(user_id)
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")
    if not verify_password(current_password, user["hashed_password"]):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Current password is incorrect")
    if verify_password(new_password, user["hashed_password"]):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="New password must be different from current password",
        )
    await user_repo.update_user(user_id, {"hashed_password": hash_password(new_password)})
    await database["sessions"].update_many(
        {"user_id": user_id, "revoked": False},
        {"$set": {"revoked": True, "updated_at": datetime.now(UTC)}},
    )


async def forgot_password(email: str, database: AsyncIOMotorDatabase) -> str:
    user_repo = UserRepository(database)
    user = await user_repo.find_user_by_email(email.lower())
    # Always return success to avoid email enumeration
    if not user:
        return "ok"
    token = secrets.token_urlsafe(32)
    expires_at = datetime.now(UTC) + timedelta(hours=1)
    await database["password_resets"].delete_many({"user_id": str(user["_id"])})
    await database["password_resets"].insert_one({
        "user_id": str(user["_id"]),
        "token_hash": hashlib.sha256(token.encode()).hexdigest(),
        "expires_at": expires_at,
        "used": False,
        "created_at": datetime.now(UTC),
    })
    return token


async def reset_password(token: str, new_password: str, database: AsyncIOMotorDatabase) -> None:
    token_hash = hashlib.sha256(token.encode()).hexdigest()
    record = await database["password_resets"].find_one({
        "token_hash": token_hash,
        "used": False,
        "expires_at": {"$gt": datetime.now(UTC)},
    })
    if not record:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid or expired reset token")
    user_repo = UserRepository(database)
    user = await user_repo.find_user_by_id(record["user_id"])
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")
    if verify_password(new_password, user["hashed_password"]):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="New password must be different from your current password")
    now = datetime.now(UTC)
    await user_repo.update_user(record["user_id"], {"hashed_password": hash_password(new_password), "updated_at": now})
    await database["password_resets"].update_one({"_id": record["_id"]}, {"$set": {"used": True}})
    await database["sessions"].update_many(
        {"user_id": record["user_id"], "revoked": False},
        {"$set": {"revoked": True, "updated_at": now}},
    )


async def get_user_from_access_token(token: str, database: AsyncIOMotorDatabase) -> dict:
    try:
        payload = decode_token(token)
    except TokenError as exc:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid access token") from exc

    if payload.get("type") != "access":
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid token type")

    user_id = payload.get("sub")
    if not user_id or not ObjectId.is_valid(user_id):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid token subject")

    user_repo = UserRepository(database)
    user = await user_repo.find_user_by_id(user_id)
    if not user or not user.get("is_active", True):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User not found")
    return user
