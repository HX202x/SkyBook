
from unittest.mock import AsyncMock, patch

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.api.flights import router
from app.services.duffel import DuffelAPIError


app = FastAPI()
app.include_router(router)

client = TestClient(app)

OFFER_ID = "off_test_001"
OFFER_URL = f"/api/v1/flights/offers/{OFFER_ID}"


@pytest.fixture
def mock_offer():
    with patch(
        "app.api.flights.get_offer",
        new_callable=AsyncMock,
    ) as mock:
        mock.return_value = {
            "data": {
                "id": OFFER_ID,
                "total_amount": "150.00",
                "total_currency": "EUR",
                "slices": [],
                "passengers": [],
            }
        }
        yield mock


def test_get_offer_success(mock_offer):
    response = client.get(OFFER_URL)

    assert response.status_code == 200
    assert response.json()["success"] is True
    assert response.json()["provider"] == "duffel"
    assert response.json()["data"]["id"] == OFFER_ID

    mock_offer.assert_awaited_once_with(OFFER_ID)


def test_offer_price(mock_offer):
    response = client.get(OFFER_URL)

    assert response.status_code == 200

    data = response.json()["data"]

    assert data["total_amount"] == "150.00"
    assert data["total_currency"] == "EUR"


def test_offer_updated_price(mock_offer):
    mock_offer.return_value["data"][
        "total_amount"
    ] = "175.00"

    response = client.get(OFFER_URL)

    assert response.status_code == 200
    assert (
        response.json()["data"]["total_amount"]
        == "175.00"
    )


def test_invalid_offer_id(mock_offer):
    mock_offer.side_effect = ValueError(
        "Invalid offer ID."
    )

    response = client.get(
        "/api/v1/flights/offers/invalid"
    )

    assert response.status_code == 422
    assert response.json()["detail"] == (
        "Invalid offer ID."
    )


def test_offer_not_found(mock_offer):
    mock_offer.side_effect = DuffelAPIError(
        "Duffel API returned HTTP 404"
    )

    response = client.get(OFFER_URL)

    assert response.status_code == 502
    assert response.json()["detail"] == (
        "Unable to retrieve flight offer."
    )


def test_offer_expired(mock_offer):
    mock_offer.side_effect = DuffelAPIError(
        "Offer expired"
    )

    response = client.get(OFFER_URL)

    assert response.status_code == 502


def test_provider_unavailable(mock_offer):
    mock_offer.side_effect = DuffelAPIError(
        "Unable to connect to Duffel API."
    )

    response = client.get(OFFER_URL)

    assert response.status_code == 502


def test_provider_error_not_exposed(mock_offer):
    mock_offer.side_effect = DuffelAPIError(
        "Internal provider error details"
    )

    response = client.get(OFFER_URL)

    assert response.status_code == 502
    assert (
        "Internal provider error details"
        not in response.text
    )
