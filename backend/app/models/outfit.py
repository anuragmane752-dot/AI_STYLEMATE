from datetime import datetime, timezone
from typing import Optional
from sqlalchemy import DateTime, Float, ForeignKey, Integer, JSON, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.core.database import Base


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


class Outfits(Base):
    __tablename__ = "outfits"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(Integer, ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False)
    title: Mapped[str] = mapped_column(String(160), nullable=False)
    occasion: Mapped[str] = mapped_column(String(50), index=True, nullable=False)
    weather_condition: Mapped[str] = mapped_column(String(100), nullable=False)
    temperature_c: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    compatibility_score: Mapped[float] = mapped_column(Float, nullable=False)
    score_breakdown: Mapped[dict] = mapped_column(JSON, default=dict, nullable=False)
    reason: Mapped[str] = mapped_column(Text, nullable=False)
    occasion_suitability: Mapped[str] = mapped_column(String(255), nullable=False)
    weather_suitability: Mapped[str] = mapped_column(String(255), nullable=False)
    estimated_total_price: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)

    user: Mapped["Users"] = relationship("Users", back_populates="outfits")
    items: Mapped[list["OutfitItems"]] = relationship(
        "OutfitItems", back_populates="outfit", cascade="all, delete-orphan"
    )
    history_entries: Mapped[list["OutfitHistory"]] = relationship(
        "OutfitHistory", back_populates="outfit", cascade="all, delete-orphan"
    )
    favourites: Mapped[list["Favourites"]] = relationship(
        "Favourites", back_populates="outfit", cascade="all, delete-orphan"
    )
    feedback_entries: Mapped[list["Feedback"]] = relationship(
        "Feedback", back_populates="outfit", cascade="all, delete-orphan"
    )
    weekly_plans: Mapped[list["WeeklyPlans"]] = relationship(
        "WeeklyPlans", back_populates="outfit", cascade="all, delete-orphan"
    )


class OutfitItems(Base):
    __tablename__ = "outfit_items"
    __table_args__ = (UniqueConstraint("outfit_id", "wardrobe_item_id", name="uq_outfit_wardrobe_item"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    outfit_id: Mapped[int] = mapped_column(Integer, ForeignKey("outfits.id", ondelete="CASCADE"), index=True, nullable=False)
    wardrobe_item_id: Mapped[int] = mapped_column(Integer, ForeignKey("wardrobe_items.id", ondelete="CASCADE"), index=True, nullable=False)
    role: Mapped[str] = mapped_column(String(50), nullable=False)

    outfit: Mapped["Outfits"] = relationship("Outfits", back_populates="items")
    wardrobe_item: Mapped["WardrobeItems"] = relationship("WardrobeItems", back_populates="outfit_links")


class OutfitHistory(Base):
    __tablename__ = "outfit_history"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(Integer, ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False)
    outfit_id: Mapped[int] = mapped_column(Integer, ForeignKey("outfits.id", ondelete="CASCADE"), index=True, nullable=False)
    location: Mapped[Optional[str]] = mapped_column(String(120), nullable=True)
    occasion: Mapped[str] = mapped_column(String(50), nullable=False)
    worn_confirmed: Mapped[bool] = mapped_column(default=False, nullable=False)
    recommended_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)

    outfit: Mapped["Outfits"] = relationship("Outfits", back_populates="history_entries")
