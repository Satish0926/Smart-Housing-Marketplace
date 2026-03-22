import pytest
from app.services.emi_service import calculate_emi, get_approval_status


class TestCalculateEmi:
    def test_returns_tuple_of_three(self):
        result = calculate_emi(1000000, 8.5, 240)
        assert len(result) == 3

    def test_standard_emi_calculation(self):
        monthly_emi, total, interest = calculate_emi(1000000, 8.5, 240)
        assert abs(monthly_emi - 8678.23) < 1.0

    def test_total_equals_emi_times_months(self):
        monthly_emi, total, interest = calculate_emi(1000000, 8.5, 240)
        assert abs(total - monthly_emi * 240) < 1.0

    def test_interest_equals_total_minus_principal(self):
        monthly_emi, total, interest = calculate_emi(1000000, 8.5, 240)
        assert abs(interest - (total - 1000000)) < 1.0

    def test_zero_rate_returns_equal_installments(self):
        monthly_emi, total, interest = calculate_emi(1200000, 0, 120)
        assert abs(monthly_emi - 10000.0) < 0.01
        assert abs(interest) < 0.01

    def test_higher_rate_means_higher_total(self):
        _, total_low, _ = calculate_emi(1000000, 6.0, 240)
        _, total_high, _ = calculate_emi(1000000, 12.0, 240)
        assert total_high > total_low

    def test_longer_tenure_lower_emi(self):
        emi_short, _, _ = calculate_emi(1000000, 8.0, 120)
        emi_long, _, _ = calculate_emi(1000000, 8.0, 240)
        assert emi_long < emi_short

    def test_longer_tenure_higher_interest(self):
        _, _, interest_short = calculate_emi(1000000, 8.0, 120)
        _, _, interest_long = calculate_emi(1000000, 8.0, 240)
        assert interest_long > interest_short

    def test_values_are_rounded_to_two_decimals(self):
        monthly_emi, total, interest = calculate_emi(750000, 9.5, 180)
        assert monthly_emi == round(monthly_emi, 2)
        assert total == round(total, 2)
        assert interest == round(interest, 2)


class TestGetApprovalStatus:
    def test_approved_when_income_is_high(self):
        # EMI of ~8678, income 500000 >> threshold
        assert get_approval_status(500000, 8678) == "approved"

    def test_pending_when_income_is_low(self):
        # EMI of 8678, threshold = max(120000, 8678*0.65) = 120000
        # income 50000 < 120000
        assert get_approval_status(50000, 8678) == "pending"

    def test_threshold_uses_emi_factor_when_large(self):
        # EMI = 300000, threshold = max(120000, 300000*0.65) = 195000
        assert get_approval_status(200000, 300000) == "approved"
        assert get_approval_status(190000, 300000) == "pending"

    def test_minimum_threshold_is_120000(self):
        # Even with tiny EMI, threshold is at least 120000
        assert get_approval_status(119999, 100) == "pending"
        assert get_approval_status(120000, 100) == "approved"
