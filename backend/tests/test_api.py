from tests.conftest import make_png_bytes


def _register_and_login(client, name: str, email: str, password: str = "StrongPass123!") -> str:
    reg = client.post(
        "/api/auth/register",
        json={"name": name, "email": email, "password": password, "age": 22},
    )
    assert reg.status_code == 201, reg.text
    login = client.post("/api/auth/login", json={"email": email, "password": password})
    assert login.status_code == 200, login.text
    return login.json()["access_token"]


def _upload_garment(client, headers, filename: str, rgb: tuple[int, int, int], category: str, price: float = 100.0):
    resp = client.post(
        "/api/wardrobe/upload",
        headers=headers,
        files={"file": (filename, make_png_bytes(rgb=rgb), "image/png")},
        data={
            "name": filename.rsplit(".", 1)[0].replace("_", " ").title(),
            "category": category,
            "style": "smart casual",
            "occasion_tags": "College,Office,Casual,Party",
            "price": str(price),
        },
    )
    assert resp.status_code == 201, resp.text
    return resp.json()


def _seed_user_wardrobe(client, headers):
    items = [
        _upload_garment(client, headers, "blue_shirt.png", (60, 112, 178), "Shirt", 110.0),
        _upload_garment(client, headers, "white_shirt.png", (245, 244, 240), "Shirt", 120.0),
        _upload_garment(client, headers, "cream_tshirt.png", (235, 224, 205), "T-shirt", 55.0),
        _upload_garment(client, headers, "navy_jeans.png", (32, 49, 82), "Jeans", 140.0),
        _upload_garment(client, headers, "beige_trousers.png", (210, 190, 165), "Trousers", 160.0),
        _upload_garment(client, headers, "camel_jacket.png", (178, 138, 98), "Jacket", 280.0),
        _upload_garment(client, headers, "brown_shoes.png", (110, 74, 52), "Shoes", 180.0),
        _upload_garment(client, headers, "burgundy_dress.png", (118, 34, 48), "Dress", 220.0),
        _upload_garment(client, headers, "olive_skirt.png", (104, 114, 78), "Skirt", 95.0),
        _upload_garment(client, headers, "cream_scarf.png", (235, 224, 205), "Accessories", 70.0),
    ]
    return [entry["item"] for entry in items]


def test_auth_lifecycle_and_logout_revocation(client):
    token = _register_and_login(client, "Elena", "elena@test.dev")
    headers = {"Authorization": f"Bearer {token}"}

    me = client.get("/api/auth/me", headers=headers)
    assert me.status_code == 200
    assert me.json()["email"] == "elena@test.dev"

    logout = client.post("/api/auth/logout", headers=headers)
    assert logout.status_code == 200

    # Revoked token must be rejected
    me_after = client.get("/api/auth/me", headers=headers)
    assert me_after.status_code == 401


def test_profile_get_and_update(client):
    token = _register_and_login(client, "Elena", "profile@test.dev")
    headers = {"Authorization": f"Bearer {token}"}

    res = client.get("/api/profile", headers=headers)
    assert res.status_code == 200
    assert res.json()["name"] == "Elena"

    upd = client.put(
        "/api/profile",
        headers=headers,
        json={
            "favourite_colours": ["navy", "camel"],
            "preferred_styles": ["old money", "minimalist"],
            "preferred_occasions": ["Office", "Party"],
            "budget": 600.0,
            "default_location": "London",
        },
    )
    assert upd.status_code == 200
    body = upd.json()
    assert body["favourite_colours"] == ["navy", "camel"]
    assert body["budget"] == 600.0
    assert body["default_location"] == "London"


def test_wardrobe_upload_validation_and_user_isolation(client):
    token_a = _register_and_login(client, "User A", "a@test.dev")
    token_b = _register_and_login(client, "User B", "b@test.dev")
    headers_a = {"Authorization": f"Bearer {token_a}"}
    headers_b = {"Authorization": f"Bearer {token_b}"}

    # Reject non-image upload
    bad = client.post(
        "/api/wardrobe/upload",
        headers=headers_a,
        files={"file": ("malware.txt", b"not an image", "text/plain")},
    )
    assert bad.status_code == 400

    # Upload valid blue shirt image without forced category -> checks CV colour extraction
    up = client.post(
        "/api/wardrobe/upload",
        headers=headers_a,
        files={"file": ("my_blue_shirt.png", make_png_bytes(rgb=(62, 114, 178)), "image/png")},
        data={"price": "99.0"},
    )
    assert up.status_code == 201, up.text
    payload = up.json()
    assert payload["analysis"]["dominant_colour"] == "blue"
    assert payload["analysis"]["is_ai_model_prediction"] is False
    assert payload["item"]["category"] == "Shirt"
    item_id = payload["item"]["id"]

    # Verify newly added Hoodie and Shorts categories work end-to-end
    hoodie = client.post(
        "/api/wardrobe/upload",
        headers=headers_a,
        files={"file": ("grey_hoodie.png", make_png_bytes(rgb=(132, 132, 132)), "image/png")},
    )
    assert hoodie.status_code == 201, hoodie.text
    assert hoodie.json()["item"]["category"] == "Hoodie"

    shorts = client.post(
        "/api/wardrobe/upload",
        headers=headers_a,
        files={"file": ("chino_shorts.png", make_png_bytes(rgb=(210, 190, 165)), "image/png")},
    )
    assert shorts.status_code == 201, shorts.text
    assert shorts.json()["item"]["category"] == "Shorts"

    # User B cannot read, edit, or delete User A's item
    assert client.get(f"/api/wardrobe/{item_id}", headers=headers_b).status_code == 404
    assert client.put(f"/api/wardrobe/{item_id}", headers=headers_b, json={"name": "Stolen"}).status_code == 404
    assert client.delete(f"/api/wardrobe/{item_id}", headers=headers_b).status_code == 404

    # User A updates & audits usage
    upd = client.put(f"/api/wardrobe/{item_id}", headers=headers_a, json={"increment_usage": True})
    assert upd.status_code == 200
    assert upd.json()["usage_count"] == 1

    audit = client.get("/api/wardrobe/audit", headers=headers_a)
    assert audit.status_code == 200
    assert audit.json()["total_items"] == 3
    assert len(audit.json()["underused_items"]) == 3


def test_recommendations_exclude_unavailable_and_score_top_five(client, monkeypatch):
    # Force deterministic offline weather without external HTTP delay
    from app.services import weather_service
    monkeypatch.setattr(weather_service, "_fetch_openweather", lambda _loc: None)
    monkeypatch.setattr(weather_service, "_fetch_open_meteo", lambda _loc: None)

    token = _register_and_login(client, "Stylist User", "rec@test.dev")
    headers = {"Authorization": f"Bearer {token}"}
    items = _seed_user_wardrobe(client, headers)

    # Mark burgundy dress unavailable and assert it never appears
    dress = next(i for i in items if i["category"] == "Dress")
    client.put(f"/api/wardrobe/{dress['id']}", headers=headers, json={"is_available": False})

    rec = client.post(
        "/api/recommendations/generate",
        headers=headers,
        json={"occasion": "Office", "location": "Paris"},
    )
    assert rec.status_code == 200, rec.text
    data = rec.json()
    assert len(data["recommendations"]) == 5

    for outfit in data["recommendations"]:
        assert 0 <= outfit["compatibility_score"] <= 100
        assert dress["id"] not in outfit["selected_clothing_item_ids"]
        assert len(outfit["clothing_images"]) == len(outfit["selected_clothing_item_ids"])
        assert "colour_compatibility" in outfit["score_breakdown"]

    # Check history & detail endpoint
    hist = client.get("/api/recommendations/history", headers=headers)
    assert hist.status_code == 200
    assert len(hist.json()) == 5

    first_id = data["recommendations"][0]["outfit_id"]
    detail = client.get(f"/api/recommendations/{first_id}", headers=headers)
    assert detail.status_code == 200
    assert detail.json()["outfit_id"] == first_id


def test_favourites_feedback_weekly_planner_and_chatbot(client, monkeypatch):
    from app.services import weather_service
    monkeypatch.setattr(weather_service, "_fetch_openweather", lambda _loc: None)
    monkeypatch.setattr(weather_service, "_fetch_open_meteo", lambda _loc: None)

    token = _register_and_login(client, "Planner User", "plan@test.dev")
    headers = {"Authorization": f"Bearer {token}"}
    items = _seed_user_wardrobe(client, headers)
    owned_ids = {i["id"] for i in items}

    # Generate outfits
    rec = client.post(
        "/api/recommendations/generate",
        headers=headers,
        json={"occasion": "College", "location": "London"},
    )
    assert rec.status_code == 200
    outfit_a = rec.json()["recommendations"][0]["outfit_id"]
    outfit_b = rec.json()["recommendations"][1]["outfit_id"]

    # Favourites CRUD
    fav_add = client.post(f"/api/favourites/{outfit_a}", headers=headers)
    assert fav_add.status_code == 201
    assert len(client.get("/api/favourites", headers=headers).json()) == 1
    assert client.delete(f"/api/favourites/{outfit_a}", headers=headers).status_code == 204
    assert len(client.get("/api/favourites", headers=headers).json()) == 0

    # Feedback
    fb = client.post(
        "/api/feedback",
        headers=headers,
        json={"outfit_id": outfit_a, "liked": True, "rating": 5, "comment": "Great blue & beige balance"},
    )
    assert fb.status_code == 201

    # Weekly planner (7 days, unique combinations)
    plan_res = client.post("/api/planner/generate", headers=headers, json={"location": "Paris"})
    assert plan_res.status_code == 200, plan_res.text
    plans = plan_res.json()
    assert len(plans) == 7
    outfit_ids = [p["outfit"]["outfit_id"] for p in plans]
    assert len(set(outfit_ids)) == 7

    # Manual update on day 1
    upd_plan = client.put(
        f"/api/planner/{plans[0]['plan_id']}",
        headers=headers,
        json={"outfit_id": outfit_b, "notes": "Manual swap for presentation"},
    )
    assert upd_plan.status_code == 200
    assert upd_plan.json()["outfit"]["outfit_id"] == outfit_b

    # Chatbot uses only user's actual wardrobe items
    chat = client.post(
        "/api/chat",
        headers=headers,
        json={"message": "Suggest an outfit with my blue shirt for a college farewell"},
    )
    assert chat.status_code == 200, chat.text
    chat_body = chat.json()
    assert chat_body["suggested_outfit"] is not None
    assert set(chat_body["referenced_item_ids"]).issubset(owned_ids)
    blue_shirt = next(i for i in items if i["name"] == "Blue Shirt")
    assert blue_shirt["id"] in chat_body["referenced_item_ids"]

    # Weather endpoint
    wth = client.get("/api/weather?location=London", headers=headers)
    assert wth.status_code == 200
    assert wth.json()["is_rain"] is True
