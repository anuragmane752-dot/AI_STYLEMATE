# AI StyleMate — Backend, AI Recommendation Engine & Database

Complete FastAPI + SQLAlchemy + OpenCV/Scikit-learn backend for **AI StyleMate**, an AI-based outfit recommendation and digital wardrobe platform.

## Project Folder Structure

```text
backend/
├── app/
│   ├── __init__.py
│   ├── main.py                      # FastAPI application, CORS, Swagger, static uploads, lifespan
│   ├── seed.py                      # Idempotent demo user, preferences & starter wardrobe seeder
│   ├── core/
│   │   ├── __init__.py
│   │   ├── config.py                # Environment-based Settings via pydantic-settings
│   │   ├── database.py              # SQLite / PostgreSQL SQLAlchemy engine & session lifecycle
│   │   └── security.py              # bcrypt password hashing & PyJWT token utilities
│   ├── models/
│   │   ├── __init__.py
│   │   ├── user.py                  # Users, UserPreferences, RevokedToken
│   │   ├── wardrobe.py              # WardrobeItems
│   │   ├── outfit.py                # Outfits, OutfitItems, OutfitHistory
│   │   └── engagement.py            # Favourites, Feedback, WeeklyPlans, WeatherCache
│   ├── schemas/
│   │   ├── __init__.py
│   │   ├── auth.py                  # Register, Login, Token, UserOut, Logout
│   │   ├── profile.py               # ProfileOut, ProfileUpdateRequest
│   │   ├── wardrobe.py              # WardrobeItemOut, UploadAnalysis, AuditResponse
│   │   ├── recommendation.py        # RecommendationGenerateRequest/Response, OutfitHistory
│   │   ├── engagement.py            # Favourites, Feedback, WeeklyPlanner schemas
│   │   ├── chat.py                  # Chatbot request/response schemas
│   │   └── weather.py               # WeatherOut schema
│   ├── services/
│   │   ├── __init__.py
│   │   ├── file_service.py          # Secure upload validation (ext, MIME, Pillow verify, size cap)
│   │   ├── classifier_service.py    # OpenCV + Scikit-learn KMeans colour/pattern/category AI + API hook
│   │   ├── weather_service.py       # OpenWeatherMap / Open-Meteo + WeatherCache + offline fallback
│   │   ├── recommendation_service.py# 6-factor weighted outfit scoring & ranking engine
│   │   ├── planner_service.py       # 7-day non-repeating weekly outfit planner
│   │   └── chatbot_service.py       # NLP intent parser & wardrobe-grounded stylist chatbot
│   └── api/
│       ├── __init__.py
│       ├── deps.py                  # JWT Bearer auth & token revocation dependency
│       └── routes/
│           ├── __init__.py
│           ├── auth.py              # /api/auth/*
│           ├── profile.py           # /api/profile
│           ├── wardrobe.py          # /api/wardrobe/*
│           ├── recommendations.py   # /api/recommendations/*
│           ├── favourites.py        # /api/favourites/*
│           ├── feedback.py          # /api/feedback
│           ├── planner.py           # /api/planner/*
│           ├── chat.py              # /api/chat
│           └── weather.py           # /api/weather
├── tests/
│   ├── conftest.py
│   └── test_api.py
├── .env.example
├── requirements.txt
└── README.md
```

## AI Recommendation Scoring Formula

Each valid wardrobe combination (using only `is_available == True` items) is scored out of `100`:
- **Colour compatibility (`30%`)**: Complementary & neutral-anchored pairwise colour wheel harmony.
- **Occasion suitability (`25%`)**: Category, style, and occasion tag alignment across `College`, `Office`, `Interview`, `Wedding`, `Party`, `Travel`, `Casual`, and `Festivals`.
- **Weather suitability (`15%`)**: Temperature, rain, wind, and garment season/layering fit.
- **Personal preference (`15%`)**: User's favourite colours, preferred occasions, budget fit, and historical like/dislike feedback.
- **Style compatibility (`10%`)**: Stylistic cohesion across pieces and user style preferences.
- **Clothing usage frequency (`5%`)**: Boosts underused garments to promote balanced wardrobe rotation.

## Installation & Running Locally

```powershell
cd backend
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements.txt
copy .env.example .env
# Edit .env and set a strong SECRET_KEY
uvicorn app.main:app --reload --port 8000
```

- **Swagger UI**: `http://localhost:8000/docs`
- **ReDoc**: `http://localhost:8000/redoc`
- **Seeded Demo Login**: `elena@stylemate.ai` / `StyleMate2026!`

## Running Tests

```powershell
cd backend
.venv\Scripts\python.exe -m pytest -v
```

## Switching to PostgreSQL

Update `DATABASE_URL` in `.env` (and install `psycopg[binary]`):

```env
DATABASE_URL=postgresql+psycopg://postgres:postgres@localhost:5432/ai_stylemate
```

## Sample API Requests & Responses

### 1. Register & Login
```bash
curl -X POST http://localhost:8000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"name":"Elena Vance","email":"elena.new@stylemate.ai","password":"Password123!","age":23}'

curl -X POST http://localhost:8000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"elena@stylemate.ai","password":"StyleMate2026!"}'
```
Response:
```json
{
  "access_token": "eyJhbGciOiJIUzI1NiIs...",
  "token_type": "bearer",
  "expires_in_minutes": 1440
}
```

### 2. Upload Wardrobe Image
```bash
curl -X POST http://localhost:8000/api/wardrobe/upload \
  -H "Authorization: Bearer <TOKEN>" \
  -F "file=@blue_shirt.png" \
  -F "name=Blue Oxford Shirt" \
  -F "price=120"
```

### 3. Generate Top 5 Recommendations
```bash
curl -X POST http://localhost:8000/api/recommendations/generate \
  -H "Authorization: Bearer <TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{"occasion":"Office","location":"Paris"}'
```
Response (excerpt):
```json
{
  "occasion": "Office",
  "location": "Paris",
  "weather_summary": "19°C, Mild & Breezy",
  "recommendations": [
    {
      "outfit_id": 1,
      "title": "White & Beige Office Edit",
      "compatibility_score": 94.6,
      "score_breakdown": {
        "colour_compatibility": 96.0,
        "occasion_suitability": 100.0,
        "weather_suitability": 92.0,
        "personal_preference": 92.0,
        "style_compatibility": 90.0,
        "usage_frequency": 88.9
      },
      "reason": "Combines white Crisp White Poplin Shirt, beige Beige Pleated Trousers, brown Cognac Leather Loafers..."
    }
  ]
}
```

### 4. AI Personal Stylist Chatbot
```bash
curl -X POST http://localhost:8000/api/chat \
  -H "Authorization: Bearer <TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{"message":"Suggest an outfit with my blue shirt for a college farewell"}'
```
