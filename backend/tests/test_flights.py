
from datetime import date, timedelta
from unittest.mock import AsyncMock, patch

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.api.flights import router
from app.services.duffel import DuffelAPIError


app = FastAPI()
app.include_router(router)

client = TestClient(app)

SEARCH_URL = "/api/v1/flights/search"


@pytest.fixture
def payload():
    return {
        "origin": "FRA",
        "destination": "LHR",
        "departure_date": (
            date.today() + timedelta(days=30)
        ).isoformat(),
        "return_date": None,
        "adults": 1,
        "cabin_class": "economy",
    }


@pytest.fixture
def mock_provider():
    with patch(
        "app.api.flights.search_flights",
        new_callable=AsyncMock,
    ) as mock:
        mock.return_value = {
            "data": {
                "offers": [
                    {
                        "id": "off_test_001",
                        "total_amount": "150.00",
                        "total_currency": "EUR",
                    }
                ]
            }
        }
        yield mock


def test_search_one_way(payload, mock_provider):
    response = client.post(SEARCH_URL, json=payload)

    assert response.status_code == 200
    assert response.json()["success"] is True
    assert response.json()["provider"] == "duffel"
    assert len(response.json()["data"]["offers"]) == 1
    mock_provider.assert_awaited_once()


def test_search_round_trip(payload, mock_provider):
    payload["return_date"] = (
        date.today() + timedelta(days=37)
    ).isoformat()

    response = client.post(SEARCH_URL, json=payload)

    assert response.status_code == 200
    assert (
        mock_provider.call_args.kwargs["return_date"]
        == payload["return_date"]
    )


def test_lowercase_airport_codes(payload, mock_provider):
    payload["origin"] = "fra"
    payload["destination"] = "lhr"

    response = client.post(SEARCH_URL, json=payload)

    assert response.status_code == 200
    assert mock_provider.call_args.kwargs["origin"] == "FRA"
    assert mock_provider.call_args.kwargs["destination"] == "LHR"


@pytest.mark.parametrize(
    "field,value",
    [
        ("origin", "FR"),
        ("origin", "123"),
        ("destination", "LONDON"),
        ("adults", 0),
        ("adults", 10),
        ("cabin_class", "invalid"),
        ("departure_date", "invalid"),
    ],
)
def test_invalid_input(payload, mock_provider, field, value):
    payload[field] = value

    response = client.post(SEARCH_URL, json=payload)

    assert response.status_code == 422
    mock_provider.assert_not_awaited()


def test_same_airport(payload, mock_provider):
    payload["destination"] = payload["origin"]

    response = client.post(SEARCH_URL, json=payload)

    assert response.status_code == 422
    mock_provider.assert_not_awaited()


def test_past_departure_date(payload, mock_provider):
    payload["departure_date"] = (
        date.today() - timedelta(days=1)
    ).isoformat()

    response = client.post(SEARCH_URL, json=payload)

    assert response.status_code == 422
    mock_provider.assert_not_awaited()


def test_invalid_return_date(payload, mock_provider):
    payload["return_date"] = (
        date.today() + timedelta(days=10)
    ).isoformat()

    response = client.post(SEARCH_URL, json=payload)

    assert response.status_code == 422
    mock_provider.assert_not_awaited()


def test_no_offers(payload, mock_provider):
    mock_provider.return_value = {
        "data": {"offers": []}
    }

    response = client.post(SEARCH_URL, json=payload)

    assert response.status_code == 200
    assert response.json()["data"]["offers"] == []


def test_provider_failure(payload, mock_provider):
    mock_provider.side_effect = DuffelAPIError(
        "Provider unavailable"
    )

    response = client.post(SEARCH_URL, json=payload)

    assert response.status_code == 502
    assert (
        response.json()["detail"]
        == "Flight provider request failed."
    )
