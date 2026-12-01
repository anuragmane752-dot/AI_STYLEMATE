from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from app.api.deps import get_current_user
from app.core.database import get_db
from app.models.user import Users
from app.schemas.chat import ChatRequest, ChatResponse
from app.services.chatbot_service import handle_stylist_chat

router = APIRouter(prefix="/api/chat", tags=["AI Stylist Chatbot"])


@router.post("", response_model=ChatResponse)
def stylist_chat(
    payload: ChatRequest,
    current_user: Users = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    result = handle_stylist_chat(
        db=db,
        user_id=current_user.id,
        message=payload.message,
        location=payload.location,
    )
    return ChatResponse(**result)
