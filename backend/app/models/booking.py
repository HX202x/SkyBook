
from datetime import datetime
from decimal import Decimal
from uuid import uuid4
from sqlalchemy import UniqueConstraint

from sqlalchemy import (
    DateTime,
    ForeignKey,
    Integer,
    String,
    Numeric,
    JSON,
    Text,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db import Base
from app.models.ticket import MockTicketIssuance


class Booking(Base):
    __tablename__ = "bookings"
    
    __table_args__ = (
        UniqueConstraint(
            "user_id",
            "offer_id",
            name="uq_booking_user_offer",
        ),
    )

    id: Mapped[int] = mapped_column(
        Integer,
        primary_key=True,
        index=True,
    )

    booking_reference: Mapped[str] = mapped_column(
        String(40),
        unique=True,
        index=True,
        nullable=False,
        default=lambda: f"SB-{uuid4().hex.upper()}",
    )

    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id"),
        nullable=False,
        index=True,
    )

    offer_id: Mapped[str] = mapped_column(
        String(100),
        nullable=False,
    )

    duffel_order_id: Mapped[str | None] = mapped_column(
        String(100),
        unique=True,
        nullable=True,
    )

    airline_reference: Mapped[str | None] = mapped_column(
        String(100),
        nullable=True,
    )

    status: Mapped[str] = mapped_column(
        String(30),
        default="pending",
        nullable=False,
        index=True,
    )

    total_amount: Mapped[Decimal] = mapped_column(
        Numeric(12, 2),
        nullable=False,
    )

    currency: Mapped[str] = mapped_column(
        String(3),
        nullable=False,
    )

    passenger_details: Mapped[list] = mapped_column(
        JSON,
        nullable=False,
    )

    flight_details: Mapped[dict] = mapped_column(
        JSON,
        nullable=False,
    )

    error_message: Mapped[str | None] = mapped_column(
        Text,
        nullable=True,
    )

    mock_ticket_issuance: Mapped[MockTicketIssuance | None] = relationship()

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )

    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )
