import asyncio
import logging

import certifi
from motor.motor_asyncio import AsyncIOMotorClient, AsyncIOMotorDatabase
from pymongo.server_api import ServerApi

from app.config import settings

logger = logging.getLogger(__name__)


class MongoDB:
    client: AsyncIOMotorClient | None = None
    database: AsyncIOMotorDatabase | None = None


db = MongoDB()


async def connect_to_mongo() -> None:
    is_srv = settings.mongodb_uri.startswith("mongodb+srv://")
    client_kwargs = {
        "serverSelectionTimeoutMS": 30000,
        "connectTimeoutMS": 30000,
        "socketTimeoutMS": 30000,
        "maxPoolSize": 50,
        "minPoolSize": 5,
    }
    if is_srv:
        client_kwargs.update(
            {
                "tls": True,
                "tlsCAFile": certifi.where(),
                "server_api": ServerApi("1"),
            }
        )

    retries = max(1, settings.mongodb_connect_retries)
    delay = max(0.2, settings.mongodb_connect_retry_delay_seconds)
    last_error: Exception | None = None

    for attempt in range(1, retries + 1):
        client: AsyncIOMotorClient | None = None
        try:
            client = AsyncIOMotorClient(settings.mongodb_uri, **client_kwargs)
            await client.admin.command("ping")
            db.client = client
            db.database = client[settings.mongodb_db_name]
            if attempt > 1:
                logger.info("Connected to MongoDB on retry %s/%s", attempt, retries)
            return
        except Exception as exc:  # pragma: no cover - defensive startup guard
            last_error = exc
            if client is not None:
                client.close()
            if attempt < retries:
                logger.warning(
                    "MongoDB connection failed (attempt %s/%s): %s. Retrying in %.1fs...",
                    attempt,
                    retries,
                    exc,
                    delay,
                )
                await asyncio.sleep(delay)

    message = f"Could not connect to MongoDB after {retries} attempts"
    logger.error("%s", message)
    raise RuntimeError(message) from last_error


async def close_mongo_connection() -> None:
    if db.client is not None:
        db.client.close()
        db.client = None
        db.database = None


def get_database() -> AsyncIOMotorDatabase:
    if db.database is None:
        raise RuntimeError("Database is not initialized")
    return db.database
