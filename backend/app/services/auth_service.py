import time
from threading import Lock

from sqlalchemy.orm import Session

from app.core.logging import get_logger
from app.core.security import hash_password, verify_password, create_access_token
from app.models.user import User
from app.schemas.user import UserRegister

logger = get_logger(__name__)


class AuthError(Exception):
    pass


def register_user(db: Session, payload: UserRegister) -> User:
    existing = db.query(User).filter(User.email == payload.email).first()
    if existing:
        raise AuthError("An account with this email already exists")

    user = User(
        full_name=payload.full_name,
        email=payload.email,
        hashed_password=hash_password(payload.password),
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    logger.info("Registered new user %s", user.email)
    return user


LOGIN_MAX_FAILURES = 5
LOGIN_WINDOW_SECONDS = 15 * 60
# shortcut: failures are kept in this process's memory, so the limit is per worker and resets on restart;
# move it to the database or Redis if the API ever runs more than one worker.
_failed_logins: dict[str, list[float]] = {}
_failed_logins_lock = Lock()


def login_retry_after(email: str) -> int:
    """Seconds until this email may try to sign in again; 0 if it may now."""
    now = time.monotonic()
    with _failed_logins_lock:
        recent = [t for t in _failed_logins.get(email.lower(), []) if now - t < LOGIN_WINDOW_SECONDS]
        _failed_logins[email.lower()] = recent
        if len(recent) < LOGIN_MAX_FAILURES:
            return 0
        return int(LOGIN_WINDOW_SECONDS - (now - recent[0])) + 1


def record_login_result(email: str, succeeded: bool) -> None:
    with _failed_logins_lock:
        if succeeded:
            _failed_logins.pop(email.lower(), None)
        else:
            _failed_logins.setdefault(email.lower(), []).append(time.monotonic())


def authenticate_user(db: Session, email: str, password: str) -> User:
    user = db.query(User).filter(User.email == email).first()
    if not user or not verify_password(password, user.hashed_password):
        raise AuthError("Invalid email or password")
    if not user.is_active:
        raise AuthError("Account is deactivated")
    return user


def change_password(db: Session, user: User, current_password: str, new_password: str) -> None:
    if not verify_password(current_password, user.hashed_password):
        raise AuthError("Current password is incorrect")
    user.hashed_password = hash_password(new_password)
    db.commit()


def issue_token(user: User) -> str:
    return create_access_token(subject=str(user.id))
