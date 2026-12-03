
from app.models.user import User


AUTH_URL = "/api/v1/auth"


def test_register_success(client, test_user_data):
    response = client.post(
        f"{AUTH_URL}/register",
        json=test_user_data,
    )

    assert response.status_code == 201

    data = response.json()

    assert data["email"] == "customer@example.com"
    assert data["full_name"] == "SkyBook Customer"
    assert data["role"] == "customer"
    assert data["is_active"] is True
    assert "hashed_password" not in data


def test_register_duplicate_email(
    client,
    registered_user,
    test_user_data,
):
    response = client.post(
        f"{AUTH_URL}/register",
        json=test_user_data,
    )

    assert response.status_code == 409


def test_register_duplicate_email_case_insensitive(
    client,
    registered_user,
):
    response = client.post(
        f"{AUTH_URL}/register",
        json={
            "email": "CUSTOMER@EXAMPLE.COM",
            "password": "AnotherPass123!",
            "full_name": "Another Customer",
        },
    )

    assert response.status_code == 409


def test_register_password_too_short(client):
    response = client.post(
        f"{AUTH_URL}/register",
        json={
            "email": "short@example.com",
            "password": "short",
            "full_name": "Short Password",
        },
    )

    assert response.status_code == 422


def test_register_password_over_72_utf8_bytes(client):
    # 25 Chinese characters are 75 UTF-8 bytes.
    password = "密" * 25

    response = client.post(
        f"{AUTH_URL}/register",
        json={
            "email": "long@example.com",
            "password": password,
            "full_name": "Long Password",
        },
    )

    assert response.status_code == 400


def test_login_success(
    client,
    registered_user,
    test_user_data,
):
    response = client.post(
        f"{AUTH_URL}/login",
        json={
            "email": test_user_data["email"],
            "password": test_user_data["password"],
        },
    )

    assert response.status_code == 200

    data = response.json()

    assert data["token_type"] == "bearer"
    assert isinstance(data["access_token"], str)
    assert isinstance(data["refresh_token"], str)
    assert len(data["access_token"]) > 0
    assert len(data["refresh_token"]) > 0


def test_login_wrong_password(
    client,
    registered_user,
    test_user_data,
):
    response = client.post(
        f"{AUTH_URL}/login",
        json={
            "email": test_user_data["email"],
            "password": "WrongPassword123!",
        },
    )

    assert response.status_code == 401


def test_login_unknown_email(client):
    response = client.post(
        f"{AUTH_URL}/login",
        json={
            "email": "unknown@example.com",
            "password": "SkyBookPass123!",
        },
    )

    assert response.status_code == 401


def test_get_me_with_access_token(
    client,
    registered_user,
    test_user_data,
):
    login_response = client.post(
        f"{AUTH_URL}/login",
        json={
            "email": test_user_data["email"],
            "password": test_user_data["password"],
        },
    )

    access_token = login_response.json()["access_token"]

    response = client.get(
        f"{AUTH_URL}/me",
        headers={"Authorization": f"Bearer {access_token}"},
    )

    assert response.status_code == 200
    assert response.json()["email"] == test_user_data["email"]


def test_get_me_without_token(client):
    response = client.get(f"{AUTH_URL}/me")

    assert response.status_code == 401


def test_get_me_with_refresh_token(
    client,
    registered_user,
    test_user_data,
):
    login_response = client.post(
        f"{AUTH_URL}/login",
        json={
            "email": test_user_data["email"],
            "password": test_user_data["password"],
        },
    )

    refresh_token = login_response.json()["refresh_token"]

    response = client.get(
        f"{AUTH_URL}/me",
        headers={"Authorization": f"Bearer {refresh_token}"},
    )

    assert response.status_code == 401


def test_refresh_with_valid_refresh_token(
    client,
    registered_user,
    test_user_data,
):
    login_response = client.post(
        f"{AUTH_URL}/login",
        json={
            "email": test_user_data["email"],
            "password": test_user_data["password"],
        },
    )

    refresh_token = login_response.json()["refresh_token"]

    response = client.post(
        f"{AUTH_URL}/refresh",
        json={"refresh_token": refresh_token},
    )

    assert response.status_code == 200

    data = response.json()

    assert data["token_type"] == "bearer"
    assert data["access_token"]
    assert data["refresh_token"]


def test_refresh_with_access_token(
    client,
    registered_user,
    test_user_data,
):
    login_response = client.post(
        f"{AUTH_URL}/login",
        json={
            "email": test_user_data["email"],
            "password": test_user_data["password"],
        },
    )

    access_token = login_response.json()["access_token"]

    response = client.post(
        f"{AUTH_URL}/refresh",
        json={"refresh_token": access_token},
    )

    assert response.status_code == 401


def test_get_me_with_invalid_token(client):
    response = client.get(
        f"{AUTH_URL}/me",
        headers={"Authorization": "Bearer invalid.token.value"},
    )

    assert response.status_code == 401


def test_disabled_user_cannot_login(
    client,
    db_session,
    registered_user,
    test_user_data,
):
    user = (
        db_session.query(User)
        .filter(User.email == test_user_data["email"])
        .first()
    )

    assert user is not None

    user.is_active = False
    db_session.commit()

    response = client.post(
        f"{AUTH_URL}/login",
        json={
            "email": test_user_data["email"],
            "password": test_user_data["password"],
        },
    )

    assert response.status_code == 401
