from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session
from app.api.deps import get_current_user
from app.core.database import get_db
from app.models.engagement import Feedback
from app.models.user import Users
from app.schemas.engagement import FeedbackCreateRequest, FeedbackOut
from app.services.recommendation_service import get_outfit_for_user

router = APIRouter(prefix="/api/feedback", tags=["Feedback"])


@router.post("", response_model=FeedbackOut, status_code=status.HTTP_201_CREATED)
def submit_feedback(
    payload: FeedbackCreateRequest,
    current_user: Users = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    outfit = get_outfit_for_user(db, current_user.id, payload.outfit_id)
    rating_val = payload.rating if payload.rating != 0 else (5 if payload.liked else 1)
    entry = Feedback(
        user_id=current_user.id,
        outfit_id=outfit.id,
        liked=payload.liked,
        rating=rating_val,
        comment=payload.comment.strip() if payload.comment else None,
    )
    db.add(entry)
    db.commit()
    db.refresh(entry)
    return entry
