from typing import List, Optional
from pydantic import BaseModel, Field
from app.schemas.recommendation import OutfitRecommendationOut


class ChatRequest(BaseModel):
    message: str = Field(..., min_length=2, max_length=1000)
    location: Optional[str] = Field(default=None, min_length=2, max_length=120)


class ChatResponse(BaseModel):
    reply: str
    detected_intent: dict
    suggested_outfit: Optional[OutfitRecommendationOut] = None
    referenced_item_ids: List[int] = Field(default_factory=list)
    weather_context: str
