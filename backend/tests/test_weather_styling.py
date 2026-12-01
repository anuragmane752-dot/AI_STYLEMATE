from tests.conftest import make_png_bytes


def _register_and_login(client, email: str) -> dict:
    reg = client.post(
        "/api/auth/register",
        json={"name": "Weather Tester", "email": email, "password": "Password123!", "age": 23},
    )
    assert reg.status_code == 201
    login = client.post("/api/auth/login", json={"email": email, "password": "Password123!"})
    assert login.status_code == 200
    return {"Authorization": f"Bearer {login.json()['access_token']}"}


def test_weather_endpoint_fallback_and_source_transparency(client, monkeypatch):
    from app.services import weather_service
    monkeypatch.setattr(weather_service, "_fetch_openweather", lambda _loc: None)
    monkeypatch.setattr(weather_service, "_fetch_open_meteo", lambda _loc: None)

    headers = _register_and_login(client, "weather_fb@test.dev")
    res = client.get("/api/weather", headers=headers, params={"location": "London"})
    assert res.status_code == 200, res.text
    body = res.json()
    assert body["location"] == "London"
    assert body["is_rain"] is True
    assert body["source"] == "fallback"
    assert body["is_fallback"] is True
    assert "Water-resistant" in body["clothing_advice"]


def test_weather_avoids_inappropriate_outfits(client, monkeypatch):
    from app.services import weather_service
    monkeypatch.setattr(weather_service, "_fetch_openweather", lambda _loc: None)
    monkeypatch.setattr(weather_service, "_fetch_open_meteo", lambda _loc: None)

    headers = _register_and_login(client, "weather_filter@test.dev")
    uploads = [
        ("blue_shirt.png", (62, 114, 178), "Shirt", "all-season"),
        ("beige_trousers.png", (210, 190, 165), "Trousers", "all-season"),
        ("summer_shorts.png", (210, 190, 165), "Shorts", "summer"),
        ("camel_jacket.png", (178, 138, 98), "Jacket", "winter"),
        ("brown_shoes.png", (110, 74, 52), "Shoes", "all-season"),
    ]
    for fname, rgb, cat, season in uploads:
        up = client.post(
            "/api/wardrobe/upload",
            headers=headers,
            files={"file": (fname, make_png_bytes(rgb=rgb), "image/png")},
            data={"category": cat, "season": season},
        )
        assert up.status_code == 201

    # Cold & rainy weather (6°C, rain=True) -> Shorts must be excluded when Trousers exist
    cold_res = client.post(
        "/api/recommendations/generate",
        headers=headers,
        json={"occasion": "Casual", "temperature_c": 6.0, "weather_condition": "Cold Rain", "is_rain": True},
    )
    assert cold_res.status_code == 200, cold_res.text
    for rec in cold_res.json()["recommendations"]:
        cats = [it["category"] for it in rec["items"]]
        assert "Shorts" not in cats

    # Hot weather (33°C) -> Winter Jacket must be excluded when lighter options exist
    hot_res = client.post(
        "/api/recommendations/generate",
        headers=headers,
        json={"occasion": "Casual", "temperature_c": 33.0, "weather_condition": "Hot & Sunny", "is_rain": False},
    )
    assert hot_res.status_code == 200, hot_res.text
    for rec in hot_res.json()["recommendations"]:
        cats = [it["category"] for it in rec["items"]]
        assert "Jacket" not in cats
