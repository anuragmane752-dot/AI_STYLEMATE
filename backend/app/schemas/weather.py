from datetime import datetime
from typing import Optional
from pydantic import BaseModel


class WeatherOut(BaseModel):
    location: str
    temperature_c: float
    condition: str
    is_rain: bool
    humidity: int
    wind_kmh: float
    clothing_advice: str
    source: str
    is_fallback: bool = False
    fetched_at: Optional[datetime] = None
