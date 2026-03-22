import asyncio
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles

from app.config import settings
from app.core.logger import configure_logging
from app.database import close_mongo_connection, connect_to_mongo, get_database
from app.middleware.error_handler import unhandled_exception_middleware
from app.middleware.request_logging import request_logging_middleware
from app.routes.auth_routes import router as auth_router
from app.routes.emi_routes import router as emi_router
from app.routes.property_routes import router as property_router
from app.services.property_service import auto_expire_pending_sales


async def _expire_loop():
    """Background task: expire pending sales older than 24 h, runs every hour."""
    while True:
        try:
            await asyncio.sleep(3600)
            database = get_database()
            result = await auto_expire_pending_sales(database, hours=24)
            if result.expired_count:
                import logging
                logging.getLogger(__name__).info("Auto-expired %d pending sale(s)", result.expired_count)
        except Exception:  # noqa: BLE001
            pass


@asynccontextmanager
async def lifespan(app: FastAPI):
    configure_logging()
    settings.property_image_dir.mkdir(parents=True, exist_ok=True)
    settings.agreement_dir.mkdir(parents=True, exist_ok=True)
    await connect_to_mongo()

    database = get_database()
    await database["users"].create_index("email", unique=True)
    await database["sessions"].create_index([("user_id", 1), ("jti", 1)], unique=True)
    await database["sessions"].create_index("expires_at", expireAfterSeconds=0)
    await database["properties"].create_index([("city", 1)])
    await database["properties"].create_index([("price", 1)])
    await database["properties"].create_index([("bhk", 1)])
    await database["properties"].create_index([("bathrooms", 1)])
    await database["properties"].create_index([("owner_id", 1)])
    await database["properties"].create_index([("current_owner_id", 1)])
    await database["properties"].create_index([("created_at", -1)])
    await database["properties"].create_index([("status", 1), ("created_at", -1)])
    await database["properties"].create_index([("status", 1), ("view_count", -1)])
    await database["properties"].create_index([("reserved_for_user_id", 1), ("status", 1)])
    await database["properties"].create_index([("pending_since", 1), ("status", 1)])
    await database["recently_viewed"].create_index([("user_id", 1), ("property_id", 1)], unique=True)
    await database["recently_viewed"].create_index([("user_id", 1), ("updated_at", -1)])
    await database["emiApplications"].create_index([("user_id", 1), ("created_at", -1)])
    await database["emiApplications"].create_index([("property_id", 1), ("status", 1)])
    await database["emiApplications"].create_index([("status", 1), ("created_at", -1)])
    task = asyncio.create_task(_expire_loop())
    yield
    task.cancel()
    await close_mongo_connection()


app = FastAPI(title=settings.app_name, debug=settings.debug, lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type", "X-Requested-With", "Cache-Control", "Pragma"],
)


app.middleware("http")(unhandled_exception_middleware)
app.middleware("http")(request_logging_middleware)


@app.get("/health")
async def health_check():
    try:
        database = get_database()
        await database.command("ping")
        return {"status": "ok", "service": settings.app_name, "database": "ok"}
    except Exception as exc:  # noqa: BLE001
        return JSONResponse(
            status_code=503,
            content={
                "status": "degraded",
                "service": settings.app_name,
                "database": "unavailable",
                "error": str(exc) if settings.debug else "Database unavailable",
            },
        )


uploads_path = Path(__file__).resolve().parent.parent / "uploads"
app.mount("/uploads", StaticFiles(directory=str(uploads_path)), name="uploads")

app.include_router(auth_router, prefix=settings.api_v1_prefix)
app.include_router(property_router, prefix=settings.api_v1_prefix)
app.include_router(emi_router, prefix=settings.api_v1_prefix)
