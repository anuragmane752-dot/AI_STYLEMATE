from datetime import date, datetime
from typing import List, Optional
from pydantic import BaseModel, Field
from app.schemas.recommendation import OccasionType, OutfitRecommendationOut


class FavouriteOut(BaseModel):
    favourite_id: int
    outfit_id: int
    created_at: datetime
    outfit: OutfitRecommendationOut


class FeedbackCreateRequest(BaseModel):
    outfit_id: int = Field(..., ge=1)
    liked: bool
    rating: int = Field(default=5, ge=-1, le=5)
    comment: Optional[str] = Field(default=None, max_length=500)


class FeedbackOut(BaseModel):
    id: int
    user_id: int
    outfit_id: int
    liked: bool
    rating: int
    comment: Optional[str] = None
    created_at: datetime

    model_config = {"from_attributes": True}


class WeeklyPlanGenerateRequest(BaseModel):
    start_date: Optional[date] = None
    location: Optional[str] = Field(default=None, min_length=2, max_length=120)
    occasions_by_day: Optional[List[OccasionType]] = Field(
        default=None,
        description="Optional list of up to 7 occasions for each day of the week",
    )


class WeeklyPlanUpdateRequest(BaseModel):
    outfit_id: Optional[int] = Field(default=None, ge=1)
    occasion: Optional[OccasionType] = None
    notes: Optional[str] = Field(default=None, max_length=255)


class WeeklyPlanEntryOut(BaseModel):
    plan_id: int
    plan_date: date
    day_name: str
    occasion: str
    notes: Optional[str] = None
    outfit: OutfitRecommendationOut
