from typing import List
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session, joinedload
from app.api.deps import get_current_user
from app.core.database import get_db
from app.models.outfit import OutfitHistory, OutfitItems, Outfits
from app.models.user import Users
from app.schemas.recommendation import (
    OutfitHistoryEntryOut,
    OutfitRecommendationOut,
    RecommendationGenerateRequest,
    RecommendationGenerateResponse,
)
from app.services.recommendation_service import (
    generate_recommendations,
    get_outfit_for_user,
    serialize_outfit,
)

router = APIRouter(prefix="/api/recommendations", tags=["Recommendations"])


@router.post("/generate", response_model=RecommendationGenerateResponse)
def create_recommendations(
    payload: RecommendationGenerateRequest,
    current_user: Users = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    result = generate_recommendations(
        db=db,
        user_id=current_user.id,
        occasion=payload.occasion,
        location=payload.location,
        style_override=payload.style_override or payload.style,
        weather_condition=payload.weather_condition,
        temperature_c=payload.temperature_c,
        is_rain=payload.is_rain,
        max_budget=payload.max_budget,
        include_item_id=payload.include_item_id,
        weights=payload.weights,
        top_k=5,
        record_history=True,
    )
    return RecommendationGenerateResponse(**result)


@router.get("/history", response_model=List[OutfitHistoryEntryOut])
def get_recommendation_history(
    current_user: Users = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    rows = (
        db.query(OutfitHistory)
        .options(
            joinedload(OutfitHistory.outfit)
            .joinedload(Outfits.items)
            .joinedload(OutfitItems.wardrobe_item)
        )
        .filter(OutfitHistory.user_id == current_user.id)
        .order_by(OutfitHistory.recommended_at.desc())
        .limit(50)
        .all()
    )
    results = []
    for row in rows:
        if not row.outfit:
            continue
        imgs = [
            link.wardrobe_item.image_path
            for link in row.outfit.items
            if link.wardrobe_item is not None
        ]
        results.append(
            OutfitHistoryEntryOut(
                history_id=row.id,
                outfit_id=row.outfit_id,
                title=row.outfit.title,
                occasion=row.occasion,
                location=row.location,
                compatibility_score=row.outfit.compatibility_score,
                worn_confirmed=row.worn_confirmed,
                recommended_at=row.recommended_at,
                clothing_images=imgs,
            )
        )
    return results


@router.get("/{outfit_id}", response_model=OutfitRecommendationOut)
def get_outfit_detail(
    outfit_id: int,
    current_user: Users = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    outfit = get_outfit_for_user(db, current_user.id, outfit_id)
    return OutfitRecommendationOut(**serialize_outfit(outfit))
