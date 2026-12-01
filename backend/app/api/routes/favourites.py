from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session, joinedload
from app.api.deps import get_current_user
from app.core.database import get_db
from app.models.engagement import Favourites
from app.models.outfit import OutfitItems, Outfits
from app.models.user import Users
from app.schemas.engagement import FavouriteOut
from app.schemas.recommendation import OutfitRecommendationOut
from app.services.recommendation_service import get_outfit_for_user, serialize_outfit

router = APIRouter(prefix="/api/favourites", tags=["Favourites"])


@router.post("/{outfit_id}", response_model=FavouriteOut, status_code=status.HTTP_201_CREATED)
def add_favourite(
    outfit_id: int,
    current_user: Users = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    outfit = get_outfit_for_user(db, current_user.id, outfit_id)
    existing = (
        db.query(Favourites)
        .filter(Favourites.user_id == current_user.id, Favourites.outfit_id == outfit_id)
        .first()
    )
    if existing:
        return FavouriteOut(
            favourite_id=existing.id,
            outfit_id=existing.outfit_id,
            created_at=existing.created_at,
            outfit=OutfitRecommendationOut(**serialize_outfit(outfit)),
        )

    fav = Favourites(user_id=current_user.id, outfit_id=outfit.id)
    db.add(fav)
    db.commit()
    db.refresh(fav)
    return FavouriteOut(
        favourite_id=fav.id,
        outfit_id=fav.outfit_id,
        created_at=fav.created_at,
        outfit=OutfitRecommendationOut(**serialize_outfit(outfit)),
    )


@router.get("", response_model=List[FavouriteOut])
def list_favourites(
    current_user: Users = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    favs = (
        db.query(Favourites)
        .options(
            joinedload(Favourites.outfit)
            .joinedload(Outfits.items)
            .joinedload(OutfitItems.wardrobe_item)
        )
        .filter(Favourites.user_id == current_user.id)
        .order_by(Favourites.created_at.desc())
        .all()
    )
    return [
        FavouriteOut(
            favourite_id=fav.id,
            outfit_id=fav.outfit_id,
            created_at=fav.created_at,
            outfit=OutfitRecommendationOut(**serialize_outfit(fav.outfit)),
        )
        for fav in favs
        if fav.outfit is not None
    ]


@router.delete("/{outfit_id}", status_code=status.HTTP_204_NO_CONTENT)
def remove_favourite(
    outfit_id: int,
    current_user: Users = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    fav = (
        db.query(Favourites)
        .filter(Favourites.user_id == current_user.id, Favourites.outfit_id == outfit_id)
        .first()
    )
    if not fav:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Favourite outfit not found.")
    db.delete(fav)
    db.commit()
    return None
