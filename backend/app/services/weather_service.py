from datetime import datetime, timedelta, timezone
from typing import Any, Dict, Tuple
import httpx
from sqlalchemy.orm import Session
from app.core.config import settings
from app.models.engagement import WeatherCache

# Deterministic seasonal fallback profiles when live APIs are unreachable
CITY_FALLBACK_WEATHER: Dict[str, Tuple[float, str, bool, int, float]] = {
    "paris": (19.0, "Mild & Breezy", False, 48, 9.0),
    "london": (14.0, "Light Rain", True, 78, 16.0),
    "milan": (21.0, "Clear & Sunny", False, 45, 7.0),
    "new york": (17.0, "Partly Cloudy", False, 55, 12.0),
    "mumbai": (30.0, "Warm & Humid", False, 74, 14.0),
    "delhi": (27.0, "Clear Sky", False, 42, 8.0),
    "bangalore": (24.0, "Pleasant Breeze", False, 60, 11.0),
    "tokyo": (18.0, "Scattered Clouds", False, 58, 10.0),
}

WMO_CODE_LABELS = {
    0: ("Clear Sky", False),
    1: ("Mainly Clear", False),
    2: ("Partly Cloudy", False),
    3: ("Overcast", False),
    45: ("Foggy", False),
    51: ("Light Drizzle", True),
    61: ("Light Rain", True),
    63: ("Moderate Rain", True),
    65: ("Heavy Rain", True),
    80: ("Rain Showers", True),
    95: ("Thunderstorm", True),
}


def build_clothing_advice(temp_c: float, is_rain: bool, wind_kmh: float) -> str:
    parts = []
    if is_rain:
        parts.append("Water-resistant outerwear and closed-toe shoes recommended.")
    if temp_c < 14:
        parts.append("Layer with a jacket or knitwear for warmth.")
    elif temp_c <= 22:
        parts.append("Ideal for breathable shirts paired with optional light layers.")
    else:
        parts.append("Opt for lightweight cotton, linen, or airy silhouettes.")
    if wind_kmh >= 20:
        parts.append("Structured outer layers will handle brisk wind well.")
    return " ".join(parts)


def _fetch_openweather(location: str) -> Dict[str, Any] | None:
    if not settings.OPENWEATHER_API_KEY:
        return None
    try:
        resp = httpx.get(
            "https://api.openweathermap.org/data/2.5/weather",
            params={"q": location, "appid": settings.OPENWEATHER_API_KEY, "units": "metric"},
            timeout=5.0,
        )
        if resp.status_code != 200:
            return None
        data = resp.json()
        weather_desc = data["weather"][0]["description"].title()
        main_flag = data["weather"][0]["main"].lower()
        return {
            "location": data.get("name", location),
            "temperature_c": float(data["main"]["temp"]),
            "condition": weather_desc,
            "is_rain": any(tok in main_flag for tok in ("rain", "drizzle", "storm")),
            "humidity": int(data["main"].get("humidity", 50)),
            "wind_kmh": round(float(data.get("wind", {}).get("speed", 2.5)) * 3.6, 1),
            "raw_payload": data,
            "source": "openweathermap",
        }
    except Exception:
        return None


def _fetch_open_meteo(location: str) -> Dict[str, Any] | None:
    try:
        geo = httpx.get(
            "https://geocoding-api.open-meteo.com/v1/search",
            params={"name": location, "count": 1, "language": "en", "format": "json"},
            timeout=4.0,
        )
        if geo.status_code != 200:
            return None
        results = geo.json().get("results") or []
        if not results:
            return None
        place = results[0]
        forecast = httpx.get(
            "https://api.open-meteo.com/v1/forecast",
            params={
                "latitude": place["latitude"],
                "longitude": place["longitude"],
                "current": "temperature_2m,relative_humidity_2m,rain,weather_code,wind_speed_10m",
            },
            timeout=4.0,
        )
        if forecast.status_code != 200:
            return None
        cur = forecast.json().get("current", {})
        wmo = int(cur.get("weather_code", 1))
        condition, rain_from_code = WMO_CODE_LABELS.get(wmo, ("Mild & Partly Cloudy", False))
        is_rain = rain_from_code or float(cur.get("rain", 0.0)) > 0.0
        return {
            "location": place.get("name", location),
            "temperature_c": float(cur.get("temperature_2m", 20.0)),
            "condition": condition,
            "is_rain": is_rain,
            "humidity": int(cur.get("relative_humidity_2m", 52)),
            "wind_kmh": float(cur.get("wind_speed_10m", 10.0)),
            "raw_payload": cur,
            "source": "open-meteo",
        }
    except Exception:
        return None


def _fallback_weather(location: str) -> Dict[str, Any]:
    key = location.strip().lower()
    temp_c, condition, is_rain, humidity, wind = CITY_FALLBACK_WEATHER.get(
        key, (21.0, "Pleasant & Mild", False, 52, 10.0)
    )
    return {
        "location": location.strip().title() or "Paris",
        "temperature_c": temp_c,
        "condition": condition,
        "is_rain": is_rain,
        "humidity": humidity,
        "wind_kmh": wind,
        "raw_payload": {"fallback": True},
        "source": "fallback",
    }


def get_weather_for_location(db: Session, location: str, allow_network: bool = True) -> Dict[str, Any]:
    """Fetch cached weather or query Weather API with automatic offline fallback."""
    clean_loc = (location or "Paris").strip()
    loc_key = clean_loc.lower()
    now = datetime.now(timezone.utc)
    ttl = timedelta(minutes=settings.WEATHER_CACHE_TTL_MINUTES)

    cached = db.query(WeatherCache).filter(WeatherCache.location_key == loc_key).first()
    if cached:
        fetched_at = cached.fetched_at
        if fetched_at.tzinfo is None:
            fetched_at = fetched_at.replace(tzinfo=timezone.utc)
        if now - fetched_at <= ttl:
            return {
                "location": cached.location_display,
                "temperature_c": cached.temperature_c,
                "condition": cached.condition,
                "is_rain": cached.is_rain,
                "humidity": cached.humidity,
                "wind_kmh": cached.wind_kmh,
                "clothing_advice": build_clothing_advice(cached.temperature_c, cached.is_rain, cached.wind_kmh),
                "source": f"cache:{cached.source}",
                "is_fallback": cached.source == "fallback",
                "fetched_at": fetched_at,
            }

    live = None
    if allow_network:
        live = _fetch_openweather(clean_loc) or _fetch_open_meteo(clean_loc)
    weather_data = live or _fallback_weather(clean_loc)

    if cached:
        cached.location_display = weather_data["location"]
        cached.temperature_c = weather_data["temperature_c"]
        cached.condition = weather_data["condition"]
        cached.is_rain = weather_data["is_rain"]
        cached.humidity = weather_data["humidity"]
        cached.wind_kmh = weather_data["wind_kmh"]
        cached.raw_payload = weather_data["raw_payload"]
        cached.source = weather_data["source"]
        cached.fetched_at = now
    else:
        cached = WeatherCache(
            location_key=loc_key,
            location_display=weather_data["location"],
            temperature_c=weather_data["temperature_c"],
            condition=weather_data["condition"],
            is_rain=weather_data["is_rain"],
            humidity=weather_data["humidity"],
            wind_kmh=weather_data["wind_kmh"],
            raw_payload=weather_data["raw_payload"],
            source=weather_data["source"],
            fetched_at=now,
        )
        db.add(cached)
    db.commit()

    return {
        "location": weather_data["location"],
        "temperature_c": weather_data["temperature_c"],
        "condition": weather_data["condition"],
        "is_rain": weather_data["is_rain"],
        "humidity": weather_data["humidity"],
        "wind_kmh": weather_data["wind_kmh"],
        "clothing_advice": build_clothing_advice(
            weather_data["temperature_c"], weather_data["is_rain"], weather_data["wind_kmh"]
        ),
        "source": weather_data["source"],
        "is_fallback": weather_data["source"] == "fallback",
        "fetched_at": now,
    }
