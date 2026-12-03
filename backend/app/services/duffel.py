import re
from decimal import Decimal

import httpx

from app.core.config import settings


class DuffelAPIError(Exception):
    """Raised when Duffel API returns an error."""


def read_total_price(data: dict) -> tuple[Decimal, str]:
    amount = Decimal(data["total_amount"])
    currency = data["total_currency"]
    if (
        not amount.is_finite()
        or not 0 < amount < Decimal("10000000000")
        or amount != amount.quantize(Decimal("0.01"))
        or not isinstance(currency, str)
        or not re.fullmatch(r"[A-Z]{3}", currency)
    ):
        raise ValueError("Invalid Duffel total price.")
    return amount, currency


async def search_flights(
    origin: str,
    destination: str,
    departure_date: str,
    adults: int = 1,
    cabin_class: str = "economy",
    return_date: str | None = None,
):
    """
    Search flights through Duffel Offer Requests API.
    """

    if not settings.duffel_access_token:
        raise DuffelAPIError("Duffel API token is not configured.")

    if adults < 1 or adults > 9:
        raise ValueError("Adults must be between 1 and 9.")

    allowed_classes = {
        "economy",
        "premium_economy",
        "business",
        "first",
    }

    if cabin_class not in allowed_classes:
        raise ValueError("Invalid cabin class.")

    origin = origin.strip().upper()
    destination = destination.strip().upper()

    if len(origin) != 3 or len(destination) != 3:
        raise ValueError("Airport codes must be 3-letter IATA codes.")

    slices = [
        {
            "origin": origin,
            "destination": destination,
            "departure_date": departure_date,
        }
    ]

    if return_date:
        slices.append(
            {
                "origin": destination,
                "destination": origin,
                "departure_date": return_date,
            }
        )

    payload = {
        "data": {
            "slices": slices,
            "passengers": [
                {"type": "adult"} for _ in range(adults)
            ],
            "cabin_class": cabin_class,
        }
    }

    headers = {
        "Authorization": f"Bearer {settings.duffel_access_token}",
        "Duffel-Version": settings.duffel_api_version,
        "Accept": "application/json",
        "Content-Type": "application/json",
    }

    url = f"{settings.duffel_base_url.rstrip('/')}/air/offer_requests"

    try:
        async with httpx.AsyncClient(timeout=45.0) as client:
            response = await client.post(
                url,
                json=payload,
                headers=headers,
            )

            response.raise_for_status()
            return response.json()

    except httpx.HTTPStatusError as exc:
        # Do not expose the access token or request headers.
        try:
            error_data = exc.response.json()
        except ValueError:
            error_data = {}

        raise DuffelAPIError(
            f"Duffel API returned HTTP {exc.response.status_code}: "
            f"{error_data.get('errors', 'Request failed')}"
        ) from None

    except httpx.RequestError:
        raise DuffelAPIError(
            "Unable to connect to Duffel API."
        ) from None


async def get_offer(offer_id: str):
    """Retrieve flight offer details from Duffel."""

    if not settings.duffel_access_token:
        raise DuffelAPIError(
            "Duffel API token is not configured."
        )

    if not offer_id.startswith("off_"):
        raise ValueError("Invalid offer ID.")

    headers = {
        "Authorization": (
            f"Bearer {settings.duffel_access_token}"
        ),
        "Duffel-Version": settings.duffel_api_version,
        "Accept": "application/json",
    }

    url = (
        f"{settings.duffel_base_url.rstrip('/')}"
        f"/air/offers/{offer_id}"
    )

    try:
        async with httpx.AsyncClient(
            timeout=30.0
        ) as client:
            response = await client.get(
                url,
                headers=headers,
            )
            response.raise_for_status()
            return response.json()

    except httpx.HTTPStatusError as exc:
        raise DuffelAPIError(
            f"Duffel API returned HTTP "
            f"{exc.response.status_code}"
        ) from None

    except httpx.RequestError:
        raise DuffelAPIError(
            "Unable to connect to Duffel API."
        ) from None

class DuffelOrderRejected(DuffelAPIError):
    """The provider rejected the order."""


class DuffelOrderUnknown(DuffelAPIError):
    """The order outcome requires verification."""


def get_order_headers():
    if not settings.duffel_access_token:
        raise DuffelAPIError(
            "Duffel API token is not configured."
        )

    return {
        "Authorization": (
            f"Bearer {settings.duffel_access_token}"
        ),
        "Duffel-Version": settings.duffel_api_version,
        "Accept": "application/json",
        "Content-Type": "application/json",
    }


async def create_order(
    offer_id: str,
    passengers: list[dict],
    booking_reference: str,
):
    """Create an unpaid hold order in test mode."""

    if not re.fullmatch(
        r"off_[A-Za-z0-9]+", offer_id
    ):
        raise ValueError("Invalid offer ID.")

    if not 1 <= len(passengers) <= 9:
        raise ValueError(
            "Passenger count must be between 1 and 9."
        )

    if not settings.duffel_access_token.startswith(
        "duffel_test_"
    ):
        raise DuffelAPIError(
            "Order creation is restricted to test mode."
        )

    headers = get_order_headers()

    url = (
        f"{settings.duffel_base_url.rstrip('/')}"
        "/air/orders"
    )

    payload = {
        "data": {
            "type": "hold",
            "selected_offers": [offer_id],
            "passengers": passengers,
            "metadata": {
                "skybook_reference": booking_reference
            },
        }
    }

    try:
        async with httpx.AsyncClient(
            timeout=90.0
        ) as client:

            response = await client.post(
                url,
                json=payload,
                headers=headers,
            )

    except httpx.RequestError:
        raise DuffelOrderUnknown(
            "Order outcome is unknown. "
            "Verify with Duffel before retrying."
        ) from None

    if response.status_code in (400, 401, 403, 404, 422):
        try:
            errors = response.json().get("errors", [])

            print("DUFFEL ORDER ERROR")
            print("HTTP Status:", response.status_code)

            for error in errors:
                print("Error Type:", error.get("type"))
                print("Error Code:", error.get("code"))
                print("Error Title:", error.get("title"))

        except (ValueError, TypeError, AttributeError):
            print("Unable to parse Duffel error response.")

        raise DuffelOrderRejected(
            f"Duffel rejected the booking. HTTP {response.status_code}."
    )
    
    if response.status_code in (
        400, 401, 403, 404, 422
    ):
        raise DuffelOrderRejected(
            "Duffel rejected the booking. "
            f"HTTP {response.status_code}."
        )

    if response.status_code not in (200, 201):
        raise DuffelOrderUnknown(
            "Unexpected order response. "
            "Verify with Duffel before retrying."
        )

    try:
        result = response.json()

        data = result["data"]

        if not isinstance(data, dict):
            raise ValueError("Invalid order data.")

        order_id = data.get("id")

        if not isinstance(order_id, str):
            raise ValueError("Missing order ID.")

        if not order_id.startswith("ord_"):
            raise ValueError("Invalid order ID.")

        return result

    except (ValueError, KeyError, TypeError):
        raise DuffelOrderUnknown(
            "Unable to verify the created order."
        ) from None


async def get_order(order_id: str):
    """Retrieve an existing Duffel order."""

    if not re.fullmatch(
        r"ord_[A-Za-z0-9]+", order_id
    ):
        raise ValueError("Invalid order ID.")

    headers = get_order_headers()

    url = (
        f"{settings.duffel_base_url.rstrip('/')}"
        f"/air/orders/{order_id}"
    )

    try:
        async with httpx.AsyncClient(
            timeout=30.0
        ) as client:

            response = await client.get(
                url,
                headers=headers,
            )

            response.raise_for_status()

            return response.json()

    except httpx.HTTPStatusError as exc:
        raise DuffelAPIError(
            "Unable to retrieve Duffel order. "
            f"HTTP {exc.response.status_code}."
        ) from None

    except (httpx.RequestError, ValueError):
        raise DuffelAPIError(
            "Unable to retrieve Duffel order."
        ) from None
