
from fastapi import APIRouter, Depends, HTTPException, Response
from sqlalchemy.orm import Session

from app.api.auth import get_current_user
from app.db import get_db
from app.models.user import User
from app.models.passenger import Passenger
from app.schemas import (
    PassengerCreate,
    PassengerUpdate,
    PassengerRead,
)


router = APIRouter(
    prefix="/api/v1/passengers",
    tags=["Passengers"],
)


def get_owned_passenger(
    passenger_id: int,
    user_id: int,
    db: Session,
) -> Passenger:

    passenger = (
        db.query(Passenger)
        .filter(
            Passenger.id == passenger_id,
            Passenger.user_id == user_id,
        )
        .first()
    )

    if passenger is None:
        raise HTTPException(
            status_code=404,
            detail="Passenger not found.",
        )

    return passenger


@router.post(
    "",
    response_model=PassengerRead,
    status_code=201,
)
def create_passenger(
    request: PassengerCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    passenger = Passenger(
        **request.model_dump(exclude_none=True),
        user_id=current_user.id,
    )

    db.add(passenger)
    db.commit()
    db.refresh(passenger)

    return passenger


@router.get(
    "",
    response_model=list[PassengerRead],
)
def list_passengers(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return (
        db.query(Passenger)
        .filter(
            Passenger.user_id == current_user.id
        )
        .order_by(Passenger.id.desc())
        .all()
    )


@router.get(
    "/{passenger_id}",
    response_model=PassengerRead,
)
def get_passenger(
    passenger_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return get_owned_passenger(
        passenger_id,
        current_user.id,
        db,
    )


@router.patch(
    "/{passenger_id}",
    response_model=PassengerRead,
)
def update_passenger(
    passenger_id: int,
    request: PassengerUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    passenger = get_owned_passenger(
        passenger_id,
        current_user.id,
        db,
    )

    updates = request.model_dump(
        exclude_unset=True
    )

    for field, value in updates.items():
        setattr(passenger, field, value)

    db.commit()
    db.refresh(passenger)

    return passenger


@router.delete(
    "/{passenger_id}",
    status_code=204,
)
def delete_passenger(
    passenger_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    passenger = get_owned_passenger(
        passenger_id,
        current_user.id,
        db,
    )

    db.delete(passenger)
    db.commit()

    return Response(status_code=204)
