from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from app.api.deps import get_current_user
from app.core.database import get_db
from app.models.user import UserPreferences, Users
from app.schemas.profile import ProfileOut, ProfileUpdateRequest

router = APIRouter(prefix="/api/profile", tags=["Profile"])


def _ensure_preferences(db: Session, user: Users) -> UserPreferences:
    prefs = db.query(UserPreferences).filter(UserPreferences.user_id == user.id).first()
    if not prefs:
        prefs = UserPreferences(user_id=user.id)
        db.add(prefs)
        db.commit()
        db.refresh(prefs)
    return prefs


def _to_profile_out(user: Users, prefs: UserPreferences) -> ProfileOut:
    return ProfileOut(
        user_id=user.id,
        name=user.name,
        email=user.email,
        age=user.age,
        fashion_preferences=prefs.fashion_preferences,
        favourite_colours=prefs.favourite_colours or [],
        preferred_styles=prefs.preferred_styles or [],
        preferred_occasions=prefs.preferred_occasions or [],
        budget=prefs.budget,
        default_location=prefs.default_location,
        updated_at=prefs.updated_at,
    )


@router.get("", response_model=ProfileOut)
def get_profile(
    current_user: Users = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    prefs = _ensure_preferences(db, current_user)
    return _to_profile_out(current_user, prefs)


@router.put("", response_model=ProfileOut)
def update_profile(
    payload: ProfileUpdateRequest,
    current_user: Users = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    prefs = _ensure_preferences(db, current_user)

    if payload.name is not None:
        current_user.name = payload.name.strip()
    if payload.age is not None:
        current_user.age = payload.age
    if payload.fashion_preferences is not None:
        prefs.fashion_preferences = payload.fashion_preferences
    if payload.favourite_colours is not None:
        prefs.favourite_colours = [c.strip().lower() for c in payload.favourite_colours if c.strip()]
    if payload.preferred_styles is not None:
        prefs.preferred_styles = [s.strip().lower() for s in payload.preferred_styles if s.strip()]
    if payload.preferred_occasions is not None:
        prefs.preferred_occasions = [o.strip() for o in payload.preferred_occasions if o.strip()]
    if payload.budget is not None:
        prefs.budget = payload.budget
    if payload.default_location is not None:
        prefs.default_location = payload.default_location.strip()

    db.commit()
    db.refresh(current_user)
    db.refresh(prefs)
    return _to_profile_out(current_user, prefs)
