import uuid
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, status, Request
from sqlalchemy.orm import Session
from slowapi import Limiter
from slowapi.util import get_remote_address

from app.database.session import get_db
from app.core.security import verify_password, hash_password, create_access_token, create_refresh_token, decode_token
from app.models.user import User, Student
from app.models.system import RefreshToken, AuditLog
from app.schemas.auth import LoginRequest, TokenResponse, RefreshRequest, AccessTokenResponse, ChangePasswordRequest

router = APIRouter(prefix="/auth", tags=["Authentication"])
limiter = Limiter(key_func=get_remote_address)

MAX_FAILED_ATTEMPTS = 5
LOCKOUT_MINUTES = 15


@router.post("/login", response_model=TokenResponse)
@limiter.limit("10/minute")
def login(request: Request, payload: LoginRequest, db: Session = Depends(get_db)):
    """
    Unified login for Admin, Teacher and Student.

    Students can log in with ANY of:
      - Their full name (case-insensitive, e.g. "SASHMITHA V (CS)" or "sashmitha v (cs)")
      - Their roll number (e.g. "1001")
      - Their system username

    Password for students is always their Date of Birth (DD-MM-YYYY).

    Admin & Teacher login remains exact username match.

    Hardened against brute force two ways:
    - IP-based rate limiting (10 requests/minute) via slowapi.
    - Per-account lockout: after 5 consecutive failed attempts, the account
      is locked for 15 minutes, independent of which IP is trying.
    """
    input_value = payload.username.strip()

    # Step 1: Try exact username match first (works for admin, teacher, and students)
    user = db.query(User).filter(User.username == input_value).first()

    # Step 2: If no exact match, try student-specific lookups
    if not user:
        from app.models.academic import StudentEnrollment
        from sqlalchemy import func as sqlfunc

        # 2a: Try matching by student full_name (case-insensitive)
        student_by_name = (
            db.query(Student)
            .filter(sqlfunc.lower(Student.full_name) == input_value.lower())
            .first()
        )
        if student_by_name:
            user = db.query(User).filter(User.id == student_by_name.user_id).first()

        # 2b: Try matching by enrollment roll_number
        if not user:
            enrollment_match = (
                db.query(StudentEnrollment)
                .filter(StudentEnrollment.roll_number == input_value)
                .first()
            )
            if enrollment_match:
                student = db.query(Student).filter(Student.id == enrollment_match.student_id).first()
                if student:
                    user = db.query(User).filter(User.id == student.user_id).first()

    # Lockout check
    if user and user.locked_until and user.locked_until > datetime.now(timezone.utc):
        remaining = int((user.locked_until - datetime.now(timezone.utc)).total_seconds() / 60) + 1
        raise HTTPException(
            status_code=status.HTTP_423_LOCKED,
            detail=f"Too many failed attempts. Try again in about {remaining} minute(s).",
        )

    if not user or not user.is_active or not verify_password(payload.password, user.password_hash):
        if user:
            user.failed_login_attempts = (user.failed_login_attempts or 0) + 1
            if user.failed_login_attempts >= MAX_FAILED_ATTEMPTS:
                user.locked_until = datetime.now(timezone.utc) + timedelta(minutes=LOCKOUT_MINUTES)
                db.add(AuditLog(actor_user_id=user.id, action="ACCOUNT_LOCKED",
                                 details={"username": user.username, "attempts": user.failed_login_attempts}))
            db.commit()
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid username or password")

    user.failed_login_attempts = 0
    user.locked_until = None

    access_token = create_access_token(str(user.id), user.role.value)
    refresh_token = create_refresh_token(str(user.id), user.role.value)
    claims = decode_token(refresh_token)

    db.add(RefreshToken(
        user_id=user.id,
        jti=claims["jti"],
        expires_at=datetime.fromtimestamp(claims["exp"], tz=timezone.utc),
    ))
    db.add(AuditLog(actor_user_id=user.id, action="LOGIN", details={"username": user.username}))
    db.commit()

    return TokenResponse(
        access_token=access_token, refresh_token=refresh_token, role=user.role.value,
        must_change_password=user.must_change_password,
    )


@router.post("/refresh", response_model=AccessTokenResponse)
def refresh(payload: RefreshRequest, db: Session = Depends(get_db)):
    """
    Issues a new access token AND rotates the refresh token: the old refresh
    token is revoked immediately and a new one is returned. This limits the
    damage window if a refresh token is ever leaked - it's single-use.
    """
    try:
        claims = decode_token(payload.refresh_token)
    except ValueError:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid or expired refresh token")

    if claims.get("type") != "refresh":
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Not a refresh token")

    token_row = db.query(RefreshToken).filter(RefreshToken.jti == claims["jti"]).first()
    if not token_row or token_row.revoked:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Refresh token has been revoked")

    user = db.query(User).filter(User.id == uuid.UUID(claims["sub"])).first()
    if not user or not user.is_active:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User not found or inactive")

    # Rotate: revoke the old refresh token, issue a brand new one (single-use refresh tokens).
    token_row.revoked = 1
    new_refresh_token = create_refresh_token(str(user.id), user.role.value)
    new_claims = decode_token(new_refresh_token)
    db.add(RefreshToken(
        user_id=user.id, jti=new_claims["jti"],
        expires_at=datetime.fromtimestamp(new_claims["exp"], tz=timezone.utc),
    ))

    new_access = create_access_token(str(user.id), user.role.value)
    db.commit()

    return AccessTokenResponse(access_token=new_access, refresh_token=new_refresh_token)


@router.post("/logout")
def logout(payload: RefreshRequest, db: Session = Depends(get_db)):
    try:
        claims = decode_token(payload.refresh_token)
    except ValueError:
        return {"detail": "Logged out"}

    token_row = db.query(RefreshToken).filter(RefreshToken.jti == claims.get("jti")).first()
    if token_row:
        token_row.revoked = 1
        db.commit()
    return {"detail": "Logged out"}
