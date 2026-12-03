
from fastapi import (
    APIRouter,
    Depends,
    HTTPException,
    Query,
)
from sqlalchemy.orm import Session

from app.api.auth import get_current_user
from app.db import get_db
from app.models.user import User
from app.models.payment import Payment
from app.schemas import (
    PaymentCreate,
    PaymentRead,
    PaymentListResponse,
)
from app.services.payment import (
    create_mock_payment,
)


router = APIRouter(
    prefix="/api/v1/payments",
    tags=["Payments"],
)


# ==========================================
# Create Mock Payment
# ==========================================

@router.post(
    "",
    response_model=PaymentRead,
    status_code=201,
)
async def create_payment(
    request: PaymentCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return await create_mock_payment(
        db=db,
        request=request,
        user_id=current_user.id,
    )


# ==========================================
# List User Payments
# ==========================================

@router.get(
    "",
    response_model=PaymentListResponse,
)
def list_payments(
    page: int = Query(
        default=1,
        ge=1,
    ),
    page_size: int = Query(
        default=20,
        ge=1,
        le=100,
    ),
    booking_id: int | None = Query(
        default=None,
        gt=0,
    ),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    query = db.query(Payment).filter(
        Payment.user_id == current_user.id
    )

    if booking_id is not None:
        query = query.filter(
            Payment.booking_id == booking_id
        )

    total = query.count()

    payments = (
        query
        .order_by(Payment.id.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
        .all()
    )

    return {
        "items": payments,
        "total": total,
        "page": page,
        "page_size": page_size,
    }


# ==========================================
# Get Payment Details
# ==========================================

@router.get(
    "/{payment_id}",
    response_model=PaymentRead,
)
def get_payment(
    payment_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    payment = (
        db.query(Payment)
        .filter(
            Payment.id == payment_id,
            Payment.user_id == current_user.id,
        )
        .first()
    )

    if payment is None:
        raise HTTPException(
            status_code=404,
            detail="Payment not found.",
        )

    return payment
