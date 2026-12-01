from datetime import datetime
from typing import Any, Dict, List, Literal, Optional
from pydantic import BaseModel, Field


CLOTHING_CATEGORIES = (
    "T-shirt",
    "Shirt",
    "Jeans",
    "Trousers",
    "Shorts",
    "Jacket",
    "Hoodie",
    "Dress",
    "Skirt",
    "Shoes",
    "Accessories",
)

ClothingCategory = Literal[
    "T-shirt",
    "Shirt",
    "Jeans",
    "Trousers",
    "Shorts",
    "Jacket",
    "Hoodie",
    "Dress",
    "Skirt",
    "Shoes",
    "Accessories",
]


class WardrobeItemOut(BaseModel):
    id: int
    user_id: int
    name: str
    image_path: str
    category: str
    colour: str
    dominant_colours: List[str] = Field(default_factory=list)
    pattern: str
    season: str
    style: str
    occasion_tags: List[str] = Field(default_factory=list)
    attributes: Dict[str, Any] = Field(default_factory=dict)
    price: Optional[float] = None
    is_available: bool
    usage_count: int
    last_worn_at: Optional[datetime] = None
    classification_confidence: float
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class WardrobeItemUpdateRequest(BaseModel):
    name: Optional[str] = Field(default=None, min_length=1, max_length=150)
    category: Optional[ClothingCategory] = None
    colour: Optional[str] = Field(default=None, min_length=2, max_length=50)
    pattern: Optional[str] = Field(default=None, min_length=2, max_length=50)
    season: Optional[str] = Field(default=None, min_length=2, max_length=50)
    style: Optional[str] = Field(default=None, min_length=2, max_length=50)
    occasion_tags: Optional[List[str]] = None
    price: Optional[float] = Field(default=None, ge=0, le=1_000_000)
    is_available: Optional[bool] = None
    increment_usage: Optional[bool] = False


class WardrobeUploadAnalysis(BaseModel):
    detected_category: str
    confidence: float
    dominant_colour: str
    secondary_colour: Optional[str] = None
    dominant_colours: List[str]
    pattern: str
    season: str
    attributes: Dict[str, Any]
    classifier_source: str
    is_ai_model_prediction: bool = False


class WardrobeUploadResponse(BaseModel):
    item: WardrobeItemOut
    analysis: WardrobeUploadAnalysis


class WardrobeAuditResponse(BaseModel):
    total_items: int
    available_items: int
    underused_items: List[WardrobeItemOut]
    suggested_combinations_note: str
