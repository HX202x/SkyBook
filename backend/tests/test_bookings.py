
from datetime import date, datetime, timedelta, timezone
from types import SimpleNamespace
from unittest.mock import AsyncMock

import pytest
from fastapi import FastAPI, HTTPException
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.api.auth import get_current_user
from app.api.bookings import router
from app.core.config import settings
from app.db import Base, get_db
from app.models.user import User
from app.models.passenger import Passenger
from app.models.booking import Booking
from app.models.payment import Payment
from app.services.duffel import (
    DuffelAPIError,
    DuffelOrderRejected,
    DuffelOrderUnknown,
)


# ==========================================
# Test fixtures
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

    db = TestingSessionLocal()

    passenger = Passenger(
        user_id=1,
        given_name="John",
        family_name="Smith",
        born_on=date(1990, 5, 15),
        title="mr",
        gender="m",
        email="john@example.com",
        phone_number="+4915123456789",
    )

    db.add(passenger)
    db.commit()
    db.refresh(passenger)

    passenger_id = passenger.id
    db.close()

    current = {"user_id": 1}

    def override_get_db():
        session = TestingSessionLocal()
        try:
            yield session
        finally:
            session.close()

    def override_get_current_user():
        if current["user_id"] is None:
            raise HTTPException(
                status_code=401,
                detail="Not authenticated",
            )

        return SimpleNamespace(
            id=current["user_id"]
        )

    offer = {
        "id": "off_test123",
        "total_amount": "51.79",
        "total_currency": "EUR",
        "expires_at": (
            datetime.now(timezone.utc)
            + timedelta(hours=1)
        ).isoformat(),
        "live_mode": False,
        "payment_requirements": {
            "requires_instant_payment": False
        },
        "passengers": [
            {
                "id": "pas_test123",
                "type": "adult",
            }
        ],
        "slices": [],
        "owner": {
            "name": "Duffel Airways",
            "iata_code": "ZZ",
        },
    }

    order = {
        "data": {
            "id": "ord_test123",
            "booking_reference": "ABC123",
            "total_amount": "51.79",
            "total_currency": "EUR",
            "live_mode": False,
            "payment_status": {
                "awaiting_payment": True,
                "payment_required_by": (
                    datetime.now(timezone.utc)
                    + timedelta(hours=1)
                ).isoformat(),
            },
        }
    }

    mock_offer = AsyncMock(
        return_value={"data": offer}
    )

    mock_order = AsyncMock(
        return_value=order
    )

    monkeypatch.setattr(
        "app.api.bookings.get_offer",
        mock_offer,
    )

    monkeypatch.setattr(
        "app.api.bookings.create_order",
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
        "offer_id": "off_test123",
        "passenger_ids": [passenger_id],
        "expected_amount": "51.79",
        "expected_currency": "EUR",
    }

    try:
        with TestClient(app) as client:
            yield SimpleNamespace(
                client=client,
                payload=payload,
                current=current,
                offer=offer,
                mock_offer=mock_offer,
                mock_order=mock_order,
                session_factory=TestingSessionLocal,
                passenger_id=passenger_id,
            )
    finally:
        app.dependency_overrides.clear()
        Base.metadata.drop_all(bind=engine)
        engine.dispose()


# ==========================================
# 01. Successful booking
# ==========================================

def test_mock_ticket_issuance_requires_paid_owned_booking_and_is_repeatable(env, monkeypatch):
    monkeypatch.setattr(settings, "app_env", "test")
    monkeypatch.setattr(settings, "duffel_access_token", "duffel_test_placeholder")
    booking = env.client.post("/api/v1/bookings", json=env.payload).json()
    url = f"/api/v1/bookings/{booking['id']}"

    assert env.client.post(f"{url}/mock-tickets").status_code == 409
    with env.session_factory() as session:
        session.add(Payment(
            booking_id=booking["id"],
            user_id=1,
            amount=booking["total_amount"],
            currency=booking["currency"],
            status="succeeded",
        ))
        session.commit()

    env.current["user_id"] = 2
    assert env.client.post(f"{url}/mock-tickets").status_code == 404
    env.current["user_id"] = 1

    response = env.client.post(f"{url}/mock-tickets")
    assert response.status_code == 200
    result = response.json()
    assert result["status"] == "confirmed"
    issuance = result["mock_ticket_issuance"]
    assert issuance["issued_at"]
    assert issuance["tickets"] == [{
        "ticket_number": f"DEMO-{booking['booking_reference']}-01",
        "passenger_name": "John Smith",
    }]
    assert env.client.post(f"{url}/mock-tickets").json()["mock_ticket_issuance"] == issuance
    assert env.client.get(url).json()["mock_ticket_issuance"] == issuance


def test_booking_accepts_details_without_saving_them_to_the_profile(env):
    with env.session_factory() as session:
        passenger = session.get(Passenger, env.passenger_id)
        passenger.title = ""
        passenger.gender = ""
        session.commit()

    url = "/api/v1/bookings"
    assert env.client.post(url, json=env.payload).status_code == 422
    env.mock_order.assert_not_awaited()

    payload = {
        **env.payload,
        "passenger_requirements": {str(env.passenger_id): {"title": "ms", "gender": "f"}},
    }
    assert env.client.post(url, json=payload).status_code == 201
    sent = env.mock_order.await_args.kwargs["passengers"][0]
    assert (sent["title"], sent["gender"]) == ("ms", "f")
    with env.session_factory() as session:
        passenger = session.get(Passenger, env.passenger_id)
        assert (passenger.title, passenger.gender) == ("", "")


def test_booking_uses_the_duffel_order_price_when_it_differs_from_offer(env):
    env.mock_order.return_value["data"].update(total_amount="54.25", total_currency="GBP")
    response = env.client.post("/api/v1/bookings", json=env.payload)

    assert response.status_code == 201
    assert response.json()["status"] == "held"
    assert response.json()["total_amount"] == "54.25"
    assert response.json()["currency"] == "GBP"


def test_create_booking_success(env):
    response = env.client.post(
        "/api/v1/bookings",
        json=env.payload,
    )

    assert response.status_code == 201

    data = response.json()

    assert data["status"] == "held"
    assert data["duffel_order_id"] == "ord_test123"
    assert data["airline_reference"] == "ABC123"
    assert data["total_amount"] == "51.79"
    assert data["currency"] == "EUR"
    assert data["user_id"] == 1
    assert data["booking_reference"].startswith("SB-")

    env.mock_order.assert_awaited_once()


# ==========================================
# 02. Database persistence
# ==========================================

def test_booking_saved_in_database(env):
    response = env.client.post(
        "/api/v1/bookings",
        json=env.payload,
    )

    assert response.status_code == 201

    booking_id = response.json()["id"]

    with env.session_factory() as db:
        booking = db.get(Booking, booking_id)

        assert booking is not None
        assert booking.status == "held"
        assert booking.user_id == 1
        assert booking.duffel_order_id == "ord_test123"


# ==========================================
# 03. Passenger mapping
# ==========================================

def test_booking_passenger_mapping(env):
    response = env.client.post(
        "/api/v1/bookings",
        json=env.payload,
    )

    assert response.status_code == 201

    arguments = env.mock_order.await_args.kwargs
    passengers = arguments["passengers"]

    assert len(passengers) == 1
    assert passengers[0]["id"] == "pas_test123"
    assert passengers[0]["given_name"] == "John"
    assert passengers[0]["family_name"] == "Smith"
    assert passengers[0]["born_on"] == "1990-05-15"


# ==========================================
# 04. List bookings
# ==========================================

def test_list_bookings(env):
    created = env.client.post(
        "/api/v1/bookings",
        json=env.payload,
    )

    assert created.status_code == 201

    response = env.client.get(
        "/api/v1/bookings"
    )

    assert response.status_code == 200

    data = response.json()

    assert data["total"] == 1
    assert len(data["items"]) == 1
    assert data["items"][0]["status"] == "held"


# ==========================================
# 05. Empty booking list
# ==========================================

def test_empty_booking_list(env):
    response = env.client.get(
        "/api/v1/bookings"
    )

    assert response.status_code == 200
    assert response.json()["total"] == 0
    assert response.json()["items"] == []


# ==========================================
# 06. Booking details
# ==========================================

def test_get_booking_details(env):
    created = env.client.post(
        "/api/v1/bookings",
        json=env.payload,
    )

    assert created.status_code == 201

    booking_id = created.json()["id"]

    response = env.client.get(
        f"/api/v1/bookings/{booking_id}"
    )

    assert response.status_code == 200
    assert response.json()["id"] == booking_id
    assert response.json()["status"] == "held"


# ==========================================
# 07. Booking not found
# ==========================================

def test_booking_not_found(env):
    response = env.client.get(
        "/api/v1/bookings/999999"
    )

    assert response.status_code == 404


# ==========================================
# 08. Duplicate booking protection
# ==========================================

def test_duplicate_booking(env):
    first = env.client.post(
        "/api/v1/bookings",
        json=env.payload,
    )

    second = env.client.post(
        "/api/v1/bookings",
        json=env.payload,
    )

    assert first.status_code == 201
    assert second.status_code == 409

    env.mock_order.assert_awaited_once()


# ==========================================
# 09. Flight price changed
# ==========================================

def test_flight_price_changed(env):
    env.payload["expected_amount"] = "10.00"

    response = env.client.post(
        "/api/v1/bookings",
        json=env.payload,
    )

    assert response.status_code == 409

    detail = response.json()["detail"]

    assert detail["message"] == (
        "Flight price has changed."
    )
    assert detail["total_amount"] == "51.79"

    env.mock_order.assert_not_awaited()


# ==========================================
# 10. Currency mismatch
# ==========================================

def test_currency_mismatch(env):
    env.payload["expected_currency"] = "USD"

    response = env.client.post(
        "/api/v1/bookings",
        json=env.payload,
    )

    assert response.status_code == 409

    env.mock_order.assert_not_awaited()


# ==========================================
# 11. Expired offer
# ==========================================

def test_expired_offer(env):
    env.offer["expires_at"] = (
        datetime.now(timezone.utc)
        - timedelta(minutes=5)
    ).isoformat()

    response = env.client.post(
        "/api/v1/bookings",
        json=env.payload,
    )

    assert response.status_code == 409

    env.mock_order.assert_not_awaited()


# ==========================================
# 12. Instant payment required
# ==========================================

def test_instant_payment_required(env):
    env.offer["payment_requirements"] = {
        "requires_instant_payment": True
    }

    response = env.client.post(
        "/api/v1/bookings",
        json=env.payload,
    )

    assert response.status_code == 409

    env.mock_order.assert_not_awaited()


# ==========================================
# 13. Passenger not found
# ==========================================

def test_passenger_not_found(env):
    env.payload["passenger_ids"] = [999999]

    response = env.client.post(
        "/api/v1/bookings",
        json=env.payload,
    )

    assert response.status_code == 404

    env.mock_order.assert_not_awaited()


# ==========================================
# 14. Passenger count mismatch
# ==========================================

def test_passenger_count_mismatch(env):
    env.offer["passengers"].append(
        {
            "id": "pas_test456",
            "type": "adult",
        }
    )

    response = env.client.post(
        "/api/v1/bookings",
        json=env.payload,
    )

    assert response.status_code == 422

    env.mock_order.assert_not_awaited()


# ==========================================
# 15. Missing passenger contact information
# ==========================================

def test_missing_passenger_contact(env):
    with env.session_factory() as db:
        passenger = db.get(
            Passenger,
            env.passenger_id,
        )

        passenger.phone_number = None
        db.commit()

    response = env.client.post(
        "/api/v1/bookings",
        json=env.payload,
    )

    assert response.status_code == 422

    env.mock_order.assert_not_awaited()


# ==========================================
# 16. Provider offer error
# ==========================================

def test_provider_offer_error(env):
    env.mock_offer.side_effect = DuffelAPIError(
        "Provider unavailable"
    )

    response = env.client.post(
        "/api/v1/bookings",
        json=env.payload,
    )

    assert response.status_code == 502

    env.mock_order.assert_not_awaited()


# ==========================================
# 17. Provider rejected booking
# ==========================================

def test_provider_rejected_booking(env):
    env.mock_order.side_effect = (
        DuffelOrderRejected(
            "Invalid passenger information"
        )
    )

    response = env.client.post(
        "/api/v1/bookings",
        json=env.payload,
    )

    assert response.status_code == 201
    assert response.json()["status"] == "failed"
    assert response.json()["duffel_order_id"] is None

    with env.session_factory() as db:
        booking = db.get(
            Booking,
            response.json()["id"],
        )

        assert booking.status == "failed"
        assert booking.error_message is not None


# ==========================================
# 18. Unknown provider order outcome
# ==========================================

def test_unknown_booking_outcome(env):
    env.mock_order.side_effect = (
        DuffelOrderUnknown(
            "Provider timeout"
        )
    )

    response = env.client.post(
        "/api/v1/bookings",
        json=env.payload,
    )

    assert response.status_code == 201
    assert response.json()["status"] == "unknown"
    assert response.json()["duffel_order_id"] is None

    retry = env.client.post(
        "/api/v1/bookings",
        json=env.payload,
    )

    assert retry.status_code == 409

    env.mock_order.assert_awaited_once()


# ==========================================
# 19. Provider service failure
# ==========================================

def test_booking_service_failure(env):
    env.mock_order.side_effect = DuffelAPIError(
        "Booking service unavailable"
    )

    response = env.client.post(
        "/api/v1/bookings",
        json=env.payload,
    )

    assert response.status_code == 201
    assert response.json()["status"] == "failed"


# ==========================================
# 20-22. Authentication required
# ==========================================

@pytest.mark.parametrize(
    "method,path",
    [
        ("POST", "/api/v1/bookings"),
        ("GET", "/api/v1/bookings"),
        ("GET", "/api/v1/bookings/1"),
    ],
)
def test_booking_requires_authentication(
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
# 23. Cross-user passenger protection
# ==========================================

def test_cannot_book_other_users_passenger(env):
    env.current["user_id"] = 2

    response = env.client.post(
        "/api/v1/bookings",
        json=env.payload,
    )

    assert response.status_code == 404

    env.mock_order.assert_not_awaited()


# ==========================================
# 24. Cross-user booking details protection
# ==========================================

def test_cannot_read_other_users_booking(env):
    created = env.client.post(
        "/api/v1/bookings",
        json=env.payload,
    )

    assert created.status_code == 201

    booking_id = created.json()["id"]

    env.current["user_id"] = 2

    response = env.client.get(
        f"/api/v1/bookings/{booking_id}"
    )

    assert response.status_code == 404


# ==========================================
# 25. Cross-user booking list protection
# ==========================================

def test_booking_list_user_isolation(env):
    created = env.client.post(
        "/api/v1/bookings",
        json=env.payload,
    )

    assert created.status_code == 201

    env.current["user_id"] = 2

    response = env.client.get(
        "/api/v1/bookings"
    )

    assert response.status_code == 200
    assert response.json()["total"] == 0
    assert response.json()["items"] == []


# ==========================================
# 26-33. Invalid booking requests
# ==========================================

@pytest.mark.parametrize(
    "invalid_fields",
    [
        {"offer_id": "invalid"},
        {"passenger_ids": []},
        {"passenger_ids": [0]},
        {"passenger_ids": [-1]},
        {"passenger_ids": [1, 1]},
        {"expected_amount": "0"},
        {"expected_amount": "-10.00"},
        {"expected_currency": "EU"},
    ],
)
def test_invalid_booking_request(
    env,
    invalid_fields,
):
    payload = {
        **env.payload,
        **invalid_fields,
    }

    response = env.client.post(
        "/api/v1/bookings",
        json=payload,
    )

    assert response.status_code == 422

    env.mock_order.assert_not_awaited()


# ==========================================
# 34. Reject user ID injection
# ==========================================

def test_reject_user_id_injection(env):
    payload = {
        **env.payload,
        "user_id": 999,
    }

    response = env.client.post(
        "/api/v1/bookings",
        json=payload,
    )

    assert response.status_code == 422

    env.mock_order.assert_not_awaited()


# ==========================================
# 35. Booking pagination
# ==========================================

def test_booking_pagination(env):
    first = env.client.post(
        "/api/v1/bookings",
        json=env.payload,
    )

    assert first.status_code == 201

    env.payload["offer_id"] = "off_test456"
    env.offer["id"] = "off_test456"

    env.mock_order.return_value = {
        "data": {
            "id": "ord_test456",
            "booking_reference": "DEF456",
            "live_mode": False,
            "payment_status": {
                "awaiting_payment": True
            },
        }
    }

    second = env.client.post(
        "/api/v1/bookings",
        json=env.payload,
    )

    assert second.status_code == 201

    response = env.client.get(
        "/api/v1/bookings?page=1&page_size=1"
    )

    assert response.status_code == 200

    data = response.json()

    assert data["total"] == 2
    assert data["page"] == 1
    assert data["page_size"] == 1
    assert len(data["items"]) == 1
    assert data["items"][0]["id"] == second.json()["id"]


# ==========================================
# 36-38. Invalid pagination
# ==========================================

@pytest.mark.parametrize(
    "query",
    [
        "page=0",
        "page_size=0",
        "page_size=101",
    ],
)
def test_invalid_pagination(env, query):
    response = env.client.get(
        f"/api/v1/bookings?{query}"
    )

    assert response.status_code == 422
