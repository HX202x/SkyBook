
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.api.auth import get_current_user
from app.db import get_db
from app.models.user import User
from app.models.passenger import Passenger
from app.models.booking import Booking
from app.models.payment import Payment
from app.models.ticket import MockTicketIssuance
from app.services.payment import ensure_mock_payment_allowed

from app.schemas import (
    BookingCreate,
    BookingRead,
    BookingListResponse,
)

from app.services.duffel import (
    get_offer,
    create_order,
    read_total_price,
    DuffelAPIError,
    DuffelOrderRejected,
    DuffelOrderUnknown,
)


router = APIRouter(
    prefix="/api/v1/bookings",
    tags=["Bookings"],
)


@router.post(
    "",
    response_model=BookingRead,
    status_code=201,
)
async def create_booking(
    request: BookingCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    # Prevent duplicate bookings
    existing = (
        db.query(Booking)
        .filter(
            Booking.user_id == current_user.id,
            Booking.offer_id == request.offer_id,
        )
        .first()
    )

    if existing:
        raise HTTPException(
            status_code=409,
            detail="A booking already exists for this offer.",
        )

    # Verify passenger ownership
    passengers = (
        db.query(Passenger)
        .filter(
            Passenger.user_id == current_user.id,
            Passenger.id.in_(request.passenger_ids),
        )
        .all()
    )

    if len(passengers) != len(request.passenger_ids):
        raise HTTPException(
            status_code=404,
            detail="One or more passengers were not found.",
        )

    passenger_map = {
        passenger.id: passenger
        for passenger in passengers
    }

    passengers = [
        passenger_map[pid]
        for pid in request.passenger_ids
    ]

    # Retrieve current flight offer
    try:
        result = await get_offer(request.offer_id)
        offer = result["data"]

        amount, currency = read_total_price(offer)

        expires_at = datetime.fromisoformat(
            offer["expires_at"].replace("Z", "+00:00")
        )

        offer_passengers = offer["passengers"]

    except (
        DuffelAPIError,
        ValueError,
        KeyError,
        TypeError,
        ArithmeticError,
    ):
        raise HTTPException(
            status_code=502,
            detail="Unable to validate flight offer.",
        )

    # Check offer expiration
    if expires_at <= datetime.now(timezone.utc):
        raise HTTPException(
            status_code=409,
            detail="Flight offer has expired.",
        )

    # Check price changes
    if (
        amount != request.expected_amount
        or currency != request.expected_currency
    ):
        raise HTTPException(
            status_code=409,
            detail={
                "message": "Flight price has changed.",
                "total_amount": str(amount),
                "currency": currency,
            },
        )

    # Verify hold booking availability
    payment_requirements = offer.get(
        "payment_requirements"
    ) or {}

    if payment_requirements.get(
        "requires_instant_payment"
    ) is not False:
        raise HTTPException(
            status_code=409,
            detail="This offer does not support hold bookings.",
        )

    # Validate passenger count
    if len(offer_passengers) != len(passengers):
        raise HTTPException(
            status_code=422,
            detail="Passenger count does not match the offer.",
        )

    provider_passengers = []
    passenger_snapshot = []

    for passenger, offer_passenger in zip(
        passengers,
        offer_passengers,
    ):
        if not passenger.email or not passenger.phone_number:
            raise HTTPException(
                status_code=422,
                detail="Passenger email and phone are required.",
            )

        requirements = request.passenger_requirements.get(passenger.id)
        title = requirements.title if requirements else passenger.title
        gender = requirements.gender if requirements else passenger.gender
        if not title or not gender:
            if offer.get("live_mode") is not False:
                raise HTTPException(
                    status_code=422,
                    detail="Title and gender are required for non-test offers.",
                )
            # Duffel requires these fields even for fictional travellers.
            title = title or ("ms" if gender == "f" else "mr")
            gender = gender or ("f" if title in {"ms", "mrs", "miss"} else "m")

        provider_passengers.append({
            "id": offer_passenger["id"],
            "given_name": passenger.given_name,
            "family_name": passenger.family_name,
            "born_on": passenger.born_on.isoformat(),
            "title": title,
            "gender": gender,
            "email": passenger.email,
            "phone_number": passenger.phone_number,
        })

        passenger_snapshot.append({
            "id": passenger.id,
            "given_name": passenger.given_name,
            "family_name": passenger.family_name,
        })

    # Save local booking before contacting Duffel
    booking = Booking(
        user_id=current_user.id,
        offer_id=request.offer_id,
        status="processing",
        total_amount=amount,
        currency=currency,
        passenger_details=passenger_snapshot,
        flight_details={
            "slices": offer.get("slices", []),
            "owner": offer.get("owner", {}),
        },
    )

    try:
        db.add(booking)
        db.commit()
        db.refresh(booking)

    except IntegrityError:
        db.rollback()

        raise HTTPException(
            status_code=409,
            detail="Duplicate booking request.",
        )

    # Submit hold order to Duffel
    try:
        result = await create_order(
            offer_id=request.offer_id,
            passengers=provider_passengers,
            booking_reference=booking.booking_reference,
        )

        order = result["data"]

        booking.duffel_order_id = order["id"]

        booking.airline_reference = order.get(
            "booking_reference"
        )

        try:
            booking.total_amount, booking.currency = read_total_price(order)
        except (KeyError, TypeError, ValueError, ArithmeticError):
            raise DuffelOrderUnknown("Unable to verify the held order total.") from None

        booking.status = "held"

    except DuffelOrderRejected:
        booking.status = "failed"
        booking.error_message = (
            "Provider rejected the booking."
        )

    except DuffelOrderUnknown:
        booking.status = "unknown"
        booking.error_message = (
            "Order outcome requires verification."
        )

    except (DuffelAPIError, ValueError):
        booking.status = "failed"
        booking.error_message = (
            "Booking service could not submit the order."
        )

    db.commit()
    db.refresh(booking)

    return booking


@router.post("/{booking_id}/mock-tickets", response_model=BookingRead)
def issue_mock_tickets(
    booking_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    booking = get_booking(booking_id, db, current_user)
    if booking.mock_ticket_issuance is not None:
        return booking

    ensure_mock_payment_allowed()
    if booking.status != "held" or not booking.passenger_details:
        raise HTTPException(status_code=409, detail="A held booking with passengers is required.")

    payment = (
        db.query(Payment)
        .filter_by(
            booking_id=booking.id,
            user_id=current_user.id,
            status="succeeded",
            payment_method="mock",
            amount=booking.total_amount,
            currency=booking.currency,
        )
        .first()
    )
    if payment is None:
        raise HTTPException(status_code=409, detail="Complete mock payment before issuing tickets.")

    # Claim the status change before writing the ticket snapshot, in the same transaction.
    result = db.execute(
        update(Booking)
        .where(Booking.id == booking.id, Booking.status == "held")
        .values(status="confirmed")
    )
    if result.rowcount == 0:
        db.rollback()
        booking = get_booking(booking_id, db, current_user)
        if booking.mock_ticket_issuance is not None:
            return booking
        raise HTTPException(status_code=409, detail="This booking can no longer be ticketed.")

    booking.mock_ticket_issuance = MockTicketIssuance(
        payment_id=payment.id,
        tickets=[
            {
                "ticket_number": f"DEMO-{booking.booking_reference}-{index:02d}",
                "passenger_name": f"{passenger['given_name']} {passenger['family_name']}",
            }
            for index, passenger in enumerate(booking.passenger_details, start=1)
        ],
    )
    db.commit()
    db.refresh(booking)
    return booking


@router.get(
    "",
    response_model=BookingListResponse,
)
def list_bookings(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    query = db.query(Booking).filter(
        Booking.user_id == current_user.id
    )

    total = query.count()

    bookings = (
        query
        .order_by(Booking.id.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
        .all()
    )

    return {
        "items": bookings,
        "total": total,
        "page": page,
        "page_size": page_size,
    }


@router.get(
    "/{booking_id}",
    response_model=BookingRead,
)
def get_booking(
    booking_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    booking = (
        db.query(Booking)
        .filter(
            Booking.id == booking_id,
            Booking.user_id == current_user.id,
        )
        .first()
    )

    if booking is None:
        raise HTTPException(
            status_code=404,
            detail="Booking not found.",
        )

    return booking
