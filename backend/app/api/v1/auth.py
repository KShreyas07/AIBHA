from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.database.session import get_db
from app.models.user import User
from app.schemas.user import PasswordChange, UserRegister, UserLogin, UserOut, Token
from app.services.auth_service import (
    register_user, authenticate_user, change_password, issue_token, AuthError, login_retry_after, record_login_result,
)

router = APIRouter()


@router.post("/register", response_model=Token, status_code=status.HTTP_201_CREATED)
def register(payload: UserRegister, db: Session = Depends(get_db)) -> Token:
    try:
        user = register_user(db, payload)
    except AuthError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
    token = issue_token(user)
    return Token(access_token=token, user=UserOut.model_validate(user))


@router.post("/login", response_model=Token)
def login(payload: UserLogin, db: Session = Depends(get_db)) -> Token:
    wait = login_retry_after(payload.email)
    if wait:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=f"Too many failed sign-in attempts. Try again in {-(-wait // 60)} minute(s).",
            headers={"Retry-After": str(wait)},
        )
    try:
        user = authenticate_user(db, payload.email, payload.password)
    except AuthError as exc:
        record_login_result(payload.email, succeeded=False)
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail=str(exc)) from exc
    record_login_result(payload.email, succeeded=True)
    token = issue_token(user)
    return Token(access_token=token, user=UserOut.model_validate(user))


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
def logout() -> None:
    # Stateless JWT: logout is handled client-side by discarding the token.
    return None


@router.post("/change-password", status_code=status.HTTP_204_NO_CONTENT)
def update_password(payload: PasswordChange, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)) -> None:
    try:
        change_password(db, current_user, payload.current_password, payload.new_password)
    except AuthError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc


@router.get("/me", response_model=UserOut)
def get_me(current_user: User = Depends(get_current_user)) -> UserOut:
    return UserOut.model_validate(current_user)
