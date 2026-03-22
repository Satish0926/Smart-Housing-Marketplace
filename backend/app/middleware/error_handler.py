from datetime import UTC, datetime
import logging
import traceback

from fastapi import Request
from fastapi.responses import JSONResponse
from pydantic import ValidationError
from pymongo.errors import PyMongoError

from app.config import settings

logger = logging.getLogger("smart_housing.error")


async def unhandled_exception_middleware(request: Request, call_next):
    request_id = getattr(request.state, "request_id", None)
    try:
        return await call_next(request)
    except ValidationError as exc:
        return JSONResponse(
            status_code=422,
            content={"detail": exc.errors()},
        )
    except PyMongoError as exc:
        logger.exception("Database error on path=%s method=%s: %s", request.url.path, request.method, exc)
        return JSONResponse(
            status_code=503,
            content={
                "detail": "Database temporarily unavailable. Please retry.",
                "timestamp": datetime.now(UTC).isoformat(),
                "path": str(request.url.path),
                "request_id": request_id,
            },
        )
    except Exception as exc:  # noqa: BLE001
        logger.exception("Unhandled error on path=%s method=%s: %s", request.url.path, request.method, exc)
        if settings.debug:
            traceback.print_exc()
        return JSONResponse(
            status_code=500,
            content={
                "detail": "Internal server error",
                "timestamp": datetime.now(UTC).isoformat(),
                "path": str(request.url.path),
                "request_id": request_id,
                "error": str(exc) if settings.debug else "Unexpected server error",
            },
        )
