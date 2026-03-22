import asyncio
from datetime import UTC, datetime

from bson import ObjectId
from motor.motor_asyncio import AsyncIOMotorDatabase
from pymongo.errors import AutoReconnect, NetworkTimeout, ServerSelectionTimeoutError


class UserRepository:
    def __init__(self, database: AsyncIOMotorDatabase):
        self.users = database["users"]
        self.sessions = database["sessions"]

    async def _run_with_retry(self, operation, retries: int = 3, delay_seconds: float = 0.25):
        last_error: Exception | None = None
        for attempt in range(1, retries + 1):
            try:
                return await operation()
            except (AutoReconnect, NetworkTimeout, ServerSelectionTimeoutError) as exc:
                last_error = exc
                if attempt >= retries:
                    raise
                await asyncio.sleep(delay_seconds)
        if last_error:
            raise last_error

    async def find_user_by_email(self, email: str) -> dict | None:
        return await self._run_with_retry(lambda: self.users.find_one({"email": email.lower()}))

    async def find_user_by_id(self, user_id: str) -> dict | None:
        if not ObjectId.is_valid(user_id):
            return None
        return await self._run_with_retry(lambda: self.users.find_one({"_id": ObjectId(user_id)}))

    async def create_user(self, payload: dict) -> dict:
        result = await self._run_with_retry(lambda: self.users.insert_one(payload))
        payload["_id"] = result.inserted_id
        return payload

    async def update_user(self, user_id: str, updates: dict) -> bool:
        if not ObjectId.is_valid(user_id):
            return False
        updates["updated_at"] = datetime.now(UTC)
        result = await self._run_with_retry(lambda: self.users.update_one({"_id": ObjectId(user_id)}, {"$set": updates}))
        return result.modified_count > 0
