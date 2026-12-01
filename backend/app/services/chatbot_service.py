import re
from typing import Any, Dict, List, Optional
from fastapi import HTTPException
from sqlalchemy.orm import Session
from app.models.user import UserPreferences
from app.models.wardrobe import WardrobeItems
from app.services.recommendation_service import generate_recommendations
from app.services.weather_service import get_weather_for_location

OCCASION_KEYWORDS = {
    "farewell": "Party",
    "party": "Party",
    "club": "Party",
    "interview": "Interview",
    "formal": "Office",
    "office": "Office",
    "work": "Office",
    "meeting": "Office",
    "college": "College",
    "campus": "College",
    "wedding": "Wedding",
    "reception": "Wedding",
    "travel": "Travel",
    "trip": "Travel",
    "flight": "Travel",
    "festival": "Festivals",
    "diwali": "Festivals",
    "ethnic": "Festivals",
    "casual": "Casual",
}


def _detect_occasion(text: str) -> str:
    lower = text.lower()
    for kw, occ in OCCASION_KEYWORDS.items():
        if kw in lower:
            return occ
    return "Casual"


def _detect_budget(text: str, prefs: Optional[UserPreferences]) -> Optional[float]:
    lower = text.lower()
    explicit = re.search(r"(?:under|below|budget(?:\s+of)?)\s*[\$₹€]?\s*(\d+(?:\.\d+)?)", lower)
    if explicit:
        return float(explicit.group(1))
    if "budget" in lower and prefs and prefs.budget:
        return float(prefs.budget)
    return None


def _match_wardrobe_item(text: str, items: List[WardrobeItems]) -> Optional[WardrobeItems]:
    lower = text.lower()
    best_item = None
    best_hits = 0
    for item in items:
        hits = 0
        if item.name.lower() in lower:
            hits += 4
        if item.colour.lower() in lower:
            hits += 2
        if item.category.lower() in lower:
            hits += 2
        for token in item.name.lower().split():
            if len(token) > 2 and token in lower:
                hits += 1
        if hits > best_hits:
            best_hits = hits
            best_item = item
    return best_item if best_hits >= 2 else None


def handle_stylist_chat(
    db: Session,
    user_id: int,
    message: str,
    location: Optional[str] = None,
) -> Dict[str, Any]:
    prefs = db.query(UserPreferences).filter(UserPreferences.user_id == user_id).first()
    resolved_loc = location or (prefs.default_location if prefs else "Paris")
    weather = get_weather_for_location(db, resolved_loc)

    available_items = (
        db.query(WardrobeItems)
        .filter(WardrobeItems.user_id == user_id, WardrobeItems.is_available.is_(True))
        .all()
    )
    occasion = _detect_occasion(message)
    budget = _detect_budget(message, prefs)
    anchored_item = _match_wardrobe_item(message, available_items)

    intent = {
        "occasion": occasion,
        "budget_limit": budget,
        "anchored_item_id": anchored_item.id if anchored_item else None,
        "anchored_item_name": anchored_item.name if anchored_item else None,
    }

    if not available_items:
        return {
            "reply": "Your digital wardrobe currently has no available items. Upload a few garments first so I can style combinations strictly from what you own.",
            "detected_intent": intent,
            "suggested_outfit": None,
            "referenced_item_ids": [],
            "weather_context": f"{weather['location']}: {weather['temperature_c']:.0f}°C, {weather['condition']}",
        }

    # Check if user specifically asked for a colour+category pair they don't own
    colour_cat_query = re.search(
        r"\b(blue|red|green|black|white|navy|camel|olive|beige|pink)\s+(shirt|t-shirt|jeans|trousers|jacket|dress|skirt|shoes)\b",
        message.lower(),
    )
    missing_note = ""
    if colour_cat_query and anchored_item is None:
        req_colour, req_cat = colour_cat_query.groups()
        exact = [
            it for it in available_items
            if it.colour.lower() == req_colour and it.category.lower() == req_cat
        ]
        if not exact:
            missing_note = (
                f"I checked your wardrobe and couldn't find an available {req_colour} {req_cat}, "
                f"so I styled the strongest alternative from the pieces you already own. "
            )

    try:
        rec_payload = generate_recommendations(
            db=db,
            user_id=user_id,
            occasion=occasion,
            location=resolved_loc,
            max_budget=budget,
            include_item_id=anchored_item.id if anchored_item else None,
            top_k=5,
            record_history=True,
        )
    except HTTPException as exc:
        return {
            "reply": f"{missing_note}{exc.detail} Add a complementary bottom or dress so I can style a complete look for {occasion}.",
            "detected_intent": intent,
            "suggested_outfit": None,
            "referenced_item_ids": [],
            "weather_context": f"{weather['location']}: {weather['temperature_c']:.0f}°C, {weather['condition']}",
        }
    top_outfit = rec_payload["recommendations"][0]
    if budget is not None:
        within = [o for o in rec_payload["recommendations"] if o["estimated_total_price"] <= budget]
        if within:
            top_outfit = within[0]

    item_summary = ", ".join(f"{it['colour']} {it['name']} ({it['category']})" for it in top_outfit["items"])
    anchor_note = (
        f"Anchored around your {anchored_item.colour} {anchored_item.name}. "
        if anchored_item
        else ""
    )
    budget_note = (
        f"Total outfit value is {top_outfit['estimated_total_price']:.0f} (within your {budget:.0f} budget). "
        if budget is not None
        else ""
    )

    reply = (
        f"{missing_note}{anchor_note}For {occasion} in {weather['location']} ({weather['temperature_c']:.0f}°C, {weather['condition']}), "
        f"I recommend '{top_outfit['title']}' featuring {item_summary}. "
        f"{budget_note}Compatibility score: {top_outfit['compatibility_score']:.1f}/100. {weather['clothing_advice']}"
    )

    return {
        "reply": reply,
        "detected_intent": intent,
        "suggested_outfit": top_outfit,
        "referenced_item_ids": top_outfit["selected_clothing_item_ids"],
        "weather_context": f"{weather['location']}: {weather['temperature_c']:.0f}°C, {weather['condition']}",
    }
