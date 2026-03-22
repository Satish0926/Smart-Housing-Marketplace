import asyncio
from datetime import UTC, datetime

from bson import ObjectId
from motor.motor_asyncio import AsyncIOMotorDatabase
from pymongo.errors import AutoReconnect, NetworkTimeout, ServerSelectionTimeoutError


class PropertyRepository:
    def __init__(self, database: AsyncIOMotorDatabase):
        self.collection = database["properties"]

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

    async def find_by_id(self, property_id: str) -> dict | None:
        if not ObjectId.is_valid(property_id):
            return None
        return await self._run_with_retry(lambda: self.collection.find_one({"_id": ObjectId(property_id)}))

    async def update_by_id(self, property_id: str, updates: dict) -> bool:
        if not ObjectId.is_valid(property_id):
            return False
        result = await self._run_with_retry(lambda: self.collection.update_one({"_id": ObjectId(property_id)}, {"$set": updates}))
        return result.modified_count > 0

    async def increment_view_count(self, property_id: str) -> None:
        if not ObjectId.is_valid(property_id):
            return
        await self._run_with_retry(
            lambda: self.collection.update_one(
                {"_id": ObjectId(property_id)},
                {"$inc": {"view_count": 1}, "$set": {"updated_at": datetime.now(UTC)}},
            )
        )

    async def search(self, query: dict, sort: list[tuple[str, int]], skip: int, limit: int) -> tuple[list[dict], int]:
        async def fetch_items():
            cursor = self.collection.find(query).sort(sort).skip(skip).limit(limit)
            return await cursor.to_list(length=limit)

        items = await self._run_with_retry(fetch_items)
        total = await self._run_with_retry(lambda: self.collection.count_documents(query))
        return items, total

    async def find_trending(self, limit: int) -> list[dict]:
        async def fetch_items():
            cursor = self.collection.find({"status": "available"}).sort([("view_count", -1), ("created_at", -1)]).limit(limit)
            return await cursor.to_list(length=limit)

        return await self._run_with_retry(fetch_items)

    async def find_purchased_by_user(self, user_id: str, limit: int = 20) -> list[dict]:
        async def fetch_items():
            # Include sold (owned) AND pending_seller_approval where this user is the pending buyer
            cursor = (
                self.collection.find(
                    {
                        "$or": [
                            {"current_owner_id": user_id, "purchased_at": {"$ne": None}},
                            {"pending_buyer_id": user_id, "status": "pending_seller_approval"},
                        ]
                    }
                )
                .sort([("purchased_at", -1), ("pending_since", -1)])
                .limit(limit)
            )
            return await cursor.to_list(length=limit)

        return await self._run_with_retry(fetch_items)

    async def list_lifestyle_tags(self, status: str | None = "available") -> list[str]:
        query: dict = {}
        if status:
            query["status"] = status
        values = await self._run_with_retry(lambda: self.collection.distinct("lifestyle_tags", query))
        cleaned = sorted({str(item).strip().lower() for item in values if str(item).strip()})
        return cleaned

    async def find_expired_pending_sales(self, cutoff: datetime) -> list[dict]:
        """Return all properties stuck in pending_seller_approval since before cutoff."""
        async def fetch():
            cursor = self.collection.find({
                "status": "pending_seller_approval",
                "pending_since": {"$lt": cutoff},
            })
            return await cursor.to_list(length=1000)
        return await self._run_with_retry(fetch)
