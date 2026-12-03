from datetime import date, datetime
from typing import Literal
from decimal import Decimal
import re
from pydantic import (
    BaseModel,
    ConfigDict,
    EmailStr,
    Field,
    field_validator,
)

class UserRegister(BaseModel):
    email: EmailStr
    password: str = Field(min_length=12, max_length=72)
    full_name: str = Field(min_length=2, max_length=120)


class UserLogin(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=72)


class UserRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    email: EmailStr
    full_name: str
    role: str
    is_active: bool
    created_at: datetime


class TokenResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"


class RefreshRequest(BaseModel):
    refresh_token: str = Field(min_length=1)

PassengerTitle = Literal["mr", "mrs", "ms", "miss", "dr"]
PassengerGender = Literal["m", "f"]


def parse_passenger_birth_date(value: object) -> date:
    if isinstance(value, date) and not isinstance(value, datetime):
        return value
    if not isinstance(value, str) or not re.fullmatch(r"[0-9]{4}-[0-9]{2}-[0-9]{2}", value):
        raise ValueError("Birth date must use YYYY-MM-DD format.")
    try:
        return date.fromisoformat(value)
    except ValueError:
        raise ValueError("Birth date must be a valid calendar date.") from None


def validate_passenger_birth_date(value: date) -> date:
    today = date.today()
    if value > today:
        raise ValueError("Birth date cannot be in the future.")
    if value.year < today.year - 120:
        raise ValueError(f"Birth date must be in {today.year - 120} or later.")
    return value


class PassengerBase(BaseModel):
    model_config = ConfigDict(
        str_strip_whitespace=True,
        extra="forbid",
    )

    given_name: str = Field(
        min_length=1,
        max_length=100,
    )

    family_name: str = Field(
        min_length=1,
        max_length=100,
    )

    born_on: date

    title: PassengerTitle | None = None

    gender: PassengerGender | None = None

    email: EmailStr | None = None

    phone_number: str | None = Field(
        default=None,
        pattern=r"^\+[1-9][0-9]{6,14}$",
    )

class PassengerCreate(PassengerBase):
    @field_validator("born_on", mode="before")
    @classmethod
    def validate_birth_date(cls, value):
        return validate_passenger_birth_date(parse_passenger_birth_date(value))


class PassengerUpdate(BaseModel):
    model_config = ConfigDict(
        str_strip_whitespace=True,
        extra="forbid",
    )

    given_name: str | None = Field(
        default=None,
        min_length=1,
        max_length=100,
    )

    family_name: str | None = Field(
        default=None,
        min_length=1,
        max_length=100,
    )

    born_on: date | None = None

    title: Literal[
        "mr", "mrs", "ms", "miss", "dr"
    ] | None = None

    gender: Literal["m", "f"] | None = None

    email: EmailStr | None = None

    phone_number: str | None = Field(
        default=None,
        pattern=r"^\+[1-9][0-9]{6,14}$",
    )

    @field_validator(
        "given_name",
        "family_name",
        "born_on",
        "title",
        "gender",
    )
    @classmethod
    def reject_null(cls, value):
        if value is None:
            raise ValueError(
                "This field cannot be null."
            )
        return value

    @field_validator("born_on", mode="before")
    @classmethod
    def validate_birth_date(cls, value):
        return validate_passenger_birth_date(parse_passenger_birth_date(value))


class PassengerRead(PassengerBase):
    model_config = ConfigDict(
        from_attributes=True,
    )

    id: int
    user_id: int
    created_at: datetime
    updated_at: datetime

    @field_validator("title", "gender", mode="before")
    @classmethod
    def normalize_unset_booking_details(cls, value):
        return None if value == "" else value

BookingStatus = Literal[
    "pending",
    "processing",
    "held",
    "confirmed",
    "unknown",
    "failed",
    "expired",
    "cancelled",
]


class BookingPassengerRequirements(BaseModel):
    title: PassengerTitle
    gender: PassengerGender


class BookingCreate(BaseModel):
    model_config = ConfigDict(
        extra="forbid",
        str_strip_whitespace=True,
    )

    offer_id: str = Field(
        min_length=5,
        max_length=100,
        pattern=r"^off_[A-Za-z0-9]+$",
    )

    passenger_ids: list[int] = Field(
        min_length=1,
        max_length=9,
    )

    passenger_requirements: dict[int, BookingPassengerRequirements] = Field(
        default_factory=dict, max_length=9
    )

    expected_amount: Decimal = Field(
        gt=0,
        max_digits=12,
        decimal_places=2,
    )

    expected_currency: str = Field(
        min_length=3,
        max_length=3,
        pattern=r"^[A-Z]{3}$",
    )

    @field_validator("passenger_ids")
    @classmethod
    def validate_passenger_ids(
        cls,
        value: list[int],
    ):
        if any(pid <= 0 for pid in value):
            raise ValueError(
                "Passenger IDs must be positive."
            )

        if len(value) != len(set(value)):
            raise ValueError(
                "Duplicate passengers are not allowed."
            )

        return value


class MockTicketRead(BaseModel):
    ticket_number: str
    passenger_name: str


class MockTicketIssuanceRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    issued_at: datetime
    tickets: list[MockTicketRead]


class BookingRead(BaseModel):
    model_config = ConfigDict(
        from_attributes=True,
    )

    id: int
    booking_reference: str
    user_id: int
    offer_id: str

    duffel_order_id: str | None = None
    airline_reference: str | None = None

    status: BookingStatus

    total_amount: Decimal
    currency: str

    passenger_details: list[dict]
    flight_details: dict
    mock_ticket_issuance: MockTicketIssuanceRead | None = None

    created_at: datetime
    updated_at: datetime


class BookingSummary(BaseModel):
    model_config = ConfigDict(
        from_attributes=True,
    )

    id: int
    booking_reference: str
    status: BookingStatus

    airline_reference: str | None = None

    total_amount: Decimal
    currency: str

    created_at: datetime


class BookingListResponse(BaseModel):
    items: list[BookingSummary]
    total: int
    page: int
    page_size: int
    
PaymentStatus = Literal[
    "pending",
    "succeeded",
    "failed",
]


class PaymentCreate(BaseModel):
    model_config = ConfigDict(
        extra="forbid"
    )

    booking_id: int = Field(gt=0)

    simulate_failure: bool = False

    expected_amount: Decimal | None = Field(default=None, gt=0, max_digits=12, decimal_places=2)
    expected_currency: str | None = Field(default=None, pattern=r"^[A-Z]{3}$")


class PaymentRead(BaseModel):
    model_config = ConfigDict(
        from_attributes=True
    )

    id: int
    payment_reference: str
    booking_id: int
    user_id: int
    amount: Decimal
    currency: str
    payment_method: Literal["mock"]
    status: PaymentStatus
    failure_reason: str | None = None
    created_at: datetime
    updated_at: datetime


class PaymentListResponse(BaseModel):
    items: list[PaymentRead]
    total: int
    page: int
    page_size: int
