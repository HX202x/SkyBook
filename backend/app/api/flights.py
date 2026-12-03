
from datetime import date
from typing import Literal

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field, model_validator

from app.services.duffel import (
    DuffelAPIError,
    search_flights,
    get_offer,
)


router = APIRouter(
    prefix="/api/v1/flights",
    tags=["Flights"],
)


class FlightSearchRequest(BaseModel):
    origin: str = Field(
        min_length=3,
        max_length=3,
        pattern=r"^[A-Za-z]{3}$",
        description="Origin airport IATA code",
    )

    destination: str = Field(
        min_length=3,
        max_length=3,
        pattern=r"^[A-Za-z]{3}$",
        description="Destination airport IATA code",
    )

    departure_date: date

    return_date: date | None = None

    adults: int = Field(
        default=1,
        ge=1,
        le=9,
    )

    cabin_class: Literal[
        "economy",
        "premium_economy",
        "business",
        "first",
    ] = "economy"

    @model_validator(mode="after")
    def validate_route_and_dates(self):
        self.origin = self.origin.upper()
        self.destination = self.destination.upper()

        if self.origin == self.destination:
            raise ValueError(
                "Origin and destination must be different."
            )

        if self.departure_date < date.today():
            raise ValueError(
                "Departure date cannot be in the past."
            )

        if (
            self.return_date
            and self.return_date < self.departure_date
        ):
            raise ValueError(
                "Return date cannot be earlier than departure date."
            )

        return self


@router.post("/search")
async def flight_search(request: FlightSearchRequest):
    """
    Search one-way or round-trip flights using Duffel API.
    """

    try:
        result = await search_flights(
            origin=request.origin,
            destination=request.destination,
            departure_date=request.departure_date.isoformat(),
            adults=request.adults,
            cabin_class=request.cabin_class,
            return_date=(
                request.return_date.isoformat()
                if request.return_date
                else None
            ),
        )

        return {
            "success": True,
            "provider": "duffel",
            "data": result.get("data", {}),
        }

    except ValueError as exc:
        raise HTTPException(
            status_code=422,
            detail=str(exc),
        ) from exc

    except DuffelAPIError as exc:
        raise HTTPException(
            status_code=502,
            detail="Flight provider request failed.",
        ) from exc
        

@router.get("/offers/{offer_id}")
async def flight_offer_details(offer_id: str):
    """Retrieve flight offer details and latest quote."""

    try:
        result = await get_offer(offer_id)

        return {
            "success": True,
            "provider": "duffel",
            "data": result.get("data", {}),
        }

    except ValueError as exc:
        raise HTTPException(
            status_code=422,
            detail=str(exc),
        ) from exc

    except DuffelAPIError as exc:
        raise HTTPException(
            status_code=502,
            detail="Unable to retrieve flight offer.",
        ) from exc

