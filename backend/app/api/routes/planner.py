from typing import List
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from app.api.deps import get_current_user
from app.core.database import get_db
from app.models.user import Users
from app.schemas.engagement import (
    WeeklyPlanEntryOut,
    WeeklyPlanGenerateRequest,
    WeeklyPlanUpdateRequest,
)
from app.services.planner_service import (
    generate_weekly_plan,
    get_weekly_plans,
    update_weekly_plan,
)

router = APIRouter(prefix="/api/planner", tags=["Weekly Planner"])


@router.post("/generate", response_model=List[WeeklyPlanEntryOut])
def create_weekly_plan(
    payload: WeeklyPlanGenerateRequest,
    current_user: Users = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return generate_weekly_plan(
        db=db,
        user_id=current_user.id,
        start_date=payload.start_date,
        location=payload.location,
        occasions_by_day=payload.occasions_by_day,
    )


@router.get("", response_model=List[WeeklyPlanEntryOut])
def read_weekly_plan(
    current_user: Users = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return get_weekly_plans(db, current_user.id)


@router.put("/{plan_id}", response_model=WeeklyPlanEntryOut)
def edit_weekly_plan(
    plan_id: int,
    payload: WeeklyPlanUpdateRequest,
    current_user: Users = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return update_weekly_plan(
        db=db,
        user_id=current_user.id,
        plan_id=plan_id,
        outfit_id=payload.outfit_id,
        occasion=payload.occasion,
        notes=payload.notes,
    )
