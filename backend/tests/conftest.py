
import pytest

from fastapi import FastAPI
from fastapi.testclient import TestClient

from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.db import Base, get_db
from app.api.auth import router as auth_router
from app.models.user import User


# An isolated in-memory SQLite database for tests.
TEST_DATABASE_URL = "sqlite://"

test_engine = create_engine(
    TEST_DATABASE_URL,
    connect_args={"check_same_thread": False},
    poolclass=StaticPool,
)

TestingSessionLocal = sessionmaker(
    autocommit=False,
    autoflush=False,
    bind=test_engine,
)


@pytest.fixture
def db_session():
    Base.metadata.create_all(bind=test_engine)

    db = TestingSessionLocal()

    try:
        yield db
    finally:
        db.close()
        Base.metadata.drop_all(bind=test_engine)


@pytest.fixture
def app(db_session):
    test_app = FastAPI()

    test_app.include_router(auth_router)

    def override_get_db():
        try:
            yield db_session
        finally:
            pass

    test_app.dependency_overrides[get_db] = override_get_db

    return test_app


@pytest.fixture
def client(app):
    with TestClient(app) as test_client:
        yield test_client


@pytest.fixture
def test_user_data():
    return {
        "email": "customer@example.com",
        "password": "SkyBookPass123!",
        "full_name": "SkyBook Customer",
    }


@pytest.fixture
def registered_user(client, test_user_data):
    response = client.post(
        "/api/v1/auth/register",
        json=test_user_data,
    )

    assert response.status_code == 201

    return response.json()
