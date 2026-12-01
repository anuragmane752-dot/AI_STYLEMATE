from tests.conftest import make_png_bytes


def test_frontend_static_assets_and_health_serve_200(client):
    routes = [
        "/",
        "/health",
        "/docs",
        "/styles.css",
        "/js/app.js",
        "/js/api.js",
        "/js/services/client.js",
        "/js/services/authService.js",
        "/js/services/wardrobeService.js",
        "/js/views/auth.js",
        "/js/views/home.js",
        "/js/views/wardrobe.js",
        "/js/views/recommend.js",
        "/js/views/stylist.js",
        "/js/views/planner.js",
    ]
    for path in routes:
        res = client.get(path)
        assert res.status_code == 200, f"Expected 200 for {path}, got {res.status_code}"


def test_chatbot_graceful_response_with_insufficient_wardrobe(client, monkeypatch):
    from app.services import weather_service
    monkeypatch.setattr(weather_service, "_fetch_openweather", lambda _loc: None)
    monkeypatch.setattr(weather_service, "_fetch_open_meteo", lambda _loc: None)

    reg = client.post(
        "/api/auth/register",
        json={"name": "Chat QA", "email": "chat_qa@test.dev", "password": "Password123!", "age": 22},
    )
    assert reg.status_code == 201
    token = client.post("/api/auth/login", json={"email": "chat_qa@test.dev", "password": "Password123!"}).json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    # Upload only a single shirt (cannot form a complete outfit)
    up = client.post(
        "/api/wardrobe/upload",
        headers=headers,
        files={"file": ("blue_shirt.png", make_png_bytes(rgb=(62, 114, 178)), "image/png")},
    )
    assert up.status_code == 201

    chat_res = client.post("/api/chat", headers=headers, json={"message": "What should I wear to college?"})
    assert chat_res.status_code == 200, chat_res.text
    body = chat_res.json()
    assert body["suggested_outfit"] is None
    assert "complementary" in body["reply"].lower() or "enough" in body["reply"].lower()
