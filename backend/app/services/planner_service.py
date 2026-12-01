from datetime import date, timedelta
from typing import Dict, List, Optional
from fastapi import HTTPException, status
from sqlalchemy.orm import Session, joinedload
from app.models.engagement import WeeklyPlans
from app.models.outfit import OutfitItems, Outfits
from app.schemas.recommendation import OCCASIONS
from app.services.recommendation_service import generate_recommendations, get_outfit_for_user, serialize_outfit

DEFAULT_WEEK_OCCASIONS = ["Office", "Office", "Casual", "Office", "Party", "Travel", "Casual"]


def generate_weekly_plan(
    db: Session,
    user_id: int,
    start_date: Optional[date] = None,
    location: Optional[str] = None,
    occasions_by_day: Optional[List[str]] = None,
) -> List[Dict]:
    base_date = start_date or date.today()
    occasions = list(occasions_by_day or DEFAULT_WEEK_OCCASIONS)
    while len(occasions) < 7:
        occasions.append(DEFAULT_WEEK_OCCASIONS[len(occasions) % len(DEFAULT_WEEK_OCCASIONS)])
    occasions = occasions[:7]

    used_item_signatures = set()
    used_outfit_ids = set()
    created_plans: List[WeeklyPlans] = []

    # Cache pool of recommendations per occasion to minimize redundant queries while ensuring variety
    pool_by_occasion: Dict[str, List[Dict]] = {}

    for day_offset in range(7):
        plan_dt = base_date + timedelta(days=day_offset)
        occ = occasions[day_offset] if occasions[day_offset] in OCCASIONS else "Casual"

        if occ not in pool_by_occasion:
            # Generate up to 10 candidates so we have distinct non-repeating combinations for the week
            res = generate_recommendations(
                db=db,
                user_id=user_id,
                occasion=occ,
                location=location,
                top_k=10,
                record_history=False,
            )
            pool_by_occasion[occ] = res["recommendations"]

        candidates = pool_by_occasion[occ]
        if not candidates:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Not enough compatible wardrobe items to generate a weekly plan.",
            )
        chosen = None
        for cand in candidates:
            sig = tuple(sorted(cand["selected_clothing_item_ids"]))
            if cand["outfit_id"] not in used_outfit_ids and sig not in used_item_signatures:
                chosen = cand
                used_outfit_ids.add(cand["outfit_id"])
                used_item_signatures.add(sig)
                break

        # If small wardrobe forces reuse of some pieces, still avoid identical outfit_id
        if chosen is None:
            for cand in candidates:
                if cand["outfit_id"] not in used_outfit_ids:
                    chosen = cand
                    used_outfit_ids.add(cand["outfit_id"])
                    break
        if chosen is None:
            chosen = candidates[day_offset % len(candidates)]

        existing = (
            db.query(WeeklyPlans)
            .filter(WeeklyPlans.user_id == user_id, WeeklyPlans.plan_date == plan_dt)
            .first()
        )
        if existing:
            existing.outfit_id = chosen["outfit_id"]
            existing.day_name = plan_dt.strftime("%A")
            existing.occasion = occ
            existing.notes = f"AI curated for {occ}"
            plan_obj = existing
        else:
            plan_obj = WeeklyPlans(
                user_id=user_id,
                outfit_id=chosen["outfit_id"],
                plan_date=plan_dt,
                day_name=plan_dt.strftime("%A"),
                occasion=occ,
                notes=f"AI curated for {occ}",
            )
            db.add(plan_obj)
        db.flush()
        created_plans.append(plan_obj)

    db.commit()
    return get_weekly_plans(db, user_id)


def get_weekly_plans(db: Session, user_id: int) -> List[Dict]:
    plans = (
        db.query(WeeklyPlans)
        .options(
            joinedload(WeeklyPlans.outfit)
            .joinedload(Outfits.items)
            .joinedload(OutfitItems.wardrobe_item)
        )
        .filter(WeeklyPlans.user_id == user_id)
        .order_by(WeeklyPlans.plan_date.asc())
        .all()
    )
    return [
        {
            "plan_id": p.id,
            "plan_date": p.plan_date,
            "day_name": p.day_name,
            "occasion": p.occasion,
            "notes": p.notes,
            "outfit": serialize_outfit(p.outfit),
        }
        for p in plans
        if p.outfit is not None
    ]


def update_weekly_plan(
    db: Session,
    user_id: int,
    plan_id: int,
    outfit_id: Optional[int] = None,
    occasion: Optional[str] = None,
    notes: Optional[str] = None,
) -> Dict:
    plan = db.query(WeeklyPlans).filter(WeeklyPlans.id == plan_id, WeeklyPlans.user_id == user_id).first()
    if not plan:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Weekly plan entry not found.")

    if outfit_id is not None:
        outfit = get_outfit_for_user(db, user_id, outfit_id)
        plan.outfit_id = outfit.id
    if occasion is not None:
        plan.occasion = occasion
    if notes is not None:
        plan.notes = notes

    db.commit()
    db.refresh(plan)
    outfit = get_outfit_for_user(db, user_id, plan.outfit_id)
    return {
        "plan_id": plan.id,
        "plan_date": plan.plan_date,
        "day_name": plan.day_name,
        "occasion": plan.occasion,
        "notes": plan.notes,
        "outfit": serialize_outfit(outfit),
    }
