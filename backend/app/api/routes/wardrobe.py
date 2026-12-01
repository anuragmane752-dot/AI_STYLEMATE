from datetime import datetime, timezone
import json
from pathlib import Path
from typing import List, Optional
from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile, status
from sqlalchemy.orm import Session
from app.api.deps import get_current_user
from app.core.database import get_db
from app.models.user import Users
from app.models.wardrobe import WardrobeItems
from app.schemas.wardrobe import (
    CLOTHING_CATEGORIES,
    WardrobeAuditResponse,
    WardrobeItemOut,
    WardrobeItemUpdateRequest,
    WardrobeUploadAnalysis,
    WardrobeUploadResponse,
)
from app.services.classifier_service import analyze_clothing_image
from app.services.file_service import delete_uploaded_file, save_secure_upload

router = APIRouter(prefix="/api/wardrobe", tags=["Wardrobe"])


def _parse_occasion_tags(raw: Optional[str]) -> List[str]:
    if not raw:
        return ["Casual"]
    raw_stripped = raw.strip()
    if raw_stripped.startswith("["):
        try:
            parsed = json.loads(raw_stripped)
            if isinstance(parsed, list):
                return [str(x).strip() for x in parsed if str(x).strip()]
        except json.JSONDecodeError:
            pass
    return [tok.strip() for tok in raw_stripped.split(",") if tok.strip()]


def _get_owned_item(db: Session, user_id: int, item_id: int) -> WardrobeItems:
    item = (
        db.query(WardrobeItems)
        .filter(WardrobeItems.id == item_id, WardrobeItems.user_id == user_id)
        .first()
    )
    if not item:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Wardrobe item not found.",
        )
    return item


@router.post("/upload", response_model=WardrobeUploadResponse, status_code=status.HTTP_201_CREATED)
async def upload_wardrobe_item(
    file: UploadFile = File(...),
    name: Optional[str] = Form(default=None),
    category: Optional[str] = Form(default=None),
    pattern: Optional[str] = Form(default=None),
    season: Optional[str] = Form(default=None),
    style: str = Form(default="smart casual"),
    occasion_tags: Optional[str] = Form(default=None),
    price: Optional[float] = Form(default=None),
    current_user: Users = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if category and category not in CLOTHING_CATEGORIES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid category '{category}'. Allowed: {', '.join(CLOTHING_CATEGORIES)}.",
        )
    if price is not None and price < 0:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Price cannot be negative.")

    saved_path, relative_url = await save_secure_upload(file, current_user.id)
    try:
        analysis = analyze_clothing_image(
            image_path=saved_path,
            original_filename=file.filename or "",
            user_category=category,
        )
    except Exception:
        delete_uploaded_file(relative_url)
        raise

    resolved_category = category or analysis["detected_category"]
    resolved_name = (name or Path(file.filename or resolved_category).stem.replace("_", " ").replace("-", " ")).strip().title()
    if not resolved_name:
        resolved_name = f"{analysis['dominant_colour'].title()} {resolved_category}"

    item = WardrobeItems(
        user_id=current_user.id,
        name=resolved_name[:150],
        image_path=relative_url,
        category=resolved_category,
        colour=analysis["dominant_colour"],
        dominant_colours=analysis["dominant_colours"],
        pattern=pattern or analysis["pattern"],
        season=season or analysis["season"],
        style=style.strip().lower(),
        occasion_tags=_parse_occasion_tags(occasion_tags),
        attributes=analysis["attributes"],
        price=price,
        is_available=True,
        usage_count=0,
        classification_confidence=analysis["confidence"],
    )
    db.add(item)
    db.commit()
    db.refresh(item)

    return WardrobeUploadResponse(
        item=WardrobeItemOut.model_validate(item),
        analysis=WardrobeUploadAnalysis(**analysis),
    )


@router.get("", response_model=List[WardrobeItemOut])
def list_wardrobe_items(
    category: Optional[str] = Query(default=None),
    colour: Optional[str] = Query(default=None),
    season: Optional[str] = Query(default=None),
    style: Optional[str] = Query(default=None),
    available_only: Optional[bool] = Query(default=None),
    search: Optional[str] = Query(default=None),
    current_user: Users = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    query = db.query(WardrobeItems).filter(WardrobeItems.user_id == current_user.id)
    if category:
        query = query.filter(WardrobeItems.category == category)
    if colour:
        query = query.filter(WardrobeItems.colour.ilike(f"%{colour.strip()}%"))
    if season:
        query = query.filter(WardrobeItems.season.ilike(f"%{season.strip()}%"))
    if style:
        query = query.filter(WardrobeItems.style.ilike(f"%{style.strip()}%"))
    if available_only is not None:
        query = query.filter(WardrobeItems.is_available.is_(available_only))
    if search:
        term = f"%{search.strip()}%"
        query = query.filter(
            (WardrobeItems.name.ilike(term))
            | (WardrobeItems.colour.ilike(term))
            | (WardrobeItems.pattern.ilike(term))
            | (WardrobeItems.category.ilike(term))
        )
    return query.order_by(WardrobeItems.created_at.desc()).all()


@router.get("/audit", response_model=WardrobeAuditResponse)
def audit_wardrobe_usage(
    current_user: Users = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    items = db.query(WardrobeItems).filter(WardrobeItems.user_id == current_user.id).all()
    available = [i for i in items if i.is_available]
    underused = [i for i in available if i.usage_count <= 2]
    note = (
        f"Found {len(underused)} underused garment(s) ready for fresh combinations."
        if underused
        else "All available garments are actively rotating in your wardrobe."
    )
    return WardrobeAuditResponse(
        total_items=len(items),
        available_items=len(available),
        underused_items=[WardrobeItemOut.model_validate(i) for i in underused],
        suggested_combinations_note=note,
    )


@router.get("/{item_id}", response_model=WardrobeItemOut)
def get_wardrobe_item(
    item_id: int,
    current_user: Users = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return _get_owned_item(db, current_user.id, item_id)


@router.put("/{item_id}", response_model=WardrobeItemOut)
def update_wardrobe_item(
    item_id: int,
    payload: WardrobeItemUpdateRequest,
    current_user: Users = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    item = _get_owned_item(db, current_user.id, item_id)

    if payload.name is not None:
        item.name = payload.name.strip()
    if payload.category is not None:
        item.category = payload.category
    if payload.colour is not None:
        item.colour = payload.colour.strip().lower()
    if payload.pattern is not None:
        item.pattern = payload.pattern.strip().lower()
    if payload.season is not None:
        item.season = payload.season.strip().lower()
    if payload.style is not None:
        item.style = payload.style.strip().lower()
    if payload.occasion_tags is not None:
        item.occasion_tags = payload.occasion_tags
    if payload.price is not None:
        item.price = payload.price
    if payload.is_available is not None:
        item.is_available = payload.is_available
    if payload.increment_usage:
        item.usage_count += 1
        item.last_worn_at = datetime.now(timezone.utc)

    db.commit()
    db.refresh(item)
    return item


@router.delete("/{item_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_wardrobe_item(
    item_id: int,
    current_user: Users = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    item = _get_owned_item(db, current_user.id, item_id)
    img_url = item.image_path
    db.delete(item)
    db.commit()
    delete_uploaded_file(img_url)
    return None
