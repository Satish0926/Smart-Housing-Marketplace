import pytest
from app.utils.security import (
    hash_password,
    verify_password,
    hash_refresh_token,
    create_access_token,
    create_refresh_token,
    decode_token,
    TokenError,
)


class TestHashPassword:
    def test_returns_string(self):
        assert isinstance(hash_password("secret"), str)

    def test_different_hashes_for_same_password(self):
        h1 = hash_password("secret")
        h2 = hash_password("secret")
        assert h1 != h2  # bcrypt uses random salt

    def test_verify_correct_password(self):
        hashed = hash_password("mypassword")
        assert verify_password("mypassword", hashed) is True

    def test_verify_wrong_password(self):
        hashed = hash_password("mypassword")
        assert verify_password("wrongpassword", hashed) is False

    def test_verify_empty_password_fails(self):
        hashed = hash_password("mypassword")
        assert verify_password("", hashed) is False

    def test_hash_is_not_plaintext(self):
        hashed = hash_password("secret")
        assert "secret" not in hashed


class TestHashRefreshToken:
    def test_returns_hex_string(self):
        result = hash_refresh_token("sometoken")
        assert isinstance(result, str)
        assert len(result) == 64  # SHA-256 hex digest

    def test_deterministic(self):
        assert hash_refresh_token("abc") == hash_refresh_token("abc")

    def test_different_tokens_different_hashes(self):
        assert hash_refresh_token("token1") != hash_refresh_token("token2")


class TestCreateAccessToken:
    def test_returns_string(self):
        token = create_access_token(subject="user123", role="user")
        assert isinstance(token, str)

    def test_decode_contains_correct_subject(self):
        token = create_access_token(subject="user123", role="user")
        payload = decode_token(token)
        assert payload["sub"] == "user123"

    def test_decode_contains_correct_role(self):
        token = create_access_token(subject="user123", role="admin")
        payload = decode_token(token)
        assert payload["role"] == "admin"

    def test_token_type_is_access(self):
        token = create_access_token(subject="user123", role="user")
        payload = decode_token(token)
        assert payload["type"] == "access"

    def test_has_exp_and_iat(self):
        token = create_access_token(subject="user123", role="user")
        payload = decode_token(token)
        assert "exp" in payload
        assert "iat" in payload


class TestCreateRefreshToken:
    def test_returns_tuple_of_three(self):
        result = create_refresh_token(subject="user123")
        assert len(result) == 3

    def test_token_is_string(self):
        token, jti, expire = create_refresh_token(subject="user123")
        assert isinstance(token, str)

    def test_jti_is_string(self):
        token, jti, expire = create_refresh_token(subject="user123")
        assert isinstance(jti, str)
        assert len(jti) > 0

    def test_token_type_is_refresh(self):
        token, jti, expire = create_refresh_token(subject="user123")
        payload = decode_token(token)
        assert payload["type"] == "refresh"

    def test_jti_matches_payload(self):
        token, jti, expire = create_refresh_token(subject="user123")
        payload = decode_token(token)
        assert payload["jti"] == jti

    def test_unique_jti_each_call(self):
        _, jti1, _ = create_refresh_token(subject="user123")
        _, jti2, _ = create_refresh_token(subject="user123")
        assert jti1 != jti2


class TestDecodeToken:
    def test_raises_token_error_for_garbage(self):
        with pytest.raises(TokenError):
            decode_token("not.a.valid.token")

    def test_raises_token_error_for_empty_string(self):
        with pytest.raises(TokenError):
            decode_token("")

    def test_raises_token_error_for_tampered_token(self):
        token = create_access_token(subject="user123", role="user")
        tampered = token[:-5] + "XXXXX"
        with pytest.raises(TokenError):
            decode_token(tampered)
