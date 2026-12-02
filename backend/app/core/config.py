from pathlib import Path
from typing import List
from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


BASE_DIR = Path(__file__).resolve().parent.parent.parent


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=str(BASE_DIR / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    APP_NAME: str = "AI StyleMate API"
    APP_ENV: str = "development"
    DEBUG: bool = False

    SECRET_KEY: str = Field(..., min_length=16, description="JWT signing key loaded from environment")
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 1440

    DATABASE_URL: str = "sqlite:///./ai_stylemate.db"
    CORS_ORIGINS: str = "http://localhost:3000,http://localhost:5173,http://localhost:4173,https://ai-stylemate-frontend.onrender.com"

    UPLOAD_DIR: str = "uploads"
    MAX_UPLOAD_SIZE_MB: int = 5

    OPENWEATHER_API_KEY: str = ""
    WEATHER_CACHE_TTL_MINUTES: int = 30

    VISION_API_URL: str = ""
    VISION_API_KEY: str = ""

    SEED_DEMO_DATA: bool = True

    @field_validator("SECRET_KEY")
    @classmethod
    def validate_secret_key(cls, value: str) -> str:
        if not value or value.startswith("replace-with-"):
            raise ValueError("SECRET_KEY environment variable must be set to a secure non-placeholder value.")
        return value

    @property
    def cors_origins_list(self) -> List[str]:
        return [origin.strip() for origin in self.CORS_ORIGINS.split(",") if origin.strip()]

    @property
    def upload_path(self) -> Path:
        p = Path(self.UPLOAD_DIR)
        if not p.is_absolute():
            p = BASE_DIR / p
        p.mkdir(parents=True, exist_ok=True)
        return p

    @property
    def max_upload_bytes(self) -> int:
        return self.MAX_UPLOAD_SIZE_MB * 1024 * 1024


settings = Settings()
git remote set-url origin https://github.com/YOUR-USERNAME/AI-StyleMate.git