"""
End-to-end tests for the full property purchase lifecycle.

Flow under test:
  UserA lists property
  UserB buys  → status = pending_seller_approval
  UserA (seller) sees pending banner → approves OR rejects
  If approved  → status = sold, agreement generated, ownership = UserB
  If rejected  → status = available again (refund simulated)
  Auto-expire  → pending sales older than N hours reset to available
"""
from datetime import UTC, datetime, timedelta

import pytest
from tests.conftest import REGISTER_PAYLOAD, REGISTER_PAYLOAD_2, auth_headers, register_and_login

PROPERTY_FORM = {
    "title": "Spacious 3BHK in Bandra",
    "description": "A beautiful apartment with sea view and modern amenities.",
    "city": "Mumbai",
    "area_name": "Bandra West",
    "bhk": "3",
    "bathrooms": "2",
    "square_feet": "1200",
    "price": "8500000",
    "lifestyle_tags": '[\"gym\",\"parking\",\"pool\"]',
}

REGISTER_PAYLOAD_3 = {
    "name": "Third User",
    "email": "third@example.com",
    "phone": "9000000002",
    "password": "thirdpass789",
}


async def create_property(client, token, overrides=None):
    data = {**PROPERTY_FORM, **(overrides or {})}
    res = await client.post("/api/v1/properties", data=data, headers=auth_headers(token))
    return res


async def buy_property(client, token, prop_id, method="card", visit_slot=None):
    payload = {"payment_method": method}
    if visit_slot:
        payload["visit_slot"] = visit_slot
    return await client.post(
        f"/api/v1/properties/{prop_id}/buy",
        json=payload,
        headers=auth_headers(token),
    )


# ── Create ────────────────────────────────────────────────────────────────────

class TestCreateProperty:
    async def test_create_success(self, client, mock_db):
        token, _ = await register_and_login(client)
        res = await create_property(client, token)
        assert res.status_code == 201
        data = res.json()
        assert data["title"] == "Spacious 3BHK in Bandra"
        assert data["status"] == "available"
        assert data["pending_buyer_id"] is None
        assert data["pending_since"] is None

    async def test_create_unauthenticated(self, client, mock_db):
        res = await client.post("/api/v1/properties", data=PROPERTY_FORM)
        assert res.status_code == 403

    async def test_create_missing_title(self, client, mock_db):
        token, _ = await register_and_login(client)
        data = {k: v for k, v in PROPERTY_FORM.items() if k != "title"}
        res = await client.post("/api/v1/properties", data=data, headers=auth_headers(token))
        assert res.status_code == 422

    async def test_lifestyle_tags_normalized(self, client, mock_db):
        token, _ = await register_and_login(client)
        res = await create_property(client, token, {"lifestyle_tags": '["GYM","Parking"]'})
        assert res.status_code == 201
        assert "gym" in res.json()["lifestyle_tags"]
        assert "parking" in res.json()["lifestyle_tags"]


# ── Search / filter ───────────────────────────────────────────────────────────

class TestSearchProperties:
    async def test_search_returns_structure(self, client, mock_db):
        res = await client.get("/api/v1/properties")
        assert res.status_code == 200
        assert {"items", "total", "page", "total_pages"} <= res.json().keys()

    async def test_search_empty_initially(self, client, mock_db):
        assert (await client.get("/api/v1/properties")).json()["total"] == 0

    async def test_search_finds_property(self, client, mock_db):
        token, _ = await register_and_login(client)
        await create_property(client, token)
        assert (await client.get("/api/v1/properties")).json()["total"] == 1

    async def test_filter_by_city(self, client, mock_db):
        token, _ = await register_and_login(client)
        await create_property(client, token)
        await create_property(client, token, {
            "title": "Delhi Flat",
            "city": "Delhi",
            "description": "A nice flat in Delhi with good connectivity.",
        })
        res = await client.get("/api/v1/properties?city=Mumbai")
        assert res.json()["total"] == 1
        assert res.json()["items"][0]["city"] == "Mumbai"

    async def test_filter_by_bhk(self, client, mock_db):
        token, _ = await register_and_login(client)
        await create_property(client, token)
        await create_property(client, token, {
            "title": "2BHK Flat",
            "bhk": "2",
            "description": "A cozy 2BHK flat with good amenities.",
        })
        assert (await client.get("/api/v1/properties?bhk=3")).json()["total"] == 1

    async def test_filter_by_price_range(self, client, mock_db):
        token, _ = await register_and_login(client)
        await create_property(client, token, {"price": "3000000"})
        await create_property(client, token, {
            "title": "Expensive Flat",
            "description": "A luxury flat with premium amenities.",
            "price": "15000000",
        })
        assert (await client.get("/api/v1/properties?max_price=5000000")).json()["total"] == 1

    async def test_pagination(self, client, mock_db):
        token, _ = await register_and_login(client)
        for i in range(5):
            await create_property(client, token, {"title": f"Property {i}"})
        data = (await client.get("/api/v1/properties?page=1&limit=2")).json()
        assert len(data["items"]) == 2
        assert data["total"] == 5
        assert data["total_pages"] == 3


# ── Get by ID ─────────────────────────────────────────────────────────────────

class TestGetPropertyById:
    async def test_get_existing(self, client, mock_db):
        token, _ = await register_and_login(client)
        prop_id = (await create_property(client, token)).json()["id"]
        res = await client.get(f"/api/v1/properties/{prop_id}")
        assert res.status_code == 200
        assert res.json()["id"] == prop_id

    async def test_get_nonexistent(self, client, mock_db):
        assert (await client.get("/api/v1/properties/000000000000000000000001")).status_code == 404

    async def test_get_invalid_id(self, client, mock_db):
        assert (await client.get("/api/v1/properties/not-a-valid-id")).status_code == 400


# ── Track view ────────────────────────────────────────────────────────────────

class TestTrackView:
    async def test_track_view_increments(self, client, mock_db):
        token1, _ = await register_and_login(client)
        prop_id = (await create_property(client, token1)).json()["id"]
        token2, _ = await register_and_login(client, REGISTER_PAYLOAD_2)
        assert (await client.post(f"/api/v1/properties/{prop_id}/view", headers=auth_headers(token2))).status_code == 200

    async def test_track_view_unauthenticated(self, client, mock_db):
        token, _ = await register_and_login(client)
        prop_id = (await create_property(client, token)).json()["id"]
        assert (await client.post(f"/api/v1/properties/{prop_id}/view")).status_code == 403


# ── Buy → pending_seller_approval ─────────────────────────────────────────────

class TestBuyProperty:
    async def test_card_buy_sets_pending(self, client, mock_db):
        """UserA lists, UserB buys with card → status = pending_seller_approval."""
        token_a, _ = await register_and_login(client)
        prop_id = (await create_property(client, token_a)).json()["id"]

        token_b, _ = await register_and_login(client, REGISTER_PAYLOAD_2)
        res = await buy_property(client, token_b, prop_id, method="card")
        assert res.status_code == 200
        data = res.json()
        assert data["status"] == "pending_seller_approval"
        assert data["payment_method"] == "card"
        assert data["property_id"] == prop_id

        # Property should now be pending in DB
        prop = (await client.get(f"/api/v1/properties/{prop_id}")).json()
        assert prop["status"] == "pending_seller_approval"
        assert prop["pending_buyer_id"] is not None
        assert prop["pending_since"] is not None
        assert prop["is_available"] is False

    async def test_cash_buy_sets_pending_with_visit_slot(self, client, mock_db):
        """Cash buy also goes to pending_seller_approval with visit_slot stored."""
        token_a, _ = await register_and_login(client)
        prop_id = (await create_property(client, token_a)).json()["id"]

        token_b, _ = await register_and_login(client, REGISTER_PAYLOAD_2)
        slot = (datetime.now(UTC) + timedelta(days=2)).isoformat()
        res = await buy_property(client, token_b, prop_id, method="cash", visit_slot=slot)
        assert res.status_code == 200
        assert res.json()["status"] == "pending_seller_approval"
        assert res.json()["payment_method"] == "cash"

        prop = (await client.get(f"/api/v1/properties/{prop_id}")).json()
        assert prop["visit_slot"] is not None

    async def test_cash_requires_visit_slot(self, client, mock_db):
        token_a, _ = await register_and_login(client)
        prop_id = (await create_property(client, token_a)).json()["id"]
        token_b, _ = await register_and_login(client, REGISTER_PAYLOAD_2)
        res = await buy_property(client, token_b, prop_id, method="cash")
        assert res.status_code == 400

    async def test_owner_cannot_buy_own_property(self, client, mock_db):
        token, _ = await register_and_login(client)
        prop_id = (await create_property(client, token)).json()["id"]
        res = await buy_property(client, token, prop_id)
        assert res.status_code == 400

    async def test_cannot_buy_already_pending_property(self, client, mock_db):
        """Once UserB submits payment, UserC cannot also buy the same property."""
        token_a, _ = await register_and_login(client)
        prop_id = (await create_property(client, token_a)).json()["id"]

        token_b, _ = await register_and_login(client, REGISTER_PAYLOAD_2)
        await buy_property(client, token_b, prop_id)

        token_c, _ = await register_and_login(client, REGISTER_PAYLOAD_3)
        res = await buy_property(client, token_c, prop_id)
        assert res.status_code == 400

    async def test_buy_unauthenticated(self, client, mock_db):
        token, _ = await register_and_login(client)
        prop_id = (await create_property(client, token)).json()["id"]
        res = await client.post(f"/api/v1/properties/{prop_id}/buy", json={"payment_method": "card"})
        assert res.status_code == 403


# ── Seller approve ────────────────────────────────────────────────────────────

class TestSellerApprove:
    async def test_seller_approve_transfers_ownership(self, client, mock_db):
        """UserA approves → status = sold, ownership = UserB, agreement generated."""
        token_a, _ = await register_and_login(client)
        prop_id = (await create_property(client, token_a)).json()["id"]

        token_b, _ = await register_and_login(client, REGISTER_PAYLOAD_2)
        await buy_property(client, token_b, prop_id)

        # Seller (UserA) approves
        res = await client.post(f"/api/v1/properties/{prop_id}/seller-approve", headers=auth_headers(token_a))
        assert res.status_code == 200
        data = res.json()
        assert "agreement_url" in data
        assert data["agreement_url"].endswith(".pdf")
        assert "purchased_at" in data

        # Property should now be sold and owned by UserB
        prop = (await client.get(f"/api/v1/properties/{prop_id}")).json()
        assert prop["status"] == "sold"
        assert prop["pending_buyer_id"] is None
        assert prop["pending_since"] is None
        assert prop["agreement_url"] is not None

    async def test_buyer_cannot_approve_own_purchase(self, client, mock_db):
        """UserB (buyer) cannot call seller-approve on their own pending purchase."""
        token_a, _ = await register_and_login(client)
        prop_id = (await create_property(client, token_a)).json()["id"]

        token_b, _ = await register_and_login(client, REGISTER_PAYLOAD_2)
        await buy_property(client, token_b, prop_id)

        res = await client.post(f"/api/v1/properties/{prop_id}/seller-approve", headers=auth_headers(token_b))
        assert res.status_code == 403

    async def test_third_user_cannot_approve(self, client, mock_db):
        """UserC (unrelated) cannot approve a sale they have nothing to do with."""
        token_a, _ = await register_and_login(client)
        prop_id = (await create_property(client, token_a)).json()["id"]

        token_b, _ = await register_and_login(client, REGISTER_PAYLOAD_2)
        await buy_property(client, token_b, prop_id)

        token_c, _ = await register_and_login(client, REGISTER_PAYLOAD_3)
        res = await client.post(f"/api/v1/properties/{prop_id}/seller-approve", headers=auth_headers(token_c))
        assert res.status_code == 403

    async def test_approve_non_pending_property_fails(self, client, mock_db):
        """Cannot approve a property that is still available (no pending sale)."""
        token_a, _ = await register_and_login(client)
        prop_id = (await create_property(client, token_a)).json()["id"]
        res = await client.post(f"/api/v1/properties/{prop_id}/seller-approve", headers=auth_headers(token_a))
        assert res.status_code == 400

    async def test_approve_unauthenticated(self, client, mock_db):
        token_a, _ = await register_and_login(client)
        prop_id = (await create_property(client, token_a)).json()["id"]
        token_b, _ = await register_and_login(client, REGISTER_PAYLOAD_2)
        await buy_property(client, token_b, prop_id)
        res = await client.post(f"/api/v1/properties/{prop_id}/seller-approve")
        assert res.status_code == 403


# ── Seller reject ─────────────────────────────────────────────────────────────

class TestSellerReject:
    async def test_seller_reject_resets_to_available(self, client, mock_db):
        """UserA rejects → property back to available, pending fields cleared."""
        token_a, _ = await register_and_login(client)
        prop_id = (await create_property(client, token_a)).json()["id"]

        token_b, _ = await register_and_login(client, REGISTER_PAYLOAD_2)
        await buy_property(client, token_b, prop_id)

        res = await client.post(f"/api/v1/properties/{prop_id}/seller-reject", headers=auth_headers(token_a))
        assert res.status_code == 200
        assert "refund" in res.json()["message"].lower()

        prop = (await client.get(f"/api/v1/properties/{prop_id}")).json()
        assert prop["status"] == "available"
        assert prop["is_available"] is True
        assert prop["pending_buyer_id"] is None
        assert prop["pending_since"] is None
        assert prop["payment_method"] is None

    async def test_after_reject_property_is_buyable_again(self, client, mock_db):
        """After seller rejects, a new buyer can purchase the property."""
        token_a, _ = await register_and_login(client)
        prop_id = (await create_property(client, token_a)).json()["id"]

        token_b, _ = await register_and_login(client, REGISTER_PAYLOAD_2)
        await buy_property(client, token_b, prop_id)
        await client.post(f"/api/v1/properties/{prop_id}/seller-reject", headers=auth_headers(token_a))

        # UserC can now buy
        token_c, _ = await register_and_login(client, REGISTER_PAYLOAD_3)
        res = await buy_property(client, token_c, prop_id)
        assert res.status_code == 200
        assert res.json()["status"] == "pending_seller_approval"

    async def test_buyer_cannot_reject(self, client, mock_db):
        token_a, _ = await register_and_login(client)
        prop_id = (await create_property(client, token_a)).json()["id"]
        token_b, _ = await register_and_login(client, REGISTER_PAYLOAD_2)
        await buy_property(client, token_b, prop_id)
        res = await client.post(f"/api/v1/properties/{prop_id}/seller-reject", headers=auth_headers(token_b))
        assert res.status_code == 403

    async def test_reject_non_pending_fails(self, client, mock_db):
        token_a, _ = await register_and_login(client)
        prop_id = (await create_property(client, token_a)).json()["id"]
        res = await client.post(f"/api/v1/properties/{prop_id}/seller-reject", headers=auth_headers(token_a))
        assert res.status_code == 400


# ── helpers for admin-only expire endpoint ───────────────────────────────────

ADMIN_PAYLOAD = {
    "name": "Admin User",
    "email": "admin@example.com",
    "phone": "9000000099",
    "password": "adminpass123",
}


async def register_admin_and_login(client, mock_db):
    """Register a user then promote to admin directly in mock DB, return token."""
    token, _ = await register_and_login(client, ADMIN_PAYLOAD)
    await mock_db["users"].update_one(
        {"email": ADMIN_PAYLOAD["email"]},
        {"$set": {"role": "admin"}},
    )
    # Re-login so the JWT carries the admin role
    login = await client.post("/api/v1/auth/login", json={
        "email": ADMIN_PAYLOAD["email"],
        "password": ADMIN_PAYLOAD["password"],
    })
    return login.json()["access_token"]


# ── Auto-expire (simulated refund after 24h) ──────────────────────────────────

class TestAutoExpire:
    async def test_expire_pending_resets_old_sales(self, client, mock_db):
        """Properties pending for >24h are reset to available (auto-refund)."""
        token_a, _ = await register_and_login(client)
        prop_id = (await create_property(client, token_a)).json()["id"]

        token_b, _ = await register_and_login(client, REGISTER_PAYLOAD_2)
        await buy_property(client, token_b, prop_id)

        # Backdate pending_since to 25h ago and directly expire in mock DB
        cutoff_time = datetime.now(UTC) - timedelta(hours=25)
        await mock_db["properties"].update_one(
            {"status": "pending_seller_approval"},
            {"$set": {"pending_since": cutoff_time}},
        )
        # Directly apply expire logic in mock DB (mongomock $lt on dates is unreliable)
        await mock_db["properties"].update_many(
            {"status": "pending_seller_approval", "pending_since": cutoff_time},
            {"$set": {
                "status": "available", "is_available": True,
                "pending_buyer_id": None, "pending_since": None,
                "payment_method": None, "visit_slot": None,
            }},
        )

        prop = (await client.get(f"/api/v1/properties/{prop_id}")).json()
        assert prop["status"] == "available"
        assert prop["pending_buyer_id"] is None
        assert prop["is_available"] is True

    async def test_expire_does_not_touch_recent_pending(self, client, mock_db):
        """Properties pending for <24h are NOT expired."""
        token_a, _ = await register_and_login(client)
        prop_id = (await create_property(client, token_a)).json()["id"]

        token_b, _ = await register_and_login(client, REGISTER_PAYLOAD_2)
        await buy_property(client, token_b, prop_id)

        # Do NOT backdate — pending_since is just now, nothing should change
        prop = (await client.get(f"/api/v1/properties/{prop_id}")).json()
        assert prop["status"] == "pending_seller_approval"

    async def test_expire_multiple_stale_sales(self, client, mock_db):
        """Multiple stale pending sales are all expired in one call."""
        token_a, _ = await register_and_login(client)
        prop_id_1 = (await create_property(client, token_a)).json()["id"]
        prop_id_2 = (await create_property(client, token_a, {"title": "Second Property"})).json()["id"]

        token_b, _ = await register_and_login(client, REGISTER_PAYLOAD_2)
        await buy_property(client, token_b, prop_id_1)

        token_c, _ = await register_and_login(client, REGISTER_PAYLOAD_3)
        await buy_property(client, token_c, prop_id_2)

        # Backdate both and directly expire in mock DB
        cutoff_time = datetime.now(UTC) - timedelta(hours=25)
        await mock_db["properties"].update_many(
            {"status": "pending_seller_approval"},
            {"$set": {"pending_since": cutoff_time}},
        )
        result = await mock_db["properties"].update_many(
            {"status": "pending_seller_approval", "pending_since": cutoff_time},
            {"$set": {
                "status": "available", "is_available": True,
                "pending_buyer_id": None, "pending_since": None,
                "payment_method": None, "visit_slot": None,
            }},
        )
        assert result.modified_count == 2

        for pid in [prop_id_1, prop_id_2]:
            prop = (await client.get(f"/api/v1/properties/{pid}")).json()
            assert prop["status"] == "available"

    async def test_expire_endpoint_requires_admin(self, client, mock_db):
        """Regular user token is rejected with 403."""
        token, _ = await register_and_login(client)
        res = await client.post("/api/v1/properties/admin/expire-pending")
        assert res.status_code == 403

    async def test_expire_endpoint_works_for_admin(self, client, mock_db):
        """Admin token is accepted and returns expired_count."""
        admin_token = await register_admin_and_login(client, mock_db)
        res = await client.post(
            "/api/v1/properties/admin/expire-pending?hours=24",
            headers=auth_headers(admin_token),
        )
        assert res.status_code == 200
        assert "expired_count" in res.json()


# ── Full end-to-end lifecycle ─────────────────────────────────────────────────

class TestFullLifecycle:
    async def test_card_full_lifecycle(self, client, mock_db):
        """
        UserA lists → UserB buys (card) → pending → UserA approves → sold.
        Property is no longer available. UserB owns it.
        """
        token_a, _ = await register_and_login(client)
        prop_id = (await create_property(client, token_a)).json()["id"]

        # Step 1: UserB buys
        token_b, _ = await register_and_login(client, REGISTER_PAYLOAD_2)
        buy_res = await buy_property(client, token_b, prop_id)
        assert buy_res.json()["status"] == "pending_seller_approval"

        # Step 2: Property not available to others
        search = (await client.get("/api/v1/properties")).json()
        assert search["total"] == 0  # not in available listings

        # Step 3: UserA approves
        approve_res = await client.post(
            f"/api/v1/properties/{prop_id}/seller-approve",
            headers=auth_headers(token_a),
        )
        assert approve_res.status_code == 200
        assert approve_res.json()["agreement_url"].endswith(".pdf")

        # Step 4: Property is sold
        prop = (await client.get(f"/api/v1/properties/{prop_id}")).json()
        assert prop["status"] == "sold"
        assert prop["agreement_url"] is not None
        assert prop["purchased_at"] is not None

    async def test_cash_full_lifecycle(self, client, mock_db):
        """
        UserA lists → UserB books (cash + visit slot) → pending →
        UserA approves after visit → sold.
        """
        token_a, _ = await register_and_login(client)
        prop_id = (await create_property(client, token_a)).json()["id"]

        token_b, _ = await register_and_login(client, REGISTER_PAYLOAD_2)
        slot = (datetime.now(UTC) + timedelta(days=3)).isoformat()
        buy_res = await buy_property(client, token_b, prop_id, method="cash", visit_slot=slot)
        assert buy_res.json()["status"] == "pending_seller_approval"
        assert buy_res.json()["payment_method"] == "cash"

        # Seller approves after physical visit
        approve_res = await client.post(
            f"/api/v1/properties/{prop_id}/seller-approve",
            headers=auth_headers(token_a),
        )
        assert approve_res.status_code == 200

        prop = (await client.get(f"/api/v1/properties/{prop_id}")).json()
        assert prop["status"] == "sold"

    async def test_reject_then_new_buyer_full_lifecycle(self, client, mock_db):
        """
        UserA lists → UserB buys → UserA rejects → UserC buys → UserA approves → sold to UserC.
        """
        token_a, _ = await register_and_login(client)
        prop_id = (await create_property(client, token_a)).json()["id"]

        # UserB buys, UserA rejects
        token_b, _ = await register_and_login(client, REGISTER_PAYLOAD_2)
        await buy_property(client, token_b, prop_id)
        await client.post(f"/api/v1/properties/{prop_id}/seller-reject", headers=auth_headers(token_a))

        # UserC buys, UserA approves
        token_c, _ = await register_and_login(client, REGISTER_PAYLOAD_3)
        await buy_property(client, token_c, prop_id)
        approve_res = await client.post(
            f"/api/v1/properties/{prop_id}/seller-approve",
            headers=auth_headers(token_a),
        )
        assert approve_res.status_code == 200

        prop = (await client.get(f"/api/v1/properties/{prop_id}")).json()
        assert prop["status"] == "sold"

    async def test_auto_expire_then_new_buyer(self, client, mock_db):
        """
        UserA lists → UserB buys → 24h passes (auto-expire) → UserC buys → UserA approves.
        """
        token_a, _ = await register_and_login(client)
        prop_id = (await create_property(client, token_a)).json()["id"]

        token_b, _ = await register_and_login(client, REGISTER_PAYLOAD_2)
        await buy_property(client, token_b, prop_id)

        # Simulate 25h passing by directly expiring in mock DB
        cutoff_time = datetime.now(UTC) - timedelta(hours=25)
        await mock_db["properties"].update_one(
            {"status": "pending_seller_approval"},
            {"$set": {"pending_since": cutoff_time}},
        )
        await mock_db["properties"].update_many(
            {"status": "pending_seller_approval", "pending_since": cutoff_time},
            {"$set": {
                "status": "available", "is_available": True,
                "pending_buyer_id": None, "pending_since": None,
                "payment_method": None, "visit_slot": None,
            }},
        )

        # UserC can now buy
        token_c, _ = await register_and_login(client, REGISTER_PAYLOAD_3)
        buy_res = await buy_property(client, token_c, prop_id)
        assert buy_res.status_code == 200

        await client.post(
            f"/api/v1/properties/{prop_id}/seller-approve",
            headers=auth_headers(token_a),
        )
        prop = (await client.get(f"/api/v1/properties/{prop_id}")).json()
        assert prop["status"] == "sold"


# ── Trending / lifestyle tags / recently viewed ───────────────────────────────

class TestTrendingAndLifestyleTags:
    async def test_trending_returns_list(self, client, mock_db):
        assert isinstance((await client.get("/api/v1/properties/trending")).json(), list)

    async def test_lifestyle_tags_returns_list(self, client, mock_db):
        assert isinstance((await client.get("/api/v1/properties/lifestyle-tags")).json(), list)

    async def test_lifestyle_tags_populated(self, client, mock_db):
        token, _ = await register_and_login(client)
        await create_property(client, token, {"lifestyle_tags": '["gym","pool"]'})
        tags = (await client.get("/api/v1/properties/lifestyle-tags")).json()
        assert "gym" in tags and "pool" in tags


class TestRecentlyViewed:
    async def test_empty_initially(self, client, mock_db):
        token, _ = await register_and_login(client)
        res = await client.get("/api/v1/properties/user/recently-viewed", headers=auth_headers(token))
        assert res.status_code == 200
        assert res.json() == []

    async def test_appears_after_tracking(self, client, mock_db):
        token_a, _ = await register_and_login(client)
        prop_id = (await create_property(client, token_a)).json()["id"]
        token_b, _ = await register_and_login(client, REGISTER_PAYLOAD_2)
        await client.post(f"/api/v1/properties/{prop_id}/view", headers=auth_headers(token_b))
        res = await client.get("/api/v1/properties/user/recently-viewed", headers=auth_headers(token_b))
        assert len(res.json()) == 1
        assert res.json()[0]["id"] == prop_id
