"""
Explainable 6-Factor Outfit Recommendation Engine for AI StyleMate.

ML vs Rule-Based Separation:
- Machine Learning (upstream, Phase 3): Dominant & secondary garment colours are
  extracted from uploaded photos using scikit-learn KMeans clustering.
- Rule-Based & Configurable Scoring (this module + colour_service.py):
  Outfit generation, colour harmony, occasion rules, weather rules, personal
  preference weighting, style harmony, usage balance, and natural-language
  explanations are deterministic and fully explainable.
"""

from dataclasses import dataclass
from itertools import product
from typing import Any, Dict, List, Optional, Sequence, Set, Tuple
from fastapi import HTTPException, status
from sqlalchemy.orm import Session, joinedload
from app.models.engagement import Feedback
from app.models.outfit import OutfitHistory, OutfitItems, Outfits
from app.models.user import UserPreferences
from app.models.wardrobe import WardrobeItems
from app.services.colour_service import evaluate_colour_compatibility
from app.services.weather_service import get_weather_for_location

TOP_CATEGORIES = {"Shirt", "T-shirt", "Hoodie"}
BOTTOM_CATEGORIES = {"Jeans", "Trousers", "Skirt", "Shorts"}


@dataclass(frozen=True)
class ScoringWeights:
    colour: float = 0.30
    occasion: float = 0.25
    weather: float = 0.15
    personal_preference: float = 0.15
    style: float = 0.10
    usage: float = 0.05


def resolve_weights(overrides: Optional[Dict[str, float]] = None) -> ScoringWeights:
    """Resolve configurable scoring weights and normalize them to sum to 1.0."""
    if not overrides:
        return ScoringWeights()
    raw = {
        "colour": max(0.0, float(overrides.get("colour", 0.30))),
        "occasion": max(0.0, float(overrides.get("occasion", 0.25))),
        "weather": max(0.0, float(overrides.get("weather", 0.15))),
        "personal_preference": max(0.0, float(overrides.get("personal_preference", 0.15))),
        "style": max(0.0, float(overrides.get("style", 0.10))),
        "usage": max(0.0, float(overrides.get("usage", 0.05))),
    }
    total = sum(raw.values())
    if total <= 0:
        return ScoringWeights()
    return ScoringWeights(**{k: v / total for k, v in raw.items()})

OCCASION_CATEGORY_RULES: Dict[str, Dict[str, float]] = {
    "College": {"T-shirt": 1.0, "Shirt": 0.88, "Hoodie": 0.96, "Jeans": 1.0, "Trousers": 0.78, "Shorts": 0.88, "Shoes": 0.92, "Jacket": 0.9, "Dress": 0.85, "Skirt": 0.85, "Accessories": 0.85},
    "Office": {"Shirt": 1.0, "Trousers": 1.0, "Jacket": 1.0, "Shoes": 0.96, "Dress": 0.9, "Skirt": 0.88, "T-shirt": 0.6, "Hoodie": 0.35, "Jeans": 0.52, "Shorts": 0.15, "Accessories": 0.9},
    "Interview": {"Shirt": 1.0, "Trousers": 1.0, "Jacket": 1.0, "Shoes": 0.98, "Dress": 0.86, "Skirt": 0.82, "T-shirt": 0.25, "Hoodie": 0.1, "Jeans": 0.2, "Shorts": 0.05, "Accessories": 0.82},
    "Wedding": {"Dress": 1.0, "Shirt": 0.94, "Trousers": 0.94, "Jacket": 0.96, "Shoes": 0.95, "Skirt": 0.88, "Accessories": 0.95, "T-shirt": 0.15, "Hoodie": 0.05, "Jeans": 0.15, "Shorts": 0.05},
    "Party": {"Dress": 1.0, "Shirt": 0.9, "Jacket": 0.95, "Hoodie": 0.72, "Jeans": 0.85, "Trousers": 0.88, "Shorts": 0.65, "Skirt": 0.92, "Shoes": 0.92, "T-shirt": 0.65, "Accessories": 0.96},
    "Travel": {"T-shirt": 0.95, "Shirt": 0.88, "Hoodie": 0.98, "Jeans": 0.96, "Trousers": 0.9, "Shorts": 0.92, "Jacket": 0.94, "Shoes": 0.96, "Dress": 0.78, "Skirt": 0.7, "Accessories": 0.9},
    "Casual": {"T-shirt": 1.0, "Shirt": 0.92, "Hoodie": 0.96, "Jeans": 1.0, "Trousers": 0.85, "Shorts": 0.95, "Jacket": 0.9, "Shoes": 0.94, "Dress": 0.9, "Skirt": 0.88, "Accessories": 0.85},
    "Festivals": {"Dress": 0.98, "Shirt": 0.92, "Skirt": 0.94, "Trousers": 0.86, "Jacket": 0.85, "Hoodie": 0.45, "Shorts": 0.45, "Shoes": 0.9, "T-shirt": 0.72, "Jeans": 0.75, "Accessories": 0.98},
}

STYLE_HARMONY_GROUPS = {
    "formal": {"formal", "tailored", "old money", "classic", "business", "minimalist"},
    "smart_casual": {"smart casual", "parisian", "minimalist", "old money", "classic", "casual"},
    "casual": {"casual", "streetwear", "street luxe", "relaxed", "sporty"},
    "festive": {"festive", "boho", "elegant", "evening", "party"},
}


def compute_colour_compatibility(items: Sequence[WardrobeItems]) -> float:
    score, _ = evaluate_colour_compatibility(items)
    return score


def compute_occasion_suitability(items: Sequence[WardrobeItems], occasion: str) -> float:
    rules = OCCASION_CATEGORY_RULES.get(occasion, OCCASION_CATEGORY_RULES["Casual"])
    scores = []
    for item in items:
        base = rules.get(item.category, 0.75)
        tags = [t.lower() for t in (item.occasion_tags or [])]
        if occasion.lower() in tags:
            base = min(1.0, base + 0.12)
        if occasion in {"Office", "Interview", "Wedding"} and item.style.lower() in {"formal", "tailored", "old money", "minimalist", "elegant"}:
            base = min(1.0, base + 0.08)
        scores.append(base)
    return round((sum(scores) / max(len(scores), 1)) * 100.0, 2)


def compute_weather_suitability(items: Sequence[WardrobeItems], weather: Dict[str, Any]) -> float:
    temp = float(weather.get("temperature_c", 20.0))
    is_rain = bool(weather.get("is_rain", False))
    categories = {it.category for it in items}
    seasons = [it.season.lower() for it in items]

    score = 0.78
    if temp < 16.0:
        if "Jacket" in categories or "Hoodie" in categories:
            score += 0.18
        else:
            score -= 0.18
        if "Shorts" in categories:
            score -= 0.30
        if any(s in {"winter", "autumn", "all-season"} for s in seasons):
            score += 0.04
    elif temp > 25.0:
        if "Jacket" in categories:
            score -= 0.22
        if "winter" in seasons:
            score -= 0.15
        if any(s in {"summer", "spring", "all-season"} for s in seasons):
            score += 0.16
    else:
        score += 0.14  # Mild 16-25°C matches layered or breathable looks

    if is_rain:
        if "Jacket" in categories:
            score += 0.08
        if "Shoes" in categories:
            score += 0.04
        if "Shorts" in categories:
            score -= 0.15
    return round(max(0.0, min(1.0, score)) * 100.0, 2)


def _filter_weather_appropriate_candidates(
    candidates: List[List[WardrobeItems]],
    weather: Dict[str, Any],
) -> List[List[WardrobeItems]]:
    """Avoid weather-inappropriate combinations whenever suitable alternatives exist."""
    temp = float(weather.get("temperature_c", 20.0))
    is_rain = bool(weather.get("is_rain", False))

    filtered = candidates
    if temp < 14.0 or is_rain:
        no_shorts = [c for c in filtered if not any(it.category == "Shorts" for it in c)]
        if no_shorts:
            filtered = no_shorts
    if temp > 28.0:
        no_heavy = [
            c for c in filtered
            if not any(it.category == "Jacket" or it.season.lower() == "winter" for it in c)
        ]
        if no_heavy:
            filtered = no_heavy
    return filtered


def _compute_feedback_bias(
    items: Sequence[WardrobeItems],
    liked_item_weights: Dict[int, float],
) -> float:
    if not liked_item_weights:
        return 0.0
    total = sum(liked_item_weights.get(it.id, 0.0) for it in items)
    return max(-0.25, min(0.25, total / max(len(items), 1)))


def compute_personal_preference(
    items: Sequence[WardrobeItems],
    occasion: str,
    prefs: Optional[UserPreferences],
    liked_item_weights: Dict[int, float],
    max_budget: Optional[float],
) -> float:
    score = 0.68
    fav_colours = {c.lower() for c in (prefs.favourite_colours if prefs else [])}
    pref_occasions = {o.lower() for o in (prefs.preferred_occasions if prefs else [])}

    if fav_colours:
        matched_colours = sum(1 for it in items if it.colour.lower() in fav_colours)
        score += min(0.20, matched_colours * 0.08)

    if occasion.lower() in pref_occasions:
        score += 0.08

    budget_limit = max_budget if max_budget is not None else (prefs.budget if prefs else None)
    if budget_limit is not None and budget_limit > 0:
        total_price = sum(float(it.price or 0.0) for it in items)
        if total_price <= budget_limit:
            score += 0.08
        else:
            score -= 0.25

    score += _compute_feedback_bias(items, liked_item_weights)
    return round(max(0.0, min(1.0, score)) * 100.0, 2)


def compute_style_compatibility(
    items: Sequence[WardrobeItems],
    prefs: Optional[UserPreferences],
    style_override: Optional[str],
) -> float:
    styles = [it.style.lower().strip() for it in items]
    unique_styles = set(styles)
    score = 0.72
    if len(unique_styles) == 1:
        score = 0.96
    else:
        for group in STYLE_HARMONY_GROUPS.values():
            if unique_styles.issubset(group):
                score = 0.90
                break

    preferred = {s.lower().strip() for s in (prefs.preferred_styles if prefs else [])}
    if style_override:
        preferred.add(style_override.lower().strip())
    if preferred and any(st in preferred for st in styles):
        score = min(1.0, score + 0.08)
    return round(score * 100.0, 2)


def compute_usage_frequency_score(items: Sequence[WardrobeItems]) -> float:
    """Reward underused items so the wardrobe stays balanced and fresh."""
    avg_usage = sum(it.usage_count for it in items) / max(len(items), 1)
    # 0 wears -> 100%, 20+ wears -> 45%
    normalized = max(0.45, 1.0 - (avg_usage / 36.0))
    return round(normalized * 100.0, 2)


def _score_outfit_combination(
    items: Sequence[WardrobeItems],
    occasion: str,
    weather: Dict[str, Any],
    prefs: Optional[UserPreferences],
    liked_item_weights: Dict[int, float],
    style_override: Optional[str],
    max_budget: Optional[float],
    weights: Optional[ScoringWeights] = None,
    recent_signatures: Optional[Set[Tuple[int, ...]]] = None,
) -> Tuple[float, Dict[str, float], List[str]]:
    w = weights or ScoringWeights()
    colour, harmonies = evaluate_colour_compatibility(items)
    occ = compute_occasion_suitability(items, occasion)
    wth = compute_weather_suitability(items, weather)
    pref = compute_personal_preference(items, occasion, prefs, liked_item_weights, max_budget)
    style = compute_style_compatibility(items, prefs, style_override)
    usage = compute_usage_frequency_score(items)

    # Lightly penalize exact combinations recommended recently (bounded so core fit dominates)
    sig = tuple(sorted(it.id for it in items))
    if recent_signatures and sig in recent_signatures:
        pref = max(0.0, round(pref - 6.0, 2))

    weighted_total = (
        w.colour * colour
        + w.occasion * occ
        + w.weather * wth
        + w.personal_preference * pref
        + w.style * style
        + w.usage * usage
    )
    breakdown = {
        "colour_compatibility": round(colour, 1),
        "occasion_suitability": round(occ, 1),
        "weather_suitability": round(wth, 1),
        "personal_preference": round(pref, 1),
        "style_compatibility": round(style, 1),
        "usage_frequency": round(usage, 1),
    }
    return round(weighted_total, 2), breakdown, harmonies


def is_valid_outfit_combination(items: Sequence[WardrobeItems]) -> bool:
    """Validate that an outfit forms a wearable, non-redundant combination."""
    if len(items) < 2:
        return False
    categories = [it.category for it in items]
    top_count = sum(1 for c in categories if c in TOP_CATEGORIES)
    bottom_count = sum(1 for c in categories if c in BOTTOM_CATEGORIES)
    dress_count = sum(1 for c in categories if c == "Dress")

    # Either a single Dress or a single Top + single Bottom is required
    if dress_count == 1:
        if top_count > 0 or bottom_count > 0:
            return False
    elif top_count == 1 and bottom_count == 1:
        if dress_count > 0:
            return False
    else:
        return False

    # Avoid duplicate outer/shoe/accessory slots
    if sum(1 for c in categories if c == "Shoes") > 1:
        return False
    if sum(1 for c in categories if c == "Jacket") > 1:
        return False
    return True


def _build_candidate_sets(
    available_items: List[WardrobeItems],
    include_item_id: Optional[int],
    temp_c: float,
) -> List[List[WardrobeItems]]:
    tops = [i for i in available_items if i.category in {"Shirt", "T-shirt", "Hoodie"}]
    bottoms = [i for i in available_items if i.category in {"Jeans", "Trousers", "Skirt", "Shorts"}]
    dresses = [i for i in available_items if i.category == "Dress"]
    shoes = [i for i in available_items if i.category == "Shoes"]
    jackets = [i for i in available_items if i.category == "Jacket"]
    accessories = [i for i in available_items if i.category == "Accessories"]

    candidates: List[List[WardrobeItems]] = []
    shoe_choices: List[Optional[WardrobeItems]] = shoes[:4] if shoes else [None]
    jacket_choices: List[Optional[WardrobeItems]] = (
        jackets[:3] if temp_c < 18.0 and jackets else ([None] + jackets[:2])
    )
    acc_choice: Optional[WardrobeItems] = accessories[0] if accessories else None

    if tops and bottoms:
        for top, bottom, shoe, jacket in product(tops[:6], bottoms[:6], shoe_choices, jacket_choices):
            combo = [top, bottom]
            if shoe is not None:
                combo.append(shoe)
            if jacket is not None:
                combo.append(jacket)
            if acc_choice is not None and len(combo) < 5:
                combo.append(acc_choice)
            candidates.append(combo)

    if dresses:
        for dress, shoe, jacket in product(dresses[:4], shoe_choices, jacket_choices):
            combo = [dress]
            if shoe is not None:
                combo.append(shoe)
            if jacket is not None:
                combo.append(jacket)
            if acc_choice is not None:
                combo.append(acc_choice)
            candidates.append(combo)

    # Filter strictly through outfit validity rules (no invalid top+top or shoes-only combos)
    candidates = [c for c in candidates if is_valid_outfit_combination(c)]

    if include_item_id is not None:
        filtered = [c for c in candidates if any(it.id == include_item_id for it in c)]
        if filtered:
            candidates = filtered

    # Deduplicate by sorted item ID tuple
    seen = set()
    unique: List[List[WardrobeItems]] = []
    for combo in candidates:
        key = tuple(sorted(it.id for it in combo))
        if key not in seen:
            seen.add(key)
            unique.append(combo)
    return unique


def _load_feedback_weights(db: Session, user_id: int) -> Dict[int, float]:
    entries = (
        db.query(Feedback)
        .options(joinedload(Feedback.outfit).joinedload(Outfits.items))
        .filter(Feedback.user_id == user_id)
        .all()
    )
    weights: Dict[int, float] = {}
    for fb in entries:
        delta = 0.08 if fb.liked else -0.10
        if fb.outfit:
            for link in fb.outfit.items:
                weights[link.wardrobe_item_id] = weights.get(link.wardrobe_item_id, 0.0) + delta
    return weights


def _load_recent_history_signatures(db: Session, user_id: int) -> Set[Tuple[int, ...]]:
    rows = (
        db.query(OutfitHistory)
        .options(joinedload(OutfitHistory.outfit).joinedload(Outfits.items))
        .filter(OutfitHistory.user_id == user_id)
        .order_by(OutfitHistory.recommended_at.desc())
        .limit(10)
        .all()
    )
    sigs: Set[Tuple[int, ...]] = set()
    for row in rows:
        if row.outfit and row.outfit.items:
            sigs.add(tuple(sorted(link.wardrobe_item_id for link in row.outfit.items)))
    return sigs


def _build_title_and_reason(
    items: Sequence[WardrobeItems],
    occasion: str,
    weather: Dict[str, Any],
    breakdown: Dict[str, float],
    harmonies: Optional[List[str]] = None,
    style_pref: Optional[str] = None,
) -> Tuple[str, str, str, str]:
    colours = list(dict.fromkeys(it.colour.title() for it in items[:2]))
    title = f"{' & '.join(colours)} {occasion} Edit"
    harmony_label = (harmonies[0].replace("-", " ") if harmonies else "balanced")
    lead = items[0]
    partner = items[1] if len(items) > 1 else items[0]
    chosen_style = style_pref or lead.style
    reason = (
        f"Recommended because the {harmony_label} {partner.colour} {partner.category.lower()} "
        f"complements your {lead.colour} {lead.name}, the outfit suits a {occasion.lower()} setting "
        f"({weather['temperature_c']:.0f}°C, {weather['condition']}), and matches your {chosen_style} style preference."
    )
    occ_suit = f"Tailored for {occasion} ({breakdown['occasion_suitability']:.0f}% fit)"
    wth_suit = f"{weather['condition']} at {weather['temperature_c']:.0f}°C ({breakdown['weather_suitability']:.0f}% fit)"
    return title, reason, occ_suit, wth_suit


def serialize_outfit(outfit: Outfits) -> Dict[str, Any]:
    sorted_links = sorted(outfit.items, key=lambda l: l.id)
    item_outs = []
    item_ids = []
    images = []
    for link in sorted_links:
        wi = link.wardrobe_item
        if wi is None:
            continue
        item_ids.append(wi.id)
        images.append(wi.image_path)
        item_outs.append(
            {
                "id": wi.id,
                "name": wi.name,
                "category": wi.category,
                "colour": wi.colour,
                "pattern": wi.pattern,
                "season": wi.season,
                "style": wi.style,
                "image_path": wi.image_path,
                "role": link.role,
                "price": wi.price,
            }
        )
    colour_score = outfit.score_breakdown.get("colour_compatibility", 0.0) if outfit.score_breakdown else 0.0
    return {
        "outfit_id": outfit.id,
        "title": outfit.title,
        "occasion": outfit.occasion,
        "weather_condition": outfit.weather_condition,
        "temperature_c": outfit.temperature_c,
        "selected_clothing_item_ids": item_ids,
        "clothing_images": images,
        "items": item_outs,
        "compatibility_score": outfit.compatibility_score,
        "score_breakdown": outfit.score_breakdown,
        "reason": outfit.reason,
        "colour_compatibility": f"{colour_score:.0f}% colour harmony",
        "occasion_suitability": outfit.occasion_suitability,
        "weather_suitability": outfit.weather_suitability,
        "estimated_total_price": outfit.estimated_total_price,
        "created_at": outfit.created_at,
    }


def generate_recommendations(
    db: Session,
    user_id: int,
    occasion: str = "Casual",
    location: Optional[str] = None,
    style_override: Optional[str] = None,
    weather_condition: Optional[str] = None,
    temperature_c: Optional[float] = None,
    is_rain: Optional[bool] = None,
    max_budget: Optional[float] = None,
    include_item_id: Optional[int] = None,
    weights: Optional[Dict[str, float]] = None,
    top_k: int = 5,
    record_history: bool = True,
) -> Dict[str, Any]:
    prefs = db.query(UserPreferences).filter(UserPreferences.user_id == user_id).first()
    resolved_location = location or (prefs.default_location if prefs else "Paris")
    weather = dict(get_weather_for_location(db, resolved_location))
    if weather_condition is not None:
        weather["condition"] = weather_condition
    if temperature_c is not None:
        weather["temperature_c"] = float(temperature_c)
    if is_rain is not None:
        weather["is_rain"] = bool(is_rain)

    available_items = (
        db.query(WardrobeItems)
        .filter(WardrobeItems.user_id == user_id, WardrobeItems.is_available.is_(True))
        .all()
    )
    if not available_items:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No available wardrobe items found. Please upload or enable clothing items first.",
        )

    if include_item_id is not None and not any(it.id == include_item_id for it in available_items):
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Requested wardrobe item was not found or is currently unavailable.",
        )

    candidates = _build_candidate_sets(available_items, include_item_id, float(weather["temperature_c"]))
    candidates = _filter_weather_appropriate_candidates(candidates, weather)
    if not candidates:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Not enough compatible wardrobe categories to assemble an outfit. Add at least two complementary items.",
        )

    liked_weights = _load_feedback_weights(db, user_id)
    recent_sigs = _load_recent_history_signatures(db, user_id)
    resolved_weights = resolve_weights(weights)
    scored: List[Tuple[float, Dict[str, float], List[WardrobeItems], List[str]]] = []
    for combo in candidates:
        total, breakdown, harmonies = _score_outfit_combination(
            items=combo,
            occasion=occasion,
            weather=weather,
            prefs=prefs,
            liked_item_weights=liked_weights,
            style_override=style_override,
            max_budget=max_budget,
            weights=resolved_weights,
            recent_signatures=recent_sigs,
        )
        scored.append((total, breakdown, combo, harmonies))

    scored.sort(key=lambda row: row[0], reverse=True)
    top_results = scored[:top_k]

    serialized_outfits: List[Dict[str, Any]] = []
    for total, breakdown, combo, harmonies in top_results:
        title, reason, occ_suit, wth_suit = _build_title_and_reason(
            combo,
            occasion,
            weather,
            breakdown,
            harmonies=harmonies,
            style_pref=style_override or (prefs.preferred_styles[0] if prefs and prefs.preferred_styles else None),
        )
        total_price = round(sum(float(it.price or 0.0) for it in combo), 2)

        outfit = Outfits(
            user_id=user_id,
            title=title,
            occasion=occasion,
            weather_condition=weather["condition"],
            temperature_c=weather["temperature_c"],
            compatibility_score=total,
            score_breakdown=breakdown,
            reason=reason,
            occasion_suitability=occ_suit,
            weather_suitability=wth_suit,
            estimated_total_price=total_price,
        )
        db.add(outfit)
        db.flush()

        for item in combo:
            db.add(OutfitItems(outfit_id=outfit.id, wardrobe_item_id=item.id, role=item.category))

        if record_history:
            db.add(
                OutfitHistory(
                    user_id=user_id,
                    outfit_id=outfit.id,
                    location=weather["location"],
                    occasion=occasion,
                    worn_confirmed=False,
                )
            )
        db.flush()
        db.refresh(outfit)
        serialized_outfits.append(serialize_outfit(outfit))

    db.commit()
    return {
        "occasion": occasion,
        "location": weather["location"],
        "weather_summary": f"{weather['temperature_c']:.0f}°C, {weather['condition']}",
        "recommendations": serialized_outfits,
    }


def get_outfit_for_user(db: Session, user_id: int, outfit_id: int) -> Outfits:
    outfit = (
        db.query(Outfits)
        .options(joinedload(Outfits.items).joinedload(OutfitItems.wardrobe_item))
        .filter(Outfits.id == outfit_id, Outfits.user_id == user_id)
        .first()
    )
    if not outfit:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Outfit not found.")
    return outfit
