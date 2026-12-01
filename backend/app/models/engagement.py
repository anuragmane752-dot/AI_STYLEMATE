from datetime import date, datetime, timezone
from typing import Optional
from sqlalchemy import CheckConstraint, Date, DateTime, Float, ForeignKey, Integer, JSON, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.core.database import Base


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


class Favourites(Base):
    __tablename__ = "favourites"
    __table_args__ = (UniqueConstraint("user_id", "outfit_id", name="uq_user_favourite_outfit"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(Integer, ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False)
    outfit_id: Mapped[int] = mapped_column(Integer, ForeignKey("outfits.id", ondelete="CASCADE"), index=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)

    user: Mapped["Users"] = relationship("Users", back_populates="favourites")
    outfit: Mapped["Outfits"] = relationship("Outfits", back_populates="favourites")


class Feedback(Base):
    __tablename__ = "feedback"
    __table_args__ = (
        CheckConstraint("rating IN (-1, 1) OR (rating >= 1 AND rating <= 5)", name="ck_feedback_rating"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(Integer, ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False)
    outfit_id: Mapped[int] = mapped_column(Integer, ForeignKey("outfits.id", ondelete="CASCADE"), index=True, nullable=False)
    liked: Mapped[bool] = mapped_column(nullable=False)
    rating: Mapped[int] = mapped_column(Integer, default=1, nullable=False)
    comment: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)

    user: Mapped["Users"] = relationship("Users", back_populates="feedback_entries")
    outfit: Mapped["Outfits"] = relationship("Outfits", back_populates="feedback_entries")


class WeeklyPlans(Base):
    __tablename__ = "weekly_plans"
    __table_args__ = (UniqueConstraint("user_id", "plan_date", name="uq_user_plan_date"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(Integer, ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False)
    outfit_id: Mapped[int] = mapped_column(Integer, ForeignKey("outfits.id", ondelete="CASCADE"), index=True, nullable=False)
    plan_date: Mapped[date] = mapped_column(Date, index=True, nullable=False)
    day_name: Mapped[str] = mapped_column(String(20), nullable=False)
    occasion: Mapped[str] = mapped_column(String(50), nullable=False)
    notes: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, onupdate=utc_now, nullable=False)

    user: Mapped["Users"] = relationship("Users", back_populates="weekly_plans")
    outfit: Mapped["Outfits"] = relationship("Outfits", back_populates="weekly_plans")


class WeatherCache(Base):
    __tablename__ = "weather_cache"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    location_key: Mapped[str] = mapped_column(String(120), unique=True, index=True, nullable=False)
    location_display: Mapped[str] = mapped_column(String(120), nullable=False)
    temperature_c: Mapped[float] = mapped_column(Float, nullable=False)
    condition: Mapped[str] = mapped_column(String(80), nullable=False)
    is_rain: Mapped[bool] = mapped_column(default=False, nullable=False)
    humidity: Mapped[int] = mapped_column(Integer, default=50, nullable=False)
    wind_kmh: Mapped[float] = mapped_column(Float, default=10.0, nullable=False)
    raw_payload: Mapped[dict] = mapped_column(JSON, default=dict, nullable=False)
    source: Mapped[str] = mapped_column(String(40), default="fallback", nullable=False)
    fetched_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)
