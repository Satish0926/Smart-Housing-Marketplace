"""
Auth routes — full scenario coverage.
Covers: register, login, /me, refresh + rotation, logout single/all,
        update profile, change password, edge cases, security boundaries.
"""
import pytest
from tests.conftest import REGISTER_PAYLOAD, REGISTER_PAYLOAD_2, register_and_login, auth_headers


# ── Forgot Password ───────────────────────────────────────────────────────────

class TestForgotPassword:
    async def test_forgot_password_known_email_returns_token(self, client, mock_db):
        await client.post("/api/v1/auth/register", json=REGISTER_PAYLOAD)
        res = await client.post("/api/v1/auth/forgot-password", json={"email": REGISTER_PAYLOAD["email"]})
        assert res.status_code == 200
        data = res.json()
        assert "reset_token" in data
        assert len(data["reset_token"]) > 10

    async def test_forgot_password_unknown_email_still_200(self, client, mock_db):
        """Must not reveal whether email exists — always 200."""
        res = await client.post("/api/v1/auth/forgot-password", json={"email": "nobody@example.com"})
        assert res.status_code == 200

    async def test_forgot_password_unknown_email_token_is_ok_string(self, client, mock_db):
        res = await client.post("/api/v1/auth/forgot-password", json={"email": "ghost@example.com"})
        assert res.status_code == 200
        assert "message" in res.json()

    async def test_forgot_password_invalid_email_rejected(self, client, mock_db):
        res = await client.post("/api/v1/auth/forgot-password", json={"email": "not-an-email"})
        assert res.status_code == 422

    async def test_forgot_password_token_is_unique_each_call(self, client, mock_db):
        await client.post("/api/v1/auth/register", json=REGISTER_PAYLOAD)
        r1 = (await client.post("/api/v1/auth/forgot-password", json={"email": REGISTER_PAYLOAD["email"]})).json()
        r2 = (await client.post("/api/v1/auth/forgot-password", json={"email": REGISTER_PAYLOAD["email"]})).json()
        assert r1["reset_token"] != r2["reset_token"]


# ── Reset Password ────────────────────────────────────────────────────────────

class TestResetPassword:
    async def _get_token(self, client):
        await client.post("/api/v1/auth/register", json=REGISTER_PAYLOAD)
        res = await client.post("/api/v1/auth/forgot-password", json={"email": REGISTER_PAYLOAD["email"]})
        return res.json()["reset_token"]

    async def test_reset_password_success(self, client, mock_db):
        token = await self._get_token(client)
        res = await client.post("/api/v1/auth/reset-password", json={"token": token, "new_password": "NewPass@999"})
        assert res.status_code == 200

    async def test_reset_password_can_login_with_new_password(self, client, mock_db):
        token = await self._get_token(client)
        await client.post("/api/v1/auth/reset-password", json={"token": token, "new_password": "NewPass@999"})
        res = await client.post("/api/v1/auth/login", json={"email": REGISTER_PAYLOAD["email"], "password": "NewPass@999"})
        assert res.status_code == 200

    async def test_reset_password_old_password_rejected(self, client, mock_db):
        token = await self._get_token(client)
        await client.post("/api/v1/auth/reset-password", json={"token": token, "new_password": "NewPass@999"})
        res = await client.post("/api/v1/auth/login", json={"email": REGISTER_PAYLOAD["email"], "password": REGISTER_PAYLOAD["password"]})
        assert res.status_code == 401

    async def test_reset_password_token_can_only_be_used_once(self, client, mock_db):
        token = await self._get_token(client)
        await client.post("/api/v1/auth/reset-password", json={"token": token, "new_password": "NewPass@999"})
        res = await client.post("/api/v1/auth/reset-password", json={"token": token, "new_password": "AnotherPass@1"})
        assert res.status_code == 400

    async def test_reset_password_invalid_token_rejected(self, client, mock_db):
        await client.post("/api/v1/auth/register", json=REGISTER_PAYLOAD)
        res = await client.post("/api/v1/auth/reset-password", json={"token": "invalidtoken123456", "new_password": "NewPass@999"})
        assert res.status_code == 400

    async def test_reset_password_same_as_current_rejected(self, client, mock_db):
        token = await self._get_token(client)
        res = await client.post("/api/v1/auth/reset-password", json={"token": token, "new_password": REGISTER_PAYLOAD["password"]})
        assert res.status_code == 400

    async def test_reset_password_too_short_rejected(self, client, mock_db):
        token = await self._get_token(client)
        res = await client.post("/api/v1/auth/reset-password", json={"token": token, "new_password": "short"})
        assert res.status_code == 422

    async def test_reset_password_revokes_all_sessions(self, client, mock_db):
        await client.post("/api/v1/auth/register", json=REGISTER_PAYLOAD)
        creds = {"email": REGISTER_PAYLOAD["email"], "password": REGISTER_PAYLOAD["password"]}
        r1 = (await client.post("/api/v1/auth/login", json=creds)).json()
        r2 = (await client.post("/api/v1/auth/login", json=creds)).json()
        token = (await client.post("/api/v1/auth/forgot-password", json={"email": REGISTER_PAYLOAD["email"]})).json()["reset_token"]
        await client.post("/api/v1/auth/reset-password", json={"token": token, "new_password": "NewPass@999"})
        assert (await client.post("/api/v1/auth/refresh", json={"refresh_token": r1["refresh_token"]})).status_code == 401
        assert (await client.post("/api/v1/auth/refresh", json={"refresh_token": r2["refresh_token"]})).status_code == 401

    async def test_reset_password_missing_token_field(self, client, mock_db):
        res = await client.post("/api/v1/auth/reset-password", json={"new_password": "NewPass@999"})
        assert res.status_code == 422

    async def test_reset_password_missing_password_field(self, client, mock_db):
        res = await client.post("/api/v1/auth/reset-password", json={"token": "sometoken12345678"})
        assert res.status_code == 422


# ── Register ──────────────────────────────────────────────────────────────────

class TestRegister:
    async def test_register_success(self, client, mock_db):
        res = await client.post("/api/v1/auth/register", json=REGISTER_PAYLOAD)
        assert res.status_code == 201
        data = res.json()
        assert data["email"] == "testuser@example.com"
        assert data["name"] == "Test User"
        assert "id" in data
        assert "hashed_password" not in data

    async def test_register_returns_role_user(self, client, mock_db):
        res = await client.post("/api/v1/auth/register", json=REGISTER_PAYLOAD)
        assert res.json()["role"] == "user"

    async def test_register_duplicate_email(self, client, mock_db):
        await client.post("/api/v1/auth/register", json=REGISTER_PAYLOAD)
        res = await client.post("/api/v1/auth/register", json=REGISTER_PAYLOAD)
        assert res.status_code == 409

    async def test_register_duplicate_email_case_insensitive(self, client, mock_db):
        await client.post("/api/v1/auth/register", json=REGISTER_PAYLOAD)
        payload = {**REGISTER_PAYLOAD, "email": REGISTER_PAYLOAD["email"].upper()}
        res = await client.post("/api/v1/auth/register", json=payload)
        assert res.status_code == 409

    async def test_register_invalid_email(self, client, mock_db):
        res = await client.post("/api/v1/auth/register", json={**REGISTER_PAYLOAD, "email": "not-an-email"})
        assert res.status_code == 422

    async def test_register_short_password(self, client, mock_db):
        res = await client.post("/api/v1/auth/register", json={**REGISTER_PAYLOAD, "password": "short"})
        assert res.status_code == 422

    async def test_register_password_too_long(self, client, mock_db):
        res = await client.post("/api/v1/auth/register", json={**REGISTER_PAYLOAD, "password": "a" * 129})
        assert res.status_code == 422

    async def test_register_invalid_phone_too_short(self, client, mock_db):
        res = await client.post("/api/v1/auth/register", json={**REGISTER_PAYLOAD, "phone": "12345"})
        assert res.status_code == 422

    async def test_register_invalid_phone_too_long(self, client, mock_db):
        res = await client.post("/api/v1/auth/register", json={**REGISTER_PAYLOAD, "phone": "12345678901"})
        assert res.status_code == 422

    async def test_register_invalid_phone_letters(self, client, mock_db):
        res = await client.post("/api/v1/auth/register", json={**REGISTER_PAYLOAD, "phone": "98765abcde"})
        assert res.status_code == 422

    async def test_register_email_stored_lowercase(self, client, mock_db):
        res = await client.post("/api/v1/auth/register", json={**REGISTER_PAYLOAD, "email": "UPPER@EXAMPLE.COM"})
        assert res.status_code == 201
        assert res.json()["email"] == "upper@example.com"

    async def test_register_name_whitespace_stripped(self, client, mock_db):
        res = await client.post("/api/v1/auth/register", json={**REGISTER_PAYLOAD, "name": "  Alice  "})
        assert res.status_code == 201
        assert res.json()["name"] == "Alice"

    async def test_register_missing_name(self, client, mock_db):
        payload = {k: v for k, v in REGISTER_PAYLOAD.items() if k != "name"}
        res = await client.post("/api/v1/auth/register", json=payload)
        assert res.status_code == 422

    async def test_register_missing_email(self, client, mock_db):
        payload = {k: v for k, v in REGISTER_PAYLOAD.items() if k != "email"}
        res = await client.post("/api/v1/auth/register", json=payload)
        assert res.status_code == 422

    async def test_register_missing_password(self, client, mock_db):
        payload = {k: v for k, v in REGISTER_PAYLOAD.items() if k != "password"}
        res = await client.post("/api/v1/auth/register", json=payload)
        assert res.status_code == 422

    async def test_register_two_different_users_succeed(self, client, mock_db):
        r1 = await client.post("/api/v1/auth/register", json=REGISTER_PAYLOAD)
        r2 = await client.post("/api/v1/auth/register", json=REGISTER_PAYLOAD_2)
        assert r1.status_code == 201
        assert r2.status_code == 201
        assert r1.json()["id"] != r2.json()["id"]


# ── Login ─────────────────────────────────────────────────────────────────────

class TestLogin:
    async def test_login_success(self, client, mock_db):
        await client.post("/api/v1/auth/register", json=REGISTER_PAYLOAD)
        res = await client.post("/api/v1/auth/login", json={
            "email": REGISTER_PAYLOAD["email"],
            "password": REGISTER_PAYLOAD["password"],
        })
        assert res.status_code == 200
        data = res.json()
        assert "access_token" in data
        assert "refresh_token" in data
        assert data["token_type"] == "bearer"

    async def test_login_wrong_password(self, client, mock_db):
        await client.post("/api/v1/auth/register", json=REGISTER_PAYLOAD)
        res = await client.post("/api/v1/auth/login", json={
            "email": REGISTER_PAYLOAD["email"], "password": "wrongpassword",
        })
        assert res.status_code == 401

    async def test_login_unknown_email(self, client, mock_db):
        res = await client.post("/api/v1/auth/login", json={
            "email": "nobody@example.com", "password": "somepassword",
        })
        assert res.status_code == 401

    async def test_login_case_insensitive_email(self, client, mock_db):
        await client.post("/api/v1/auth/register", json=REGISTER_PAYLOAD)
        res = await client.post("/api/v1/auth/login", json={
            "email": REGISTER_PAYLOAD["email"].upper(),
            "password": REGISTER_PAYLOAD["password"],
        })
        assert res.status_code == 200

    async def test_login_empty_password_rejected(self, client, mock_db):
        await client.post("/api/v1/auth/register", json=REGISTER_PAYLOAD)
        res = await client.post("/api/v1/auth/login", json={
            "email": REGISTER_PAYLOAD["email"], "password": "",
        })
        assert res.status_code == 422

    async def test_login_tokens_are_strings(self, client, mock_db):
        await client.post("/api/v1/auth/register", json=REGISTER_PAYLOAD)
        res = await client.post("/api/v1/auth/login", json={
            "email": REGISTER_PAYLOAD["email"], "password": REGISTER_PAYLOAD["password"],
        })
        data = res.json()
        assert isinstance(data["access_token"], str) and len(data["access_token"]) > 20
        assert isinstance(data["refresh_token"], str) and len(data["refresh_token"]) > 20

    async def test_login_produces_unique_refresh_tokens_each_time(self, client, mock_db):
        """Refresh tokens must always be unique (random JTI). Access tokens may collide
        within the same second since they share sub+exp+iat, so only refresh is checked."""
        await client.post("/api/v1/auth/register", json=REGISTER_PAYLOAD)
        creds = {"email": REGISTER_PAYLOAD["email"], "password": REGISTER_PAYLOAD["password"]}
        r1 = (await client.post("/api/v1/auth/login", json=creds)).json()
        r2 = (await client.post("/api/v1/auth/login", json=creds)).json()
        assert r1["refresh_token"] != r2["refresh_token"]


# ── GET /me ───────────────────────────────────────────────────────────────────

class TestGetMe:
    async def test_get_me_authenticated(self, client, mock_db):
        token, _ = await register_and_login(client)
        res = await client.get("/api/v1/auth/me", headers=auth_headers(token))
        assert res.status_code == 200
        data = res.json()
        assert data["email"] == REGISTER_PAYLOAD["email"]
        assert data["name"] == REGISTER_PAYLOAD["name"]
        assert "hashed_password" not in data

    async def test_get_me_unauthenticated(self, client, mock_db):
        res = await client.get("/api/v1/auth/me")
        assert res.status_code == 403

    async def test_get_me_invalid_token(self, client, mock_db):
        res = await client.get("/api/v1/auth/me", headers={"Authorization": "Bearer invalidtoken"})
        assert res.status_code == 401

    async def test_get_me_malformed_header(self, client, mock_db):
        res = await client.get("/api/v1/auth/me", headers={"Authorization": "NotBearer token"})
        assert res.status_code in (401, 403)

    async def test_get_me_returns_correct_phone(self, client, mock_db):
        token, _ = await register_and_login(client)
        res = await client.get("/api/v1/auth/me", headers=auth_headers(token))
        assert res.json()["phone"] == REGISTER_PAYLOAD["phone"]


# ── Refresh token ─────────────────────────────────────────────────────────────

class TestRefreshToken:
    async def test_refresh_returns_new_tokens(self, client, mock_db):
        token, refresh = await register_and_login(client)
        res = await client.post("/api/v1/auth/refresh", json={"refresh_token": refresh})
        assert res.status_code == 200
        data = res.json()
        assert "access_token" in data and "refresh_token" in data

    async def test_refresh_tokens_differ_from_originals(self, client, mock_db):
        """Refresh token must always change after rotation. Access token may be identical
        if issued within the same second (same sub+exp), so only refresh is checked."""
        _, refresh = await register_and_login(client)
        data = (await client.post("/api/v1/auth/refresh", json={"refresh_token": refresh})).json()
        assert data["refresh_token"] != refresh

    async def test_refresh_with_invalid_token(self, client, mock_db):
        res = await client.post("/api/v1/auth/refresh", json={"refresh_token": "a" * 30})
        assert res.status_code == 401

    async def test_old_refresh_token_rejected_after_rotation(self, client, mock_db):
        token, refresh = await register_and_login(client)
        await client.post("/api/v1/auth/refresh", json={"refresh_token": refresh})
        res = await client.post("/api/v1/auth/refresh", json={"refresh_token": refresh})
        assert res.status_code == 401

    async def test_new_refresh_token_works_after_rotation(self, client, mock_db):
        _, refresh = await register_and_login(client)
        new_tokens = (await client.post("/api/v1/auth/refresh", json={"refresh_token": refresh})).json()
        res = await client.post("/api/v1/auth/refresh", json={"refresh_token": new_tokens["refresh_token"]})
        assert res.status_code == 200

    async def test_refresh_with_access_token_rejected(self, client, mock_db):
        access, _ = await register_and_login(client)
        res = await client.post("/api/v1/auth/refresh", json={"refresh_token": access})
        assert res.status_code == 401


# ── Logout ────────────────────────────────────────────────────────────────────

class TestLogout:
    async def test_logout_current_device(self, client, mock_db):
        token, refresh = await register_and_login(client)
        res = await client.post("/api/v1/auth/logout", json={"refresh_token": refresh})
        assert res.status_code == 200
        res2 = await client.post("/api/v1/auth/refresh", json={"refresh_token": refresh})
        assert res2.status_code == 401

    async def test_logout_all_devices(self, client, mock_db):
        token, refresh = await register_and_login(client)
        res = await client.post("/api/v1/auth/logout-all", headers=auth_headers(token))
        assert res.status_code == 200
        assert res.json()["revoked_sessions"] >= 1

    async def test_logout_all_invalidates_refresh(self, client, mock_db):
        token, refresh = await register_and_login(client)
        await client.post("/api/v1/auth/logout-all", headers=auth_headers(token))
        res = await client.post("/api/v1/auth/refresh", json={"refresh_token": refresh})
        assert res.status_code == 401

    async def test_logout_all_requires_auth(self, client, mock_db):
        res = await client.post("/api/v1/auth/logout-all")
        assert res.status_code == 403

    async def test_logout_with_invalid_refresh_token(self, client, mock_db):
        """A token that is too short fails JWT decode → 401 or 422 depending on length."""
        res = await client.post("/api/v1/auth/logout", json={"refresh_token": "a" * 40})
        assert res.status_code in (401, 422)

    async def test_logout_all_revokes_multiple_sessions(self, client, mock_db):
        creds = {"email": REGISTER_PAYLOAD["email"], "password": REGISTER_PAYLOAD["password"]}
        await client.post("/api/v1/auth/register", json=REGISTER_PAYLOAD)
        r1 = (await client.post("/api/v1/auth/login", json=creds)).json()
        r2 = (await client.post("/api/v1/auth/login", json=creds)).json()
        await client.post("/api/v1/auth/logout-all", headers=auth_headers(r1["access_token"]))
        assert (await client.post("/api/v1/auth/refresh", json={"refresh_token": r1["refresh_token"]})).status_code == 401
        assert (await client.post("/api/v1/auth/refresh", json={"refresh_token": r2["refresh_token"]})).status_code == 401


# ── Update profile ────────────────────────────────────────────────────────────

class TestUpdateProfile:
    async def test_update_name_and_phone(self, client, mock_db):
        token, _ = await register_and_login(client)
        res = await client.put("/api/v1/auth/me", json={"name": "Updated Name", "phone": "9000000001"},
                               headers=auth_headers(token))
        assert res.status_code == 200
        assert res.json()["name"] == "Updated Name"
        assert res.json()["phone"] == "9000000001"

    async def test_update_persists_on_get_me(self, client, mock_db):
        token, _ = await register_and_login(client)
        await client.put("/api/v1/auth/me", json={"name": "New Name", "phone": "9000000002"},
                         headers=auth_headers(token))
        me = (await client.get("/api/v1/auth/me", headers=auth_headers(token))).json()
        assert me["name"] == "New Name"

    async def test_update_profile_unauthenticated(self, client, mock_db):
        res = await client.put("/api/v1/auth/me", json={"name": "X", "phone": "9000000001"})
        assert res.status_code == 403

    async def test_update_invalid_phone(self, client, mock_db):
        token, _ = await register_and_login(client)
        res = await client.put("/api/v1/auth/me", json={"name": "X", "phone": "123"},
                               headers=auth_headers(token))
        assert res.status_code == 422

    async def test_update_name_whitespace_stripped(self, client, mock_db):
        token, _ = await register_and_login(client)
        res = await client.put("/api/v1/auth/me", json={"name": "  Trimmed  ", "phone": "9000000003"},
                               headers=auth_headers(token))
        assert res.json()["name"] == "Trimmed"


# ── Change password ───────────────────────────────────────────────────────────

class TestChangePassword:
    async def test_change_password_success(self, client, mock_db):
        token, _ = await register_and_login(client)
        res = await client.post("/api/v1/auth/change-password",
                                json={"current_password": REGISTER_PAYLOAD["password"],
                                      "new_password": "newpassword999"},
                                headers=auth_headers(token))
        assert res.status_code == 200

    async def test_change_password_wrong_current(self, client, mock_db):
        token, _ = await register_and_login(client)
        res = await client.post("/api/v1/auth/change-password",
                                json={"current_password": "wrongpassword", "new_password": "newpassword999"},
                                headers=auth_headers(token))
        assert res.status_code == 400

    async def test_change_password_same_as_current(self, client, mock_db):
        token, _ = await register_and_login(client)
        res = await client.post("/api/v1/auth/change-password",
                                json={"current_password": REGISTER_PAYLOAD["password"],
                                      "new_password": REGISTER_PAYLOAD["password"]},
                                headers=auth_headers(token))
        assert res.status_code == 400

    async def test_change_password_revokes_all_sessions(self, client, mock_db):
        creds = {"email": REGISTER_PAYLOAD["email"], "password": REGISTER_PAYLOAD["password"]}
        await client.post("/api/v1/auth/register", json=REGISTER_PAYLOAD)
        r1 = (await client.post("/api/v1/auth/login", json=creds)).json()
        r2 = (await client.post("/api/v1/auth/login", json=creds)).json()
        await client.post("/api/v1/auth/change-password",
                          json={"current_password": REGISTER_PAYLOAD["password"], "new_password": "brandnew999"},
                          headers=auth_headers(r1["access_token"]))
        assert (await client.post("/api/v1/auth/refresh", json={"refresh_token": r1["refresh_token"]})).status_code == 401
        assert (await client.post("/api/v1/auth/refresh", json={"refresh_token": r2["refresh_token"]})).status_code == 401

    async def test_new_password_can_login(self, client, mock_db):
        token, _ = await register_and_login(client)
        await client.post("/api/v1/auth/change-password",
                          json={"current_password": REGISTER_PAYLOAD["password"], "new_password": "brandnew999"},
                          headers=auth_headers(token))
        res = await client.post("/api/v1/auth/login",
                                json={"email": REGISTER_PAYLOAD["email"], "password": "brandnew999"})
        assert res.status_code == 200

    async def test_old_password_rejected_after_change(self, client, mock_db):
        token, _ = await register_and_login(client)
        await client.post("/api/v1/auth/change-password",
                          json={"current_password": REGISTER_PAYLOAD["password"], "new_password": "brandnew999"},
                          headers=auth_headers(token))
        res = await client.post("/api/v1/auth/login",
                                json={"email": REGISTER_PAYLOAD["email"], "password": REGISTER_PAYLOAD["password"]})
        assert res.status_code == 401

    async def test_change_password_unauthenticated(self, client, mock_db):
        res = await client.post("/api/v1/auth/change-password",
                                json={"current_password": "old", "new_password": "newpassword999"})
        assert res.status_code == 403
