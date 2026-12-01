from datetime import datetime
from typing import List, Optional
from pydantic import BaseModel, EmailStr, Field


class ProfileOut(BaseModel):
    user_id: int
    name: str
    email: EmailStr
    age: Optional[int] = None
    fashion_preferences: Optional[str] = None
    favourite_colours: List[str] = Field(default_factory=list)
    preferred_styles: List[str] = Field(default_factory=list)
    preferred_occasions: List[str] = Field(default_factory=list)
    budget: Optional[float] = None
    default_location: str = "Paris"
    updated_at: datetime


class ProfileUpdateRequest(BaseModel):
    name: Optional[str] = Field(default=None, min_length=2, max_length=120)
    age: Optional[int] = Field(default=None, ge=13, le=120)
    fashion_preferences: Optional[str] = Field(default=None, max_length=500)
    favourite_colours: Optional[List[str]] = None
    preferred_styles: Optional[List[str]] = None
    preferred_occasions: Optional[List[str]] = None
    budget: Optional[float] = Field(default=None, ge=0, le=1_000_000)
    default_location: Optional[str] = Field(default=None, min_length=2, max_length=120)
