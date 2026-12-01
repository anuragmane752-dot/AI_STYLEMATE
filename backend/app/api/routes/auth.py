from typing import Tuple
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from app.api.deps import get_current_user, get_current_user_and_jti
from app.core.config import settings
from app.core.database import get_db
from app.core.security import create_access_token, hash_password, verify_password
from app.models.user import RevokedToken, UserPreferences, Users
from app.schemas.auth import (
    LogoutResponse,
    TokenResponse,
    UserLoginRequest,
    UserOut,
    UserRegisterRequest,
)

router = APIRouter(prefix="/api/auth", tags=["Authentication"])


@router.post("/register", response_model=UserOut, status_code=status.HTTP_201_CREATED)
def register_user(payload: UserRegisterRequest, db: Session = Depends(get_db)):
    existing = db.query(Users).filter(Users.email == payload.email.lower()).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email address already exists.",
        )

    user = Users(
        name=payload.name.strip(),
        email=payload.email.lower(),
        hashed_password=hash_password(payload.password),
        age=payload.age,
    )
    db.add(user)
    db.flush()

    prefs = UserPreferences(
        user_id=user.id,
        fashion_preferences="Clean tailored silhouettes",
        favourite_colours=["navy", "white", "beige"],
        preferred_styles=["minimalist", "smart casual"],
        preferred_occasions=["Casual", "Office"],
        budget=5000.0,
        default_location="Paris",
    )
    db.add(prefs)
    db.commit()
    db.refresh(user)
    return user


@router.post("/login", response_model=TokenResponse)
def login_user(payload: UserLoginRequest, db: Session = Depends(get_db)):
    user = db.query(Users).filter(Users.email == payload.email.lower()).first()
    if not user or not verify_password(payload.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    if not user.is_active:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="User account is inactive.")

    token = create_access_token(user.id)
    return TokenResponse(
        access_token=token,
        token_type="bearer",
        expires_in_minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES,
    )


@router.post("/logout", response_model=LogoutResponse)
def logout_user(
    auth_info: Tuple[Users, str] = Depends(get_current_user_and_jti),
    db: Session = Depends(get_db),
):
    _, jti = auth_info
    if not db.query(RevokedToken).filter(RevokedToken.jti == jti).first():
        db.add(RevokedToken(jti=jti))
        db.commit()
    return LogoutResponse(message="Successfully logged out and revoked token.")


@router.get("/me", response_model=UserOut)
def get_me(current_user: Users = Depends(get_current_user)):
    return current_user
