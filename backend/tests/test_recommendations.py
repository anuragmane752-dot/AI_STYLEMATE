from app.models.wardrobe import WardrobeItems
from app.services.colour_service import evaluate_colour_compatibility, score_colour_pair
from app.services.recommendation_service import (
    ScoringWeights,
    _build_candidate_sets,
    _score_outfit_combination,
    is_valid_outfit_combination,
)
from tests.conftest import make_png_bytes


def _item(item_id: int, category: str, colour: str, style: str = "casual", season: str = "all-season", usage: int = 0) -> WardrobeItems:
    return WardrobeItems(
        id=item_id,
        user_id=1,
        name=f"{colour.title()} {category}",
        image_path=f"/uploads/test/{item_id}.png",
        category=category,
        colour=colour,
        dominant_colours=[colour],
        pattern="solid",
        season=season,
        style=style,
        occasion_tags=["College", "Casual", "Office"],
        attributes={},
        price=100.0,
        is_available=True,
        usage_count=usage,
        classification_confidence=0.9,
    )


def _register_and_login(client, email: str) -> dict:
    reg = client.post(
        "/api/auth/register",
        json={"name": "Rec Tester", "email": email, "password": "Password123!", "age": 21},
    )
    assert reg.status_code == 201
    login = client.post("/api/auth/login", json={"email": email, "password": "Password123!"})
    assert login.status_code == 200
    return {"Authorization": f"Bearer {login.json()['access_token']}"}


def test_colour_compatibility_harmonies():
    assert score_colour_pair("navy", "navy")[1] == "monochromatic"
    assert score_colour_pair("navy", "beige")[1] == "neutral-complementary"
    assert score_colour_pair("blue", "orange")[1] == "complementary"
    assert score_colour_pair("green", "olive") == (0.90, "monochromatic") or score_colour_pair("green", "olive")[1] in {"monochromatic", "analogous"}
    assert score_colour_pair("red", "orange")[1] == "analogous"
    assert score_colour_pair("white", "black")[1] == "contrast"

    high_score, harmonies = evaluate_colour_compatibility([_item(1, "Shirt", "navy"), _item(2, "Trousers", "beige")])
    assert high_score >= 95.0
    assert "neutral-complementary" in harmonies


def test_valid_and_invalid_combinations():
    shirt = _item(1, "Shirt", "blue")
    tshirt = _item(2, "T-shirt", "white")
    hoodie = _item(3, "Hoodie", "grey")
    trousers = _item(4, "Trousers", "beige")
    jeans = _item(5, "Jeans", "navy")
    shoes = _item(6, "Shoes", "brown")
    dress = _item(7, "Dress", "burgundy")

    assert is_valid_outfit_combination([shirt, trousers, shoes]) is True
    assert is_valid_outfit_combination([tshirt, jeans, shoes]) is True
    assert is_valid_outfit_combination([shirt, jeans, shoes]) is True
    assert is_valid_outfit_combination([hoodie, trousers, shoes]) is True
    assert is_valid_outfit_combination([dress, shoes]) is True

    # Invalid combinations
    assert is_valid_outfit_combination([shirt, tshirt]) is False
    assert is_valid_outfit_combination([shoes]) is False
    assert is_valid_outfit_combination([dress, shirt, shoes]) is False
    assert is_valid_outfit_combination([trousers, jeans]) is False


def test_scoring_and_configurable_weights():
    items = [_item(1, "Shirt", "navy", style="formal"), _item(2, "Trousers", "beige", style="formal"), _item(3, "Shoes", "brown", style="formal")]
    weather = {"temperature_c": 20.0, "condition": "Clear", "is_rain": False}

    default_score, breakdown, _ = _score_outfit_combination(
        items=items,
        occasion="Office",
        weather=weather,
        prefs=None,
        liked_item_weights={},
        style_override="formal",
        max_budget=None,
    )
    expected = round(
        0.30 * breakdown["colour_compatibility"]
        + 0.25 * breakdown["occasion_suitability"]
        + 0.15 * breakdown["weather_suitability"]
        + 0.15 * breakdown["personal_preference"]
        + 0.10 * breakdown["style_compatibility"]
        + 0.05 * breakdown["usage_frequency"],
        2,
    )
    # Allow tiny rounding difference from 1-decimal breakdown display
    assert abs(default_score - expected) <= 0.2

    colour_heavy, _, _ = _score_outfit_combination(
        items=items,
        occasion="Office",
        weather=weather,
        prefs=None,
        liked_item_weights={},
        style_override="formal",
        max_budget=None,
        weights=ScoringWeights(colour=0.80, occasion=0.05, weather=0.05, personal_preference=0.05, style=0.03, usage=0.02),
    )
    assert colour_heavy != default_score


def test_duplicate_prevention_in_candidate_builder():
    items = [
        _item(1, "Shirt", "blue"),
        _item(2, "T-shirt", "white"),
        _item(3, "Jeans", "navy"),
        _item(4, "Trousers", "beige"),
        _item(5, "Shoes", "brown"),
    ]
    candidates = _build_candidate_sets(items, include_item_id=None, temp_c=21.0)
    keys = [tuple(sorted(it.id for it in c)) for c in candidates]
    assert len(keys) == len(set(keys))


def test_empty_and_insufficient_wardrobe_api(client):
    headers = _register_and_login(client, "empty@test.dev")

    # Empty wardrobe -> 400
    empty_res = client.post("/api/recommendations/generate", headers=headers, json={"occasion": "College"})
    assert empty_res.status_code == 400

    # Insufficient clothes (only two tops, no bottom/dress) -> 400
    for fname in ("blue_shirt.png", "white_tshirt.png"):
        up = client.post(
            "/api/wardrobe/upload",
            headers=headers,
            files={"file": (fname, make_png_bytes(rgb=(62, 114, 178)), "image/png")},
        )
        assert up.status_code == 201

    insuff_res = client.post("/api/recommendations/generate", headers=headers, json={"occasion": "College"})
    assert insuff_res.status_code == 400


def test_ranking_top_five_and_explanation_api(client, monkeypatch):
    from app.services import weather_service
    monkeypatch.setattr(weather_service, "_fetch_openweather", lambda _loc: None)
    monkeypatch.setattr(weather_service, "_fetch_open_meteo", lambda _loc: None)

    headers = _register_and_login(client, "rank@test.dev")
    uploads = [
        ("blue_shirt.png", (62, 114, 178), "Shirt"),
        ("white_shirt.png", (245, 245, 243), "Shirt"),
        ("grey_hoodie.png", (132, 132, 132), "Hoodie"),
        ("navy_jeans.png", (32, 49, 82), "Jeans"),
        ("beige_trousers.png", (210, 190, 165), "Trousers"),
        ("brown_shoes.png", (110, 74, 52), "Shoes"),
    ]
    for fname, rgb, cat in uploads:
        up = client.post(
            "/api/wardrobe/upload",
            headers=headers,
            files={"file": (fname, make_png_bytes(rgb=rgb), "image/png")},
            data={"category": cat, "style": "casual"},
        )
        assert up.status_code == 201

    res = client.post(
        "/api/recommendations/generate",
        headers=headers,
        json={"occasion": "College", "style": "casual", "temperature_c": 22.0, "weather_condition": "Sunny"},
    )
    assert res.status_code == 200, res.text
    recs = res.json()["recommendations"]
    assert 1 <= len(recs) <= 5
    scores = [r["compatibility_score"] for r in recs]
    assert scores == sorted(scores, reverse=True)
    for r in recs:
        assert "Recommended because" in r["reason"]
        assert r["colour_compatibility"] is not None
        assert len(r["selected_clothing_item_ids"]) >= 2
        assert len(r["clothing_images"]) == len(r["selected_clothing_item_ids"])
