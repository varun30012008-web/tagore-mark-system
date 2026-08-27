"""
Security utilities: password hashing (Argon2) and JWT access/refresh tokens.

CRITICAL RULES ENFORCED HERE:
- Passwords (including student DOB-derived passwords) are NEVER stored or
  compared in plain text. Only the Argon2 hash is persisted.
- Access tokens are short-lived; refresh tokens are longer-lived and are
  tracked in the database (refresh_tokens table) so they can be revoked.
"""
from datetime import datetime, timedelta, timezone
from typing import Optional
import uuid

from argon2 import PasswordHasher
from argon2.exceptions import VerifyMismatchError, VerificationError, InvalidHashError
from jose import jwt, JWTError

from app.core.config import settings

_hasher = PasswordHasher()


def hash_password(plain_password: str) -> str:
    return _hasher.hash(plain_password)


def verify_password(plain_password: str, password_hash: str) -> bool:
    try:
        return _hasher.verify(password_hash, plain_password)
    except (VerifyMismatchError, VerificationError, InvalidHashError):
        return False


def normalize_dob_password(dob) -> str:
    """
    Normalizes a date-of-birth value into the canonical password string
    format DD-MM-YYYY, regardless of whether it came in as a datetime.date,
    a pandas.Timestamp, or a string from Excel.
    """
    if hasattr(dob, "strftime"):
        return dob.strftime("%d-%m-%Y")
    return str(dob).strip()


def create_token(subject: str, role: str, token_type: str, expires_delta: timedelta,
                  extra_claims: Optional[dict] = None) -> str:
    now = datetime.now(timezone.utc)
    payload = {
        "sub": subject,
        "role": role,
        "type": token_type,
        "iat": now,
        "exp": now + expires_delta,
        "jti": str(uuid.uuid4()),
    }
    if extra_claims:
        payload.update(extra_claims)
    return jwt.encode(payload, settings.JWT_SECRET_KEY, algorithm=settings.JWT_ALGORITHM)


def create_access_token(subject: str, role: str, extra_claims: Optional[dict] = None) -> str:
    return create_token(
        subject, role, "access",
        timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES),
        extra_claims,
    )


def create_refresh_token(subject: str, role: str) -> str:
    return create_token(
        subject, role, "refresh",
        timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS),
    )


def decode_token(token: str) -> dict:
    try:
        return jwt.decode(token, settings.JWT_SECRET_KEY, algorithms=[settings.JWT_ALGORITHM])
    except JWTError as exc:
        raise ValueError("Invalid or expired token") from exc
