from typing import Optional
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from app.api.deps import get_current_user
from app.core.database import get_db
from app.models.user import UserPreferences, Users
from app.schemas.weather import WeatherOut
from app.services.weather_service import get_weather_for_location

router = APIRouter(prefix="/api/weather", tags=["Weather"])


@router.get("", response_model=WeatherOut)
def read_weather(
    location: Optional[str] = Query(default=None, min_length=2, max_length=120),
    current_user: Users = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    prefs = db.query(UserPreferences).filter(UserPreferences.user_id == current_user.id).first()
    target_location = location or (prefs.default_location if prefs else "Paris")
    data = get_weather_for_location(db, target_location)
    return WeatherOut(**data)
