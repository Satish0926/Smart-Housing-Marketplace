import pytest
from tests.conftest import REGISTER_PAYLOAD, REGISTER_PAYLOAD_2, register_and_login, auth_headers


PROPERTY_FORM = {
    "title": "EMI Test Property",
    "description": "A great property for EMI testing purposes with all amenities.",
    "city": "Bengaluru",
    "area_name": "Koramangala",
    "bhk": "2",
    "bathrooms": "2",
    "square_feet": "1000",
    "price": "6000000",
    "lifestyle_tags": '["gym"]',
}

EMI_PAYLOAD_TEMPLATE = {
    "loan_amount": 5000000,
    "interest_rate": 8.0,
    "tenure": 36,
    "full_name": "Second User",
    "email": "second@example.com",
    "phone": "9123456780",
    "monthly_income": 500000,
    "employment_type": "Salaried",
    "company_name": "Tech Corp",
}


async def setup_property_and_buyer(client):
    """Create a property as user1, return (prop_id, buyer_token)."""
    token1, _ = await register_and_login(client)
    res = await client.post("/api/v1/properties", data=PROPERTY_FORM, headers=auth_headers(token1))
    assert res.status_code == 201
    prop_id = res.json()["id"]
    token2, _ = await register_and_login(client, REGISTER_PAYLOAD_2)
    return prop_id, token2


class TestEMIApply:
    async def test_apply_emi_success(self, client, mock_db):
        prop_id, token2 = await setup_property_and_buyer(client)
        payload = {**EMI_PAYLOAD_TEMPLATE, "property_id": prop_id}
        res = await client.post("/api/v1/emi/apply", json=payload, headers=auth_headers(token2))
        assert res.status_code == 201
        data = res.json()
        assert data["property_id"] == prop_id
        assert data["loan_amount"] == 5000000
        assert data["status"] in ("approved", "pending")
        assert data["monthly_emi"] > 0
        assert "id" in data

    async def test_apply_emi_unauthenticated(self, client, mock_db):
        prop_id, _ = await setup_property_and_buyer(client)
        payload = {**EMI_PAYLOAD_TEMPLATE, "property_id": prop_id}
        res = await client.post("/api/v1/emi/apply", json=payload)
        assert res.status_code == 403

    async def test_owner_cannot_apply_emi_on_own_property(self, client, mock_db):
        token1, _ = await register_and_login(client)
        res = await client.post("/api/v1/properties", data=PROPERTY_FORM, headers=auth_headers(token1))
        prop_id = res.json()["id"]
        payload = {**EMI_PAYLOAD_TEMPLATE, "property_id": prop_id,
                   "email": REGISTER_PAYLOAD["email"], "full_name": REGISTER_PAYLOAD["name"],
                   "phone": REGISTER_PAYLOAD["phone"]}
        res = await client.post("/api/v1/emi/apply", json=payload, headers=auth_headers(token1))
        assert res.status_code == 400

    async def test_apply_emi_invalid_tenure(self, client, mock_db):
        prop_id, token2 = await setup_property_and_buyer(client)
        payload = {**EMI_PAYLOAD_TEMPLATE, "property_id": prop_id, "tenure": 18}
        res = await client.post("/api/v1/emi/apply", json=payload, headers=auth_headers(token2))
        assert res.status_code == 422

    async def test_apply_emi_invalid_interest_rate(self, client, mock_db):
        prop_id, token2 = await setup_property_and_buyer(client)
        payload = {**EMI_PAYLOAD_TEMPLATE, "property_id": prop_id, "interest_rate": 7.5}
        res = await client.post("/api/v1/emi/apply", json=payload, headers=auth_headers(token2))
        assert res.status_code == 422

    async def test_apply_emi_nonexistent_property(self, client, mock_db):
        _, token2 = await setup_property_and_buyer(client)
        payload = {**EMI_PAYLOAD_TEMPLATE, "property_id": "000000000000000000000001"}
        res = await client.post("/api/v1/emi/apply", json=payload, headers=auth_headers(token2))
        assert res.status_code == 404

    async def test_approved_emi_reserves_property(self, client, mock_db):
        prop_id, token2 = await setup_property_and_buyer(client)
        payload = {**EMI_PAYLOAD_TEMPLATE, "property_id": prop_id, "monthly_income": 500000}
        res = await client.post("/api/v1/emi/apply", json=payload, headers=auth_headers(token2))
        assert res.status_code == 201
        if res.json()["status"] == "approved":
            prop_res = await client.get(f"/api/v1/properties/{prop_id}")
            assert prop_res.json()["status"] == "reserved"

    async def test_emi_total_amount_correct(self, client, mock_db):
        prop_id, token2 = await setup_property_and_buyer(client)
        payload = {**EMI_PAYLOAD_TEMPLATE, "property_id": prop_id}
        res = await client.post("/api/v1/emi/apply", json=payload, headers=auth_headers(token2))
        data = res.json()
        assert abs(data["total_amount"] - data["monthly_emi"] * data["tenure"]) < 1.0

    async def test_emi_interest_amount_correct(self, client, mock_db):
        prop_id, token2 = await setup_property_and_buyer(client)
        payload = {**EMI_PAYLOAD_TEMPLATE, "property_id": prop_id}
        res = await client.post("/api/v1/emi/apply", json=payload, headers=auth_headers(token2))
        data = res.json()
        assert abs(data["interest_amount"] - (data["total_amount"] - data["loan_amount"])) < 1.0


class TestListEMIApplications:
    async def test_list_applications_empty_initially(self, client, mock_db):
        token, _ = await register_and_login(client)
        res = await client.get("/api/v1/emi/applications/me", headers=auth_headers(token))
        assert res.status_code == 200
        assert res.json() == []

    async def test_list_applications_after_apply(self, client, mock_db):
        prop_id, token2 = await setup_property_and_buyer(client)
        payload = {**EMI_PAYLOAD_TEMPLATE, "property_id": prop_id}
        await client.post("/api/v1/emi/apply", json=payload, headers=auth_headers(token2))
        res = await client.get("/api/v1/emi/applications/me", headers=auth_headers(token2))
        assert res.status_code == 200
        assert len(res.json()) == 1

    async def test_list_applications_unauthenticated(self, client, mock_db):
        res = await client.get("/api/v1/emi/applications/me")
        assert res.status_code == 403

    async def test_applications_isolated_between_users(self, client, mock_db):
        prop_id, token2 = await setup_property_and_buyer(client)
        payload = {**EMI_PAYLOAD_TEMPLATE, "property_id": prop_id}
        await client.post("/api/v1/emi/apply", json=payload, headers=auth_headers(token2))

        # Register a third user who has no applications
        token3, _ = await register_and_login(client, {
            "name": "Third User", "email": "third_iso@example.com",
            "phone": "9000000099", "password": "thirdpass789"
        })
        res = await client.get("/api/v1/emi/applications/me", headers=auth_headers(token3))
        assert res.json() == []


class TestGetEMIApplication:
    async def test_get_own_application(self, client, mock_db):
        prop_id, token2 = await setup_property_and_buyer(client)
        payload = {**EMI_PAYLOAD_TEMPLATE, "property_id": prop_id}
        apply_res = await client.post("/api/v1/emi/apply", json=payload, headers=auth_headers(token2))
        app_id = apply_res.json()["id"]

        res = await client.get(f"/api/v1/emi/applications/{app_id}", headers=auth_headers(token2))
        assert res.status_code == 200
        assert res.json()["id"] == app_id

    async def test_cannot_access_other_users_application(self, client, mock_db):
        prop_id, token2 = await setup_property_and_buyer(client)
        payload = {**EMI_PAYLOAD_TEMPLATE, "property_id": prop_id}
        apply_res = await client.post("/api/v1/emi/apply", json=payload, headers=auth_headers(token2))
        app_id = apply_res.json()["id"]

        # Register a third user and try to access user 2's application
        token3, _ = await register_and_login(client, {
            "name": "Third User", "email": "third_access@example.com",
            "phone": "9000000088", "password": "thirdpass789"
        })
        res = await client.get(f"/api/v1/emi/applications/{app_id}", headers=auth_headers(token3))
        assert res.status_code == 403

    async def test_get_nonexistent_application(self, client, mock_db):
        token, _ = await register_and_login(client)
        res = await client.get("/api/v1/emi/applications/000000000000000000000001",
                               headers=auth_headers(token))
        assert res.status_code == 404
