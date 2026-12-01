from datetime import datetime
from typing import Dict, List, Literal, Optional
from pydantic import BaseModel, Field


OCCASIONS = (
    "College",
    "Office",
    "Interview",
    "Wedding",
    "Party",
    "Travel",
    "Casual",
    "Festivals",
)

OccasionType = Literal[
    "College",
    "Office",
    "Interview",
    "Wedding",
    "Party",
    "Travel",
    "Casual",
    "Festivals",
]


class RecommendationGenerateRequest(BaseModel):
    occasion: OccasionType = "Casual"
    location: Optional[str] = Field(default=None, min_length=2, max_length=120)
    style_override: Optional[str] = Field(default=None, max_length=50)
    style: Optional[str] = Field(default=None, max_length=50)
    weather_condition: Optional[str] = Field(default=None, max_length=80)
    temperature_c: Optional[float] = Field(default=None, ge=-40, le=60)
    is_rain: Optional[bool] = None
    max_budget: Optional[float] = Field(default=None, ge=0, le=1_000_000)
    include_item_id: Optional[int] = Field(default=None, ge=1)
    weights: Optional[Dict[str, float]] = None


class OutfitClothingItemOut(BaseModel):
    id: int
    name: str
    category: str
    colour: str
    pattern: str
    season: str
    style: str
    image_path: str
    role: str
    price: Optional[float] = None


class OutfitRecommendationOut(BaseModel):
    outfit_id: int
    title: str
    occasion: str
    weather_condition: str
    temperature_c: Optional[float] = None
    selected_clothing_item_ids: List[int]
    clothing_images: List[str]
    items: List[OutfitClothingItemOut]
    compatibility_score: float = Field(..., ge=0, le=100)
    score_breakdown: Dict[str, float]
    reason: str
    colour_compatibility: Optional[str] = None
    occasion_suitability: str
    weather_suitability: str
    estimated_total_price: float
    created_at: datetime


class RecommendationGenerateResponse(BaseModel):
    occasion: str
    location: str
    weather_summary: str
    recommendations: List[OutfitRecommendationOut]


class OutfitHistoryEntryOut(BaseModel):
    history_id: int
    outfit_id: int
    title: str
    occasion: str
    location: Optional[str] = None
    compatibility_score: float
    worn_confirmed: bool
    recommended_at: datetime
    clothing_images: List[str]
