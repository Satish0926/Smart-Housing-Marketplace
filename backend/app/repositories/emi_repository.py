import asyncio

from bson import ObjectId
from motor.motor_asyncio import AsyncIOMotorDatabase
from pymongo.errors import AutoReconnect, NetworkTimeout, ServerSelectionTimeoutError


class EMIRepository:
    def __init__(self, database: AsyncIOMotorDatabase):
        self.collection = database["emiApplications"]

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

    async def create(self, payload: dict) -> dict:
        result = await self._run_with_retry(lambda: self.collection.insert_one(payload))
        payload["_id"] = result.inserted_id
        return payload

    async def find_by_id(self, application_id: str) -> dict | None:
        if not ObjectId.is_valid(application_id):
            return None
        return await self._run_with_retry(lambda: self.collection.find_one({"_id": ObjectId(application_id)}))

    async def find_by_user(self, user_id: str, status: str | None = None, limit: int = 20) -> list[dict]:
        query: dict = {"user_id": user_id}
        if status:
            query["status"] = status

        async def fetch_items():
            cursor = self.collection.find(query).sort([("created_at", -1)]).limit(limit)
            return await cursor.to_list(length=limit)

        return await self._run_with_retry(fetch_items)
