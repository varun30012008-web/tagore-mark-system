from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.database.session import get_db
from app.api.v1.deps import get_current_user
from app.core.security import verify_password, hash_password
from app.models.user import User
from app.models.system import RefreshToken, AuditLog
from app.schemas.auth import ChangePasswordRequest

router = APIRouter(prefix="/account", tags=["Account"])


@router.post("/change-password")
def change_password(
    payload: ChangePasswordRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Self-service password change for any logged-in role (Admin/Teacher/
    Student). Requires the current password. On success, every OTHER
    active refresh token for this account is revoked, so any other signed-in
    session is forced to log in again with the new password.
    """
    if not verify_password(payload.current_password, user.password_hash):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Current password is incorrect.")

    if len(payload.new_password) < 6:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST,
                             detail="New password must be at least 6 characters.")

    user.password_hash = hash_password(payload.new_password)
    user.must_change_password = False

    db.query(RefreshToken).filter(RefreshToken.user_id == user.id, RefreshToken.revoked == 0).update({"revoked": 1})
    db.add(AuditLog(actor_user_id=user.id, action="PASSWORD_CHANGED", details={"username": user.username}))
    db.commit()

    return {"detail": "Password updated. Please sign in again on your other devices."}
