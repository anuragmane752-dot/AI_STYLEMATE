"""
Modular Colour Compatibility Service for AI StyleMate.

Evaluates outfit colour harmony using rule-based colour theory across five
supported relationships:
1. Monochromatic (same colour)
2. Neutral combinations (neutrals pairing cleanly with any anchor)
3. Complementary pairs (classic high-harmony fashion opposites)
4. Analogous colours (adjacent hue families on the colour wheel)
5. Value/luminance contrast (light-dark contrast pairs)
"""

from typing import Dict, List, Sequence, Set, Tuple
from app.models.wardrobe import WardrobeItems

NEUTRAL_COLOURS: Set[str] = {
    "black",
    "white",
    "cream",
    "beige",
    "camel",
    "grey",
    "brown",
    "navy",
}

LIGHT_COLOURS: Set[str] = {"white", "cream", "beige", "sky blue", "pink", "yellow"}
DARK_COLOURS: Set[str] = {"black", "navy", "burgundy", "brown", "olive", "purple"}

COMPLEMENTARY_PAIRS: Set[frozenset] = {
    frozenset({"navy", "camel"}),
    frozenset({"navy", "white"}),
    frozenset({"navy", "cream"}),
    frozenset({"navy", "beige"}),
    frozenset({"blue", "beige"}),
    frozenset({"blue", "white"}),
    frozenset({"blue", "camel"}),
    frozenset({"blue", "orange"}),
    frozenset({"sky blue", "navy"}),
    frozenset({"sky blue", "beige"}),
    frozenset({"olive", "cream"}),
    frozenset({"olive", "beige"}),
    frozenset({"olive", "black"}),
    frozenset({"olive", "brown"}),
    frozenset({"burgundy", "cream"}),
    frozenset({"burgundy", "black"}),
    frozenset({"burgundy", "beige"}),
    frozenset({"camel", "cream"}),
    frozenset({"camel", "black"}),
    frozenset({"camel", "white"}),
    frozenset({"brown", "cream"}),
    frozenset({"brown", "beige"}),
    frozenset({"pink", "white"}),
    frozenset({"pink", "navy"}),
    frozenset({"green", "beige"}),
    frozenset({"red", "black"}),
    frozenset({"red", "white"}),
    frozenset({"purple", "yellow"}),
}

# Approximate hue positions (0-11) on a 12-step colour wheel for analogous matching
HUE_WHEEL_INDEX: Dict[str, int] = {
    "red": 0,
    "burgundy": 0,
    "pink": 11,
    "orange": 1,
    "camel": 2,
    "yellow": 2,
    "olive": 4,
    "green": 4,
    "sky blue": 7,
    "blue": 8,
    "navy": 8,
    "purple": 10,
}


def _is_analogous(c1: str, c2: str) -> bool:
    if c1 not in HUE_WHEEL_INDEX or c2 not in HUE_WHEEL_INDEX:
        return False
    h1 = HUE_WHEEL_INDEX[c1]
    h2 = HUE_WHEEL_INDEX[c2]
    diff = abs(h1 - h2)
    circular_diff = min(diff, 12 - diff)
    return 0 <= circular_diff <= 2


def _has_value_contrast(c1: str, c2: str) -> bool:
    return (c1 in LIGHT_COLOURS and c2 in DARK_COLOURS) or (c2 in LIGHT_COLOURS and c1 in DARK_COLOURS)


def score_colour_pair(c1: str, c2: str) -> Tuple[float, str]:
    """Return (score in [0, 1], harmony_type) for a pair of colour names."""
    a = (c1 or "").lower().strip()
    b = (c2 or "").lower().strip()
    if not a or not b:
        return 0.75, "neutral"
    if a == b:
        return 0.90, "monochromatic"

    pair = frozenset({a, b})
    if pair in COMPLEMENTARY_PAIRS:
        if a in NEUTRAL_COLOURS or b in NEUTRAL_COLOURS:
            return 1.0, "neutral-complementary"
        return 0.96, "complementary"

    if a in NEUTRAL_COLOURS or b in NEUTRAL_COLOURS:
        if _has_value_contrast(a, b):
            return 0.92, "contrast"
        return 0.88, "neutral"

    if _is_analogous(a, b):
        return 0.84, "analogous"

    if _has_value_contrast(a, b):
        return 0.78, "contrast"

    return 0.56, "mixed"


def evaluate_colour_compatibility(items: Sequence[WardrobeItems]) -> Tuple[float, List[str]]:
    """
    Evaluate colour harmony across all garments in an outfit.

    Uses stored primary `colour` (and considers `dominant_colours` if needed).
    Returns `(score_0_to_100, harmony_labels)`.
    """
    if len(items) < 2:
        return 85.0, ["monochromatic"]

    scores: List[float] = []
    harmonies: List[str] = []
    for i in range(len(items)):
        for j in range(i + 1, len(items)):
            c1 = items[i].colour or (items[i].dominant_colours[0] if items[i].dominant_colours else "beige")
            c2 = items[j].colour or (items[j].dominant_colours[0] if items[j].dominant_colours else "beige")
            pair_score, harmony = score_colour_pair(c1, c2)
            scores.append(pair_score)
            if harmony not in harmonies:
                harmonies.append(harmony)

    non_neutral = {
        (it.colour or "").lower().strip()
        for it in items
        if (it.colour or "").lower().strip() not in NEUTRAL_COLOURS
    }
    penalty = 0.12 if len(non_neutral) >= 3 else 0.0
    raw = max(0.0, min(1.0, (sum(scores) / len(scores)) - penalty))
    return round(raw * 100.0, 2), harmonies
