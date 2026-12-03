
from datetime import date, timedelta
from types import SimpleNamespace

import pytest

from fastapi import FastAPI, HTTPException
from fastapi.testclient import TestClient

from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.api.passengers import router
from app.api.auth import get_current_user
from app.db import Base, get_db
from app.models.user import User
from app.models.passenger import Passenger


URL = "/api/v1/passengers"


@pytest.fixture
def passenger_client():
    engine = create_engine(
        "sqlite://",
        connect_args={
            "check_same_thread": False
        },
        poolclass=StaticPool,
    )

    TestingSession = sessionmaker(
        bind=engine,
        autoflush=False,
        autocommit=False,
    )

    Base.metadata.create_all(bind=engine)

    test_app = FastAPI()
    test_app.include_router(router)

    def override_get_db():
        db = TestingSession()
        try:
            yield db
        finally:
            db.close()

    current = {"user_id": 1}

    def override_current_user():
        if current["user_id"] is None:
            raise HTTPException(
                status_code=401,
                detail="Not authenticated",
            )

        return SimpleNamespace(
            id=current["user_id"]
        )

    test_app.dependency_overrides[
        get_db
    ] = override_get_db

    test_app.dependency_overrides[
        get_current_user
    ] = override_current_user

    with TestClient(test_app) as client:
        yield client, current

    test_app.dependency_overrides.clear()
    Base.metadata.drop_all(bind=engine)
    engine.dispose()


@pytest.fixture
def payload():
    return {
        "given_name": "John",
        "family_name": "Smith",
        "born_on": "1990-05-15",
        "title": "mr",
        "gender": "m",
        "email": "john@example.com",
        "phone_number": "+491234567890",
    }


def create_record(client, payload):
    response = client.post(
        URL,
        json=payload,
    )

    assert response.status_code == 201
    return response.json()


def test_create_passenger(
    passenger_client, payload
):
    client, current = passenger_client

    data = create_record(client, payload)

    assert data["given_name"] == "John"
    assert data["user_id"] == 1
    assert data["id"] > 0


def test_create_profile_without_title_or_gender(passenger_client, payload):
    client, _ = passenger_client
    data = create_record(client, {
        key: value for key, value in payload.items() if key not in {"title", "gender"}
    })
    assert data["title"] is None
    assert data["gender"] is None


def test_list_passengers(
    passenger_client, payload
):
    client, current = passenger_client

    create_record(client, payload)

    response = client.get(URL)

    assert response.status_code == 200
    assert len(response.json()) == 1


def test_get_passenger(
    passenger_client, payload
):
    client, current = passenger_client

    data = create_record(client, payload)

    response = client.get(
        f"{URL}/{data['id']}"
    )

    assert response.status_code == 200
    assert response.json()["id"] == data["id"]


def test_update_passenger(
    passenger_client, payload
):
    client, current = passenger_client

    data = create_record(client, payload)

    response = client.patch(
        f"{URL}/{data['id']}",
        json={"given_name": "James"},
    )

    assert response.status_code == 200
    assert response.json()["given_name"] == "James"
    assert response.json()["family_name"] == "Smith"


def test_delete_passenger(
    passenger_client, payload
):
    client, current = passenger_client

    data = create_record(client, payload)

    response = client.delete(
        f"{URL}/{data['id']}"
    )

    assert response.status_code == 204
    assert response.content == b""

    response = client.get(
        f"{URL}/{data['id']}"
    )

    assert response.status_code == 404


def test_passenger_not_found(
    passenger_client
):
    client, current = passenger_client

    response = client.get(
        f"{URL}/999999"
    )

    assert response.status_code == 404


@pytest.mark.parametrize(
    "field,value",
    [
        ("given_name", ""),
        ("family_name", " "),
        ("email", "invalid-email"),
        ("phone_number", "12345"),
        ("title", "invalid"),
        ("gender", "invalid"),
    ],
)
def test_invalid_passenger_data(
    passenger_client,
    payload,
    field,
    value,
):
    client, current = passenger_client

    payload[field] = value

    response = client.post(
        URL,
        json=payload,
    )

    assert response.status_code == 422


@pytest.mark.parametrize("value", ["15/06/1992", "1992-02-30", "0001-01-01", 123456])
def test_invalid_birth_date_in_create_and_update(passenger_client, payload, value):
    client, _ = passenger_client
    valid = create_record(client, payload)

    assert client.post(URL, json={**payload, "born_on": value}).status_code == 422
    assert client.patch(f"{URL}/{valid['id']}", json={"born_on": value}).status_code == 422


def test_future_birth_date(
    passenger_client, payload
):
    client, current = passenger_client

    payload["born_on"] = (
        date.today() + timedelta(days=1)
    ).isoformat()

    response = client.post(
        URL,
        json=payload,
    )

    assert response.status_code == 422


def test_user_id_injection(
    passenger_client, payload
):
    client, current = passenger_client

    payload["user_id"] = 2

    response = client.post(
        URL,
        json=payload,
    )

    assert response.status_code == 422


def test_update_required_field_to_null(
    passenger_client, payload
):
    client, current = passenger_client

    data = create_record(client, payload)

    response = client.patch(
        f"{URL}/{data['id']}",
        json={"given_name": None},
    )

    assert response.status_code == 422


def test_update_optional_field_to_null(
    passenger_client, payload
):
    client, current = passenger_client

    data = create_record(client, payload)

    response = client.patch(
        f"{URL}/{data['id']}",
        json={"email": None},
    )

    assert response.status_code == 200
    assert response.json()["email"] is None


def test_unauthorized_access(
    passenger_client
):
    client, current = passenger_client

    current["user_id"] = None

    response = client.get(URL)

    assert response.status_code == 401


def test_cross_account_list(
    passenger_client, payload
):
    client, current = passenger_client

    create_record(client, payload)

    current["user_id"] = 2

    response = client.get(URL)

    assert response.status_code == 200
    assert response.json() == []


def test_cross_account_read(
    passenger_client, payload
):
    client, current = passenger_client

    data = create_record(client, payload)

    current["user_id"] = 2

    response = client.get(
        f"{URL}/{data['id']}"
    )

    assert response.status_code == 404


def test_cross_account_update(
    passenger_client, payload
):
    client, current = passenger_client

    data = create_record(client, payload)

    current["user_id"] = 2

    response = client.patch(
        f"{URL}/{data['id']}",
        json={"given_name": "Unauthorized"},
    )

    assert response.status_code == 404

    current["user_id"] = 1

    response = client.get(
        f"{URL}/{data['id']}"
    )

    assert response.status_code == 200
    assert response.json()["given_name"] == "John"


def test_cross_account_delete(
    passenger_client, payload
):
    client, current = passenger_client

    data = create_record(client, payload)

    current["user_id"] = 2

    response = client.delete(
        f"{URL}/{data['id']}"
    )

    assert response.status_code == 404

    current["user_id"] = 1

    response = client.get(
        f"{URL}/{data['id']}"
    )

    assert response.status_code == 200
