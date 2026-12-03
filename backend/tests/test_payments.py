
from datetime import datetime, timedelta, timezone
from decimal import Decimal
from types import SimpleNamespace
from unittest.mock import AsyncMock

import pytest
from fastapi import FastAPI, HTTPException
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.api.auth import get_current_user
from app.api.payments import router
from app.core.config import settings
from app.db import Base, get_db
from app.models.user import User
from app.models.passenger import Passenger
from app.models.booking import Booking
from app.models.payment import Payment
from app.services.duffel import DuffelAPIError


# ==========================================
# Test Fixtures
# ==========================================

@pytest.fixture
def env(monkeypatch):
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )

    TestingSessionLocal = sessionmaker(
        bind=engine,
        autoflush=False,
        autocommit=False,
    )

    Base.metadata.create_all(bind=engine)

    with TestingSessionLocal() as db:
        booking = Booking(
            user_id=1,
            offer_id="off_test123",
            duffel_order_id="ord_test123",
            airline_reference="ABC123",
            status="held",
            total_amount=Decimal("51.79"),
            currency="EUR",
            passenger_details=[],
            flight_details={},
        )

        db.add(booking)
        db.commit()
        db.refresh(booking)

        booking_id = booking.id

    current = {"user_id": 1}

    def override_get_db():
        db = TestingSessionLocal()

        try:
            yield db
        finally:
            db.close()

    def override_get_current_user():
        if current["user_id"] is None:
            raise HTTPException(
                status_code=401,
                detail="Not authenticated",
            )

        return SimpleNamespace(
            id=current["user_id"]
        )

    monkeypatch.setattr(
        settings,
        "app_env",
        "test",
    )

    monkeypatch.setattr(
        settings,
        "duffel_access_token",
        "duffel_test_mock_token",
    )

    order = {
        "id": "ord_test123",
        "total_amount": "51.79",
        "total_currency": "EUR",
        "live_mode": False,
        "cancelled_at": None,
        "payment_status": {
            "awaiting_payment": True,
            "payment_required_by": (
                datetime.now(timezone.utc)
                + timedelta(hours=1)
            ).isoformat(),
        },
    }

    mock_order = AsyncMock(
        return_value={"data": order}
    )

    monkeypatch.setattr(
        "app.services.payment.get_order",
        mock_order,
    )

    app = FastAPI()
    app.include_router(router)

    app.dependency_overrides[get_db] = (
        override_get_db
    )

    app.dependency_overrides[get_current_user] = (
        override_get_current_user
    )

    payload = {
        "booking_id": booking_id,
        "simulate_failure": False,
    }

    try:
        with TestClient(app) as client:
            yield SimpleNamespace(
                client=client,
                payload=payload,
                current=current,
                order=order,
                mock_order=mock_order,
                booking_id=booking_id,
                session_factory=TestingSessionLocal,
            )
    finally:
        app.dependency_overrides.clear()
        Base.metadata.drop_all(bind=engine)
        engine.dispose()


# ==========================================
# Helper Functions
# ==========================================

def submit_payment(env, simulate_failure=False, **extra):
    return env.client.post(
        "/api/v1/payments",
        json={
            **env.payload,
            "simulate_failure": simulate_failure,
            **extra,
        },
    )


def update_booking(env, **fields):
    with env.session_factory() as db:
        booking = db.get(
            Booking,
            env.booking_id,
        )

        for name, value in fields.items():
            setattr(booking, name, value)

        db.commit()


# ==========================================
# 01. Successful Mock Payment
# ==========================================

def test_create_payment_success(env):
    response = submit_payment(env)

    assert response.status_code == 201

    data = response.json()

    assert data["status"] == "succeeded"
    assert data["booking_id"] == env.booking_id
    assert data["user_id"] == 1
    assert data["amount"] == "51.79"
    assert data["currency"] == "EUR"
    assert data["payment_method"] == "mock"
    assert data["failure_reason"] is None
    assert data["payment_reference"].startswith("PAY-")

    env.mock_order.assert_awaited_once_with(
        "ord_test123"
    )


# ==========================================
# 02. Simulated Payment Failure
# ==========================================

def test_create_payment_failure(env):
    response = submit_payment(
        env,
        simulate_failure=True,
    )

    assert response.status_code == 201

    data = response.json()

    assert data["status"] == "failed"
    assert data["failure_reason"] == (
        "Simulated payment failure."
    )


# ==========================================
# 03. Retry After Failure
# ==========================================

def test_retry_after_failure(env):
    first = submit_payment(
        env,
        simulate_failure=True,
    )

    second = submit_payment(env)

    assert first.status_code == 201
    assert first.json()["status"] == "failed"

    assert second.status_code == 201
    assert second.json()["status"] == "succeeded"

    assert first.json()["id"] != second.json()["id"]


# ==========================================
# 04. Duplicate Successful Payment
# ==========================================

def test_duplicate_successful_payment(env):
    first = submit_payment(env)
    second = submit_payment(env)

    assert first.status_code == 201
    assert second.status_code == 409

    assert second.json()["detail"] == (
        "A successful mock payment already exists."
    )

    env.mock_order.assert_awaited_once()


# ==========================================
# 05. Failure Attempt After Success
# ==========================================

def test_failure_attempt_after_success(env):
    first = submit_payment(env)

    second = submit_payment(
        env,
        simulate_failure=True,
    )

    assert first.status_code == 201
    assert second.status_code == 409


# ==========================================
# 06. Database Persistence
# ==========================================

def test_payment_saved_in_database(env):
    response = submit_payment(env)

    assert response.status_code == 201

    payment_id = response.json()["id"]

    with env.session_factory() as db:
        payment = db.get(
            Payment,
            payment_id,
        )

        assert payment is not None
        assert payment.status == "succeeded"
        assert payment.amount == Decimal("51.79")
        assert payment.currency == "EUR"
        assert payment.payment_method == "mock"


# ==========================================
# 07. Booking Status Remains Held
# ==========================================

def test_booking_status_remains_held(env):
    response = submit_payment(env)

    assert response.status_code == 201

    with env.session_factory() as db:
        booking = db.get(
            Booking,
            env.booking_id,
        )

        assert booking.status == "held"
        assert booking.duffel_order_id == "ord_test123"


# ==========================================
# 08. Amount From Database
# ==========================================

def test_payment_requires_review_if_duffel_order_total_changes(env):
    env.order.update(total_amount="99.50", total_currency="GBP")
    stale_price = {"expected_amount": "51.79", "expected_currency": "EUR"}
    for _ in range(2):
        response = submit_payment(env, **stale_price)
        assert response.status_code == 409
        assert response.json()["detail"]["total_amount"] == "99.50"
        assert response.json()["detail"]["currency"] == "GBP"

    response = submit_payment(env, expected_amount="99.50", expected_currency="GBP")
    assert response.status_code == 201
    assert response.json()["amount"] == "99.50"
    assert response.json()["currency"] == "GBP"


# ==========================================
# 09. List Payments
# ==========================================

def test_list_payments(env):
    created = submit_payment(env)

    assert created.status_code == 201

    response = env.client.get(
        "/api/v1/payments"
    )

    assert response.status_code == 200

    data = response.json()

    assert data["total"] == 1
    assert len(data["items"]) == 1
    assert data["items"][0]["status"] == "succeeded"


# ==========================================
# 10. Empty Payment List
# ==========================================

def test_empty_payment_list(env):
    response = env.client.get(
        "/api/v1/payments"
    )

    assert response.status_code == 200
    assert response.json()["total"] == 0
    assert response.json()["items"] == []


# ==========================================
# 11. Filter Payments By Booking
# ==========================================

def test_filter_payments_by_booking(env):
    created = submit_payment(env)

    assert created.status_code == 201

    response = env.client.get(
        "/api/v1/payments",
        params={
            "booking_id": env.booking_id
        },
    )

    assert response.status_code == 200
    assert response.json()["total"] == 1

    other = env.client.get(
        "/api/v1/payments",
        params={"booking_id": 999999},
    )

    assert other.status_code == 200
    assert other.json()["total"] == 0


# ==========================================
# 12. Payment Details
# ==========================================

def test_get_payment_details(env):
    created = submit_payment(env)

    assert created.status_code == 201

    payment_id = created.json()["id"]

    response = env.client.get(
        f"/api/v1/payments/{payment_id}"
    )

    assert response.status_code == 200
    assert response.json()["id"] == payment_id
    assert response.json()["status"] == "succeeded"


# ==========================================
# 13. Payment Not Found
# ==========================================

def test_payment_not_found(env):
    response = env.client.get(
        "/api/v1/payments/999999"
    )

    assert response.status_code == 404


# ==========================================
# 14. Booking Not Found
# ==========================================

def test_booking_not_found(env):
    response = env.client.post(
        "/api/v1/payments",
        json={
            "booking_id": 999999,
            "simulate_failure": False,
        },
    )

    assert response.status_code == 404

    env.mock_order.assert_not_awaited()


# ==========================================
# 15-21. Invalid Booking Status
# ==========================================

@pytest.mark.parametrize(
    "status",
    [
        "pending",
        "processing",
        "confirmed",
        "failed",
        "unknown",
        "expired",
        "cancelled",
    ],
)
def test_invalid_booking_status(env, status):
    update_booking(
        env,
        status=status,
    )

    response = submit_payment(env)

    assert response.status_code == 409

    env.mock_order.assert_not_awaited()


# ==========================================
# 22. Missing Provider Order
# ==========================================

def test_missing_provider_order(env):
    update_booking(
        env,
        duffel_order_id=None,
    )

    response = submit_payment(env)

    assert response.status_code == 409

    env.mock_order.assert_not_awaited()


# ==========================================
# 23. Expired Payment Deadline
# ==========================================

def test_expired_payment_deadline(env):
    env.order["payment_status"][
        "payment_required_by"
    ] = (
        datetime.now(timezone.utc)
        - timedelta(minutes=5)
    ).isoformat()

    response = submit_payment(env)

    assert response.status_code == 409

    assert response.json()["detail"] == (
        "The booking payment deadline has expired."
    )


# ==========================================
# 24. Missing Payment Deadline
# ==========================================

def test_missing_payment_deadline(env):
    env.order["payment_status"][
        "payment_required_by"
    ] = None

    response = submit_payment(env)

    assert response.status_code == 409


# ==========================================
# 25. Invalid Payment Deadline
# ==========================================

def test_invalid_payment_deadline(env):
    env.order["payment_status"][
        "payment_required_by"
    ] = "invalid-date"

    response = submit_payment(env)

    assert response.status_code == 502


# ==========================================
# 26. Deadline Without Timezone
# ==========================================

def test_deadline_without_timezone(env):
    env.order["payment_status"][
        "payment_required_by"
    ] = "2099-01-01T12:00:00"

    response = submit_payment(env)

    assert response.status_code == 502


# ==========================================
# 27. Cancelled Provider Order
# ==========================================

def test_cancelled_provider_order(env):
    env.order["cancelled_at"] = (
        datetime.now(timezone.utc).isoformat()
    )

    response = submit_payment(env)

    assert response.status_code == 409


# ==========================================
# 28. Provider Order Not Awaiting Payment
# ==========================================

def test_order_not_awaiting_payment(env):
    env.order["payment_status"][
        "awaiting_payment"
    ] = False

    response = submit_payment(env)

    assert response.status_code == 409


# ==========================================
# 29. Reject Live Provider Order
# ==========================================

def test_reject_live_provider_order(env):
    env.order["live_mode"] = True

    response = submit_payment(env)

    assert response.status_code == 409


# ==========================================
# 30. Provider Order ID Mismatch
# ==========================================

def test_provider_order_id_mismatch(env):
    env.order["id"] = "ord_different123"

    response = submit_payment(env)

    assert response.status_code == 502


# ==========================================
# 31. Provider API Failure
# ==========================================

def test_provider_api_failure(env):
    env.mock_order.side_effect = DuffelAPIError(
        "Provider unavailable"
    )

    response = submit_payment(env)

    assert response.status_code == 502

    assert response.json()["detail"] == (
        "Unable to verify the provider order."
    )

    with env.session_factory() as db:
        assert db.query(Payment).count() == 0


# ==========================================
# 32. Invalid Provider Response
# ==========================================

def test_invalid_provider_response(env):
    env.mock_order.return_value = {
        "data": None
    }

    response = submit_payment(env)

    assert response.status_code == 502


# ==========================================
# 33. Production Environment Protection
# ==========================================

def test_mock_payment_disabled_in_production(
    env,
    monkeypatch,
):
    monkeypatch.setattr(
        settings,
        "app_env",
        "production",
    )

    response = submit_payment(env)

    assert response.status_code == 403

    env.mock_order.assert_not_awaited()


# ==========================================
# 34. Reject Live API Token
# ==========================================

def test_reject_live_api_token(
    env,
    monkeypatch,
):
    monkeypatch.setattr(
        settings,
        "duffel_access_token",
        "duffel_live_fake_token",
    )

    response = submit_payment(env)

    assert response.status_code == 403

    env.mock_order.assert_not_awaited()


# ==========================================
# 35. Missing API Token
# ==========================================

def test_missing_api_token(
    env,
    monkeypatch,
):
    monkeypatch.setattr(
        settings,
        "duffel_access_token",
        "",
    )

    response = submit_payment(env)

    assert response.status_code == 403

    env.mock_order.assert_not_awaited()


# ==========================================
# 36-38. Authentication Required
# ==========================================

@pytest.mark.parametrize(
    "method,path",
    [
        ("POST", "/api/v1/payments"),
        ("GET", "/api/v1/payments"),
        ("GET", "/api/v1/payments/1"),
    ],
)
def test_payment_requires_authentication(
    env,
    method,
    path,
):
    env.current["user_id"] = None

    if method == "POST":
        response = env.client.post(
            path,
            json=env.payload,
        )
    else:
        response = env.client.get(path)

    assert response.status_code == 401

    env.mock_order.assert_not_awaited()


# ==========================================
# 39. Cross-user Booking Protection
# ==========================================

def test_cannot_pay_other_users_booking(env):
    env.current["user_id"] = 2

    response = submit_payment(env)

    assert response.status_code == 404

    env.mock_order.assert_not_awaited()


# ==========================================
# 40. Cross-user Payment Details
# ==========================================

def test_cannot_read_other_users_payment(env):
    created = submit_payment(env)

    assert created.status_code == 201

    payment_id = created.json()["id"]

    env.current["user_id"] = 2

    response = env.client.get(
        f"/api/v1/payments/{payment_id}"
    )

    assert response.status_code == 404


# ==========================================
# 41. Cross-user Payment List
# ==========================================

def test_payment_list_user_isolation(env):
    created = submit_payment(env)

    assert created.status_code == 201

    env.current["user_id"] = 2

    response = env.client.get(
        "/api/v1/payments"
    )

    assert response.status_code == 200
    assert response.json()["total"] == 0
    assert response.json()["items"] == []


# ==========================================
# 42-49. Invalid Payment Requests
# ==========================================

@pytest.mark.parametrize(
    "invalid_fields",
    [
        {"booking_id": 0},
        {"booking_id": -1},
        {"booking_id": "invalid"},
        {"booking_id": None},
        {"simulate_failure": "invalid"},
        {"amount": "0.01"},
        {"currency": "USD"},
        {"user_id": 999},
    ],
)
def test_invalid_payment_request(
    env,
    invalid_fields,
):
    payload = {
        **env.payload,
        **invalid_fields,
    }

    response = env.client.post(
        "/api/v1/payments",
        json=payload,
    )

    assert response.status_code == 422

    env.mock_order.assert_not_awaited()


# ==========================================
# 50. Missing Booking ID
# ==========================================

def test_missing_booking_id(env):
    response = env.client.post(
        "/api/v1/payments",
        json={"simulate_failure": False},
    )

    assert response.status_code == 422


# ==========================================
# 51. Payment Pagination
# ==========================================

def test_payment_pagination(env):
    first = submit_payment(
        env,
        simulate_failure=True,
    )

    second = submit_payment(env)

    assert first.status_code == 201
    assert second.status_code == 201

    response = env.client.get(
        "/api/v1/payments",
        params={
            "page": 1,
            "page_size": 1,
        },
    )

    assert response.status_code == 200

    data = response.json()

    assert data["total"] == 2
    assert data["page"] == 1
    assert data["page_size"] == 1
    assert len(data["items"]) == 1
    assert data["items"][0]["id"] == second.json()["id"]

    next_page = env.client.get(
        "/api/v1/payments",
        params={
            "page": 2,
            "page_size": 1,
        },
    )

    assert next_page.status_code == 200
    assert next_page.json()["items"][0]["id"] == (
        first.json()["id"]
    )


# ==========================================
# 52-55. Invalid Pagination
# ==========================================

@pytest.mark.parametrize(
    "query",
    [
        "page=0",
        "page_size=0",
        "page_size=101",
        "booking_id=0",
    ],
)
def test_invalid_pagination(env, query):
    response = env.client.get(
        f"/api/v1/payments?{query}"
    )

    assert response.status_code == 422


# ==========================================
# 56. Database Unique Index Protection
# ==========================================

def test_database_prevents_duplicate_success(env):
    created = submit_payment(env)

    assert created.status_code == 201

    with env.session_factory() as db:
        duplicate = Payment(
            booking_id=env.booking_id,
            user_id=1,
            amount=Decimal("51.79"),
            currency="EUR",
            payment_method="mock",
            status="succeeded",
        )

        db.add(duplicate)

        with pytest.raises(IntegrityError):
            db.commit()

        db.rollback()

        assert db.query(Payment).count() == 1


# ==========================================
# 57-59. Database Check Constraints
# ==========================================

@pytest.mark.parametrize(
    "invalid_fields",
    [
        {"amount": Decimal("0.00")},
        {"status": "invalid"},
        {"payment_method": "stripe"},
    ],
)
def test_payment_database_constraints(
    env,
    invalid_fields,
):
    fields = {
        "booking_id": env.booking_id,
        "user_id": 1,
        "amount": Decimal("51.79"),
        "currency": "EUR",
        "payment_method": "mock",
        "status": "succeeded",
    }

    fields.update(invalid_fields)

    with env.session_factory() as db:
        payment = Payment(**fields)

        db.add(payment)

        with pytest.raises(IntegrityError):
            db.commit()

        db.rollback()

        assert db.query(Payment).count() == 0
