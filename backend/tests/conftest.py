"""
Shared fixtures for all API integration tests.
Uses mongomock-motor so no real MongoDB connection is needed.
"""
import os
os.environ.setdefault("MONGODB_URI", "mongodb://localhost:27017")
os.environ.setdefault("JWT_SECRET_KEY", "test-secret-key-for-pytest-only")

import pytest
from httpx import AsyncClient, ASGITransport
from mongomock_motor import AsyncMongoMockClient

from app.main import app
from app import database as db_module


@pytest.fixture
async def mock_db():
    client = AsyncMongoMockClient()
    test_db = client["test_smart_housing"]

    # Patch the global db object used by get_database()
    db_module.db.client = client
    db_module.db.database = test_db

    yield test_db

    db_module.db.client = None
    db_module.db.database = None
    client.close()


@pytest.fixture
async def client(mock_db):
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as ac:
        yield ac


# ── helpers ──────────────────────────────────────────────────────────────────

REGISTER_PAYLOAD = {
    "name": "Test User",
    "email": "testuser@example.com",
    "phone": "9876543210",
    "password": "testpassword123",
}

REGISTER_PAYLOAD_2 = {
    "name": "Second User",
    "email": "second@example.com",
    "phone": "9123456780",
    "password": "secondpass456",
}


async def register_and_login(client, payload=None):
    """Register a user and return (access_token, refresh_token, user_id)."""
    p = payload or REGISTER_PAYLOAD
    reg = await client.post("/api/v1/auth/register", json=p)
    assert reg.status_code == 201, reg.text
    login = await client.post("/api/v1/auth/login", json={"email": p["email"], "password": p["password"]})
    assert login.status_code == 200, login.text
    data = login.json()
    return data["access_token"], data["refresh_token"]


def auth_headers(token):
    return {"Authorization": f"Bearer {token}"}
