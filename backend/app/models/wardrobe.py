from datetime import datetime, timezone
from typing import Optional
from sqlalchemy import Boolean, DateTime, Float, ForeignKey, Integer, JSON, String
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.core.database import Base


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


class WardrobeItems(Base):
    __tablename__ = "wardrobe_items"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(Integer, ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False)
    name: Mapped[str] = mapped_column(String(150), nullable=False)
    image_path: Mapped[str] = mapped_column(String(500), nullable=False)
    category: Mapped[str] = mapped_column(String(50), index=True, nullable=False)
    colour: Mapped[str] = mapped_column(String(50), index=True, nullable=False)
    dominant_colours: Mapped[list[str]] = mapped_column(JSON, default=list, nullable=False)
    pattern: Mapped[str] = mapped_column(String(50), default="solid", nullable=False)
    season: Mapped[str] = mapped_column(String(50), default="all-season", nullable=False)
    style: Mapped[str] = mapped_column(String(50), default="casual", nullable=False)
    occasion_tags: Mapped[list[str]] = mapped_column(JSON, default=list, nullable=False)
    attributes: Mapped[dict] = mapped_column(JSON, default=dict, nullable=False)
    price: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    is_available: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    usage_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    last_worn_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    classification_confidence: Mapped[float] = mapped_column(Float, default=0.75, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, onupdate=utc_now, nullable=False)

    user: Mapped["Users"] = relationship("Users", back_populates="wardrobe_items")
    outfit_links: Mapped[list["OutfitItems"]] = relationship(
        "OutfitItems", back_populates="wardrobe_item", cascade="all, delete-orphan"
    )
