import pytest
from pydantic import ValidationError
from app.models.auth import RegisterRequest, LoginRequest, ProfileUpdateRequest, ChangePasswordRequest
from app.models.property import PropertyCreate, PurchaseRequest


class TestRegisterRequest:
    def test_valid_registration(self):
        req = RegisterRequest(
            name="John Doe",
            email="john@example.com",
            phone="9876543210",
            password="securepass123",
        )
        assert req.name == "John Doe"
        assert req.email == "john@example.com"

    def test_name_too_short(self):
        with pytest.raises(ValidationError):
            RegisterRequest(name="J", email="j@example.com", phone="9876543210", password="securepass123")

    def test_name_strips_whitespace(self):
        req = RegisterRequest(name="  Alice  ", email="a@example.com", phone="9876543210", password="securepass123")
        assert req.name == "Alice"

    def test_invalid_email(self):
        with pytest.raises(ValidationError):
            RegisterRequest(name="Alice", email="not-an-email", phone="9876543210", password="securepass123")

    def test_phone_must_be_10_digits(self):
        with pytest.raises(ValidationError):
            RegisterRequest(name="Alice", email="a@example.com", phone="12345", password="securepass123")

    def test_phone_must_be_digits_only(self):
        with pytest.raises(ValidationError):
            RegisterRequest(name="Alice", email="a@example.com", phone="98765abcde", password="securepass123")

    def test_password_too_short(self):
        with pytest.raises(ValidationError):
            RegisterRequest(name="Alice", email="a@example.com", phone="9876543210", password="short")

    def test_password_max_length(self):
        with pytest.raises(ValidationError):
            RegisterRequest(name="Alice", email="a@example.com", phone="9876543210", password="a" * 129)


class TestLoginRequest:
    def test_valid_login(self):
        req = LoginRequest(email="user@example.com", password="mypassword")
        assert req.email == "user@example.com"

    def test_invalid_email(self):
        with pytest.raises(ValidationError):
            LoginRequest(email="bad-email", password="mypassword")

    def test_password_too_short(self):
        with pytest.raises(ValidationError):
            LoginRequest(email="user@example.com", password="short")


class TestProfileUpdateRequest:
    def test_valid_update(self):
        req = ProfileUpdateRequest(name="Jane Doe", phone="9123456780")
        assert req.name == "Jane Doe"

    def test_name_strips_whitespace(self):
        req = ProfileUpdateRequest(name="  Bob  ", phone="9123456780")
        assert req.name == "Bob"

    def test_phone_must_be_10_digits(self):
        with pytest.raises(ValidationError):
            ProfileUpdateRequest(name="Bob", phone="123")


class TestChangePasswordRequest:
    def test_valid_change(self):
        req = ChangePasswordRequest(current_password="oldpassword", new_password="newpassword")
        assert req.current_password == "oldpassword"

    def test_current_password_too_short(self):
        with pytest.raises(ValidationError):
            ChangePasswordRequest(current_password="short", new_password="newpassword")

    def test_new_password_too_short(self):
        with pytest.raises(ValidationError):
            ChangePasswordRequest(current_password="oldpassword", new_password="short")


class TestPropertyCreate:
    def test_valid_property(self):
        prop = PropertyCreate(
            title="Nice Apartment",
            description="A beautiful 2BHK apartment in the city center.",
            city="Mumbai",
            area_name="Bandra West",
            bhk=2,
            bathrooms=2,
            square_feet=900,
            price=5000000.0,
            lifestyle_tags=["Gym", "Parking"],
        )
        assert prop.title == "Nice Apartment"
        assert prop.lifestyle_tags == ["gym", "parking"]  # normalized to lowercase

    def test_title_too_short(self):
        with pytest.raises(ValidationError):
            PropertyCreate(
                title="AB", description="A beautiful 2BHK apartment.", city="Mumbai",
                area_name="Bandra", bhk=2, bathrooms=2, square_feet=900, price=5000000.0,
            )

    def test_bhk_must_be_at_least_1(self):
        with pytest.raises(ValidationError):
            PropertyCreate(
                title="Nice Apartment", description="A beautiful 2BHK apartment.", city="Mumbai",
                area_name="Bandra", bhk=0, bathrooms=2, square_feet=900, price=5000000.0,
            )

    def test_price_must_be_positive(self):
        with pytest.raises(ValidationError):
            PropertyCreate(
                title="Nice Apartment", description="A beautiful 2BHK apartment.", city="Mumbai",
                area_name="Bandra", bhk=2, bathrooms=2, square_feet=900, price=0,
            )

    def test_square_feet_minimum(self):
        with pytest.raises(ValidationError):
            PropertyCreate(
                title="Nice Apartment", description="A beautiful 2BHK apartment.", city="Mumbai",
                area_name="Bandra", bhk=2, bathrooms=2, square_feet=50, price=5000000.0,
            )

    def test_lifestyle_tags_capped_at_15(self):
        tags = [f"tag{i}" for i in range(20)]
        prop = PropertyCreate(
            title="Nice Apartment", description="A beautiful 2BHK apartment.", city="Mumbai",
            area_name="Bandra", bhk=2, bathrooms=2, square_feet=900, price=5000000.0,
            lifestyle_tags=tags,
        )
        assert len(prop.lifestyle_tags) == 15

    def test_empty_lifestyle_tags_allowed(self):
        prop = PropertyCreate(
            title="Nice Apartment", description="A beautiful 2BHK apartment.", city="Mumbai",
            area_name="Bandra", bhk=2, bathrooms=2, square_feet=900, price=5000000.0,
        )
        assert prop.lifestyle_tags == []


class TestPurchaseRequest:
    def test_default_payment_method_is_card(self):
        req = PurchaseRequest()
        assert req.payment_method == "card"

    def test_cash_is_valid(self):
        req = PurchaseRequest(payment_method="cash")
        assert req.payment_method == "cash"

    def test_invalid_payment_method(self):
        with pytest.raises(ValidationError):
            PurchaseRequest(payment_method="crypto")

    def test_payment_method_normalized_to_lowercase(self):
        req = PurchaseRequest(payment_method="CARD")
        assert req.payment_method == "card"
