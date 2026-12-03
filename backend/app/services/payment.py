
from datetime import datetime, timezone

from fastapi import HTTPException
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.config import settings
from app.models.booking import Booking
from app.models.payment import Payment
from app.schemas import PaymentCreate
from app.services.duffel import (
    DuffelAPIError,
    get_order,
    read_total_price,
)


# ==========================================
# Mock Payment Environment Protection
# ==========================================

def ensure_mock_payment_allowed():
    allowed_environments = {
        "development",
        "test",
        "demo",
    }

    if settings.app_env.lower() not in allowed_environments:
        raise HTTPException(
            status_code=403,
            detail="Mock payments are disabled in this environment.",
        )

    if not settings.duffel_access_token.startswith(
        "duffel_test_"
    ):
        raise HTTPException(
            status_code=403,
            detail="Mock payments require Duffel test mode.",
        )


# ==========================================
# Booking Ownership Validation
# ==========================================

def get_owned_booking(
    db: Session,
    booking_id: int,
    user_id: int,
) -> Booking:

    booking = (
        db.query(Booking)
        .filter(
            Booking.id == booking_id,
            Booking.user_id == user_id,
        )
        .first()
    )

    if booking is None:
        raise HTTPException(
            status_code=404,
            detail="Booking not found.",
        )

    return booking


# ==========================================
# Duplicate Payment Protection
# ==========================================

def ensure_not_paid(
    db: Session,
    booking_id: int,
):

    existing_payment = (
        db.query(Payment)
        .filter(
            Payment.booking_id == booking_id,
            Payment.status == "succeeded",
        )
        .first()
    )

    if existing_payment is not None:
        raise HTTPException(
            status_code=409,
            detail="A successful mock payment already exists.",
        )


# ==========================================
# Duffel Hold Order Validation
# ==========================================

async def validate_hold_order(
    booking: Booking,
):

    if booking.status != "held":
        raise HTTPException(
            status_code=409,
            detail="Only held bookings support mock payments.",
        )

    if not booking.duffel_order_id:
        raise HTTPException(
            status_code=409,
            detail="Booking has no provider order.",
        )

    try:
        result = await get_order(
            booking.duffel_order_id
        )

        order = result["data"]

        if not isinstance(order, dict):
            raise ValueError("Invalid order data.")

        if order.get("id") != booking.duffel_order_id:
            raise ValueError("Order ID mismatch.")

        if order.get("live_mode") is not False:
            raise HTTPException(
                status_code=409,
                detail="Only test orders support mock payments.",
            )

        if order.get("cancelled_at"):
            raise HTTPException(
                status_code=409,
                detail="The provider order has been cancelled.",
            )

        payment_status = order["payment_status"]

        if payment_status.get("awaiting_payment") is not True:
            raise HTTPException(
                status_code=409,
                detail="The provider order is not awaiting payment.",
            )

        payment_required_by = payment_status.get(
            "payment_required_by"
        )

        if not payment_required_by:
            raise HTTPException(
                status_code=409,
                detail="Unable to verify the payment deadline.",
            )

        deadline = datetime.fromisoformat(
            payment_required_by.replace(
                "Z",
                "+00:00",
            )
        )

        if deadline.tzinfo is None:
            raise ValueError(
                "Payment deadline has no timezone."
            )

        amount, currency = read_total_price(order)

    except (
        DuffelAPIError,
        KeyError,
        TypeError,
        ValueError,
        AttributeError,
        ArithmeticError,
    ):
        raise HTTPException(
            status_code=502,
            detail="Unable to verify the provider order.",
        ) from None

    if deadline <= datetime.now(timezone.utc):
        raise HTTPException(
            status_code=409,
            detail="The booking payment deadline has expired.",
        )

    return deadline, amount, currency


# ==========================================
# Create Mock Payment
# ==========================================

async def create_mock_payment(
    db: Session,
    request: PaymentCreate,
    user_id: int,
) -> Payment:

    ensure_mock_payment_allowed()

    booking = get_owned_booking(
        db=db,
        booking_id=request.booking_id,
        user_id=user_id,
    )

    ensure_not_paid(
        db=db,
        booking_id=booking.id,
    )

    deadline, amount, currency = await validate_hold_order(
        booking
    )

    # Lock the booking row in PostgreSQL.
    # This serializes payment attempts for one booking.

    booking = (
        db.query(Booking)
        .filter(
            Booking.id == request.booking_id,
            Booking.user_id == user_id,
        )
        .populate_existing()
        .with_for_update()
        .first()
    )

    if booking is None:
        raise HTTPException(
            status_code=404,
            detail="Booking not found.",
        )

    if booking.status != "held":
        raise HTTPException(
            status_code=409,
            detail="Booking is no longer held.",
        )

    ensure_not_paid(
        db=db,
        booking_id=booking.id,
    )

    if deadline <= datetime.now(timezone.utc):
        raise HTTPException(
            status_code=409,
            detail="The booking payment deadline has expired.",
        )

    stored_price_changed = (booking.total_amount, booking.currency) != (amount, currency)
    if stored_price_changed:
        booking.total_amount = amount
        booking.currency = currency
        db.commit()

    if (
        stored_price_changed
        or (request.expected_amount is not None and request.expected_amount != amount)
        or (request.expected_currency is not None and request.expected_currency != currency)
    ):
        raise HTTPException(
            status_code=409,
            detail={
                "code": "duffel_price_changed",
                "message": "Duffel updated the order total. Review the new price before paying.",
                "total_amount": str(amount),
                "currency": currency,
            },
        )

    payment = Payment(
        booking_id=booking.id,
        user_id=user_id,
        amount=booking.total_amount,
        currency=booking.currency,
        payment_method="mock",
        status=(
            "failed"
            if request.simulate_failure
            else "succeeded"
        ),
        failure_reason=(
            "Simulated payment failure."
            if request.simulate_failure
            else None
        ),
    )

    try:
        db.add(payment)
        db.commit()
        db.refresh(payment)

    except IntegrityError:
        db.rollback()

        ensure_not_paid(
            db=db,
            booking_id=request.booking_id,
        )

        raise HTTPException(
            status_code=409,
            detail="Unable to create the mock payment.",
        ) from None

    return payment
