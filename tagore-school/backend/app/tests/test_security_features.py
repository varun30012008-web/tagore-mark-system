"""
Tests for the security hardening added on top of the core system:
account lockout, refresh token rotation, and self-service password change.
"""
from app.models.user import User, RoleEnum
from app.core.security import hash_password


def _make_user(db_session, username="teststudent", password="correctpass"):
    user = User(username=username, password_hash=hash_password(password), role=RoleEnum.STUDENT)
    db_session.add(user)
    db_session.commit()
    return user


def test_account_locks_after_five_failed_attempts(client, db_session):
    _make_user(db_session)

    for _ in range(5):
        r = client.post("/api/v1/auth/login", json={"username": "teststudent", "password": "wrongpass"})
        assert r.status_code == 401

    # Even the CORRECT password is rejected once locked out.
    r = client.post("/api/v1/auth/login", json={"username": "teststudent", "password": "correctpass"})
    assert r.status_code == 423
    assert "Too many failed attempts" in r.json()["detail"]


def test_successful_login_resets_failed_attempt_counter(client, db_session):
    user = _make_user(db_session)

    for _ in range(3):
        client.post("/api/v1/auth/login", json={"username": "teststudent", "password": "wrongpass"})

    r = client.post("/api/v1/auth/login", json={"username": "teststudent", "password": "correctpass"})
    assert r.status_code == 200

    db_session.refresh(user)
    assert user.failed_login_attempts == 0
    assert user.locked_until is None


def test_refresh_token_is_single_use_and_rotates(client, db_session):
    _make_user(db_session)
    login = client.post("/api/v1/auth/login", json={"username": "teststudent", "password": "correctpass"})
    refresh_token_1 = login.json()["refresh_token"]

    first_refresh = client.post("/api/v1/auth/refresh", json={"refresh_token": refresh_token_1})
    assert first_refresh.status_code == 200
    refresh_token_2 = first_refresh.json()["refresh_token"]
    assert refresh_token_2 != refresh_token_1

    # Reusing the now-rotated-out token must fail.
    replay_attempt = client.post("/api/v1/auth/refresh", json={"refresh_token": refresh_token_1})
    assert replay_attempt.status_code == 401

    # The NEW token must still work.
    second_refresh = client.post("/api/v1/auth/refresh", json={"refresh_token": refresh_token_2})
    assert second_refresh.status_code == 200


def test_password_change_requires_current_password_and_invalidates_old_one(client, db_session):
    _make_user(db_session)
    login = client.post("/api/v1/auth/login", json={"username": "teststudent", "password": "correctpass"})
    access_token = login.json()["access_token"]
    headers = {"Authorization": f"Bearer {access_token}"}

    # Wrong current password is rejected.
    wrong = client.post("/api/v1/account/change-password", headers=headers,
                         json={"current_password": "notmypassword", "new_password": "newpass456"})
    assert wrong.status_code == 400

    ok = client.post("/api/v1/account/change-password", headers=headers,
                      json={"current_password": "correctpass", "new_password": "newpass456"})
    assert ok.status_code == 200

    old_login = client.post("/api/v1/auth/login", json={"username": "teststudent", "password": "correctpass"})
    assert old_login.status_code == 401

    new_login = client.post("/api/v1/auth/login", json={"username": "teststudent", "password": "newpass456"})
    assert new_login.status_code == 200
