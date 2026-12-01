# AI StyleMate — Full-Stack AI-Based Outfit Recommendation System

A full-stack **AI-Based Outfit Recommendation System** pairing a **Warm Atelier** responsive frontend (with Axios + JWT auth) and a **Python / FastAPI / SQLAlchemy / OpenCV / Scikit-learn** backend.

## Project Folder Structure

```text
ai-stylemate/
├── frontend/
│   ├── index.html                  # Warm Atelier UI shell, Tailwind CDN & Axios
│   ├── styles.css                  # Editorial typography, moodboard canvas & animations
│   ├── .env.example                # Frontend API base URL configuration
│   └── js/
│       ├── env.js                  # Runtime environment config (VITE_API_BASE_URL)
│       ├── api.js                  # Central Axios client with JWT & error interceptors
│       ├── store.js                # Full-stack session, wardrobe, planner & chat state
│       ├── ui.js                   # Header, navigation, safe image & toast helpers
│       ├── modals.js               # Upload + AI review, edit, profile, canvas & plan modals
│       ├── app.js                  # Router & event orchestration
│       └── views/
│           ├── auth.js             # Login / Register & Demo quick-entry view
│           ├── home.js             # Atelier Daily Edit dashboard
│           ├── wardrobe.js         # Curated Vault with filters & usage tracking
│           ├── recommend.js        # 6-factor AI outfit scoring feed
│           ├── stylist.js          # Wardrobe-grounded AI personal stylist chat
│           └── planner.js          # 7-day non-repeating weekly outfit planner
├── backend/
│   ├── app/
│   │   ├── main.py                 # FastAPI app, CORS, Swagger, uploads & static mount
│   │   ├── seed.py                 # Idempotent demo user & starter wardrobe seeder
│   │   ├── core/                   # config.py, database.py, security.py
│   │   ├── models/                 # Users, UserPreferences, WardrobeItems, Outfits, etc.
│   │   ├── schemas/                # Pydantic request/response contracts
│   │   ├── services/               # Classifier, 6-factor Recommender, Weather, Planner, Chat
│   │   └── api/routes/             # Auth, Profile, Wardrobe, Recommendations, Planner, Chat
│   ├── tests/
│   │   ├── conftest.py
│   │   └── test_api.py
│   ├── .env.example
│   ├── requirements.txt
│   └── README.md
└── README.md
```

---

## Environment Configuration

### Backend (`backend/.env`)
Copy `backend/.env.example` to `backend/.env`:
```env
SECRET_KEY=replace-with-a-secure-64-char-random-secret-key
DATABASE_URL=sqlite:///./ai_stylemate.db
CORS_ORIGINS=http://localhost:3000,http://localhost:5173,http://127.0.0.1:5173,http://localhost:8000,http://127.0.0.1:8000
UPLOAD_DIR=uploads
MAX_UPLOAD_SIZE_MB=5
OPENWEATHER_API_KEY=
SEED_DEMO_DATA=true
```
For PostgreSQL, replace `DATABASE_URL` with `postgresql+psycopg://postgres:postgres@localhost:5432/ai_stylemate`.

### Frontend (`frontend/.env`)
Copy `frontend/.env.example` to `frontend/.env` and align `frontend/js/env.js`:
```env
VITE_API_BASE_URL=http://127.0.0.1:8000
VITE_APP_NAME="AI StyleMate"
```

---

## Installation & Running Independently

### 1. Start the Backend (Port 8000)
```powershell
cd backend
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements.txt
copy .env.example .env
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```
- Database tables are initialized automatically on startup via `init_db()`.
- Seeded demo account: `elena@stylemate.ai` / `StyleMate2026!`.
- Swagger API documentation: `http://127.0.0.1:8000/docs`.

### 2. Start the Frontend Independently (Port 5173)
```powershell
cd frontend
python -m http.server 5173
```
Open **`http://127.0.0.1:5173/`** in your browser. (Alternatively, the FastAPI backend also serves the frontend directly at `http://127.0.0.1:8000/`.)

---

## API Overview

| Domain | Endpoints |
| :--- | :--- |
| **Auth** | `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me` |
| **Profile** | `GET /api/profile`, `PUT /api/profile` |
| **Wardrobe** | `POST /api/wardrobe/upload`, `GET /api/wardrobe`, `GET /api/wardrobe/audit`, `GET/PUT/DELETE /api/wardrobe/{item_id}` |
| **Recommendations** | `POST /api/recommendations/generate`, `GET /api/recommendations/history`, `GET /api/recommendations/{outfit_id}` |
| **Favourites & Feedback** | `POST/DELETE /api/favourites/{outfit_id}`, `GET /api/favourites`, `POST /api/feedback` |
| **Weekly Planner** | `POST /api/planner/generate`, `GET /api/planner`, `PUT /api/planner/{plan_id}` |
| **Stylist & Weather** | `POST /api/chat`, `GET /api/weather` |

---

## Running Backend Tests

```powershell
cd backend
.\.venv\Scripts\python.exe -m pytest -v
```

---

## Troubleshooting

- **Backend server unavailable banner in frontend**: Confirm `uvicorn app.main:app` is running on `127.0.0.1:8000` and `http://127.0.0.1:8000/health` returns `{"status": "ok"}`.
- **CORS error when running frontend on port 5173**: Verify `http://127.0.0.1:5173` and `http://localhost:5173` are listed in `backend/.env` under `CORS_ORIGINS`.
- **Image upload fails (400 / 413)**: Only `.jpg`, `.jpeg`, `.png`, and `.webp` images up to `5 MB` are accepted; non-image files are rejected by Pillow verification.
- **401 Unauthorized**: Tokens expire after `ACCESS_TOKEN_EXPIRE_MINUTES` or upon logout; sign in again to obtain a fresh JWT.
- **No suitable outfit found**: Ensure your wardrobe has at least two compatible available items (`is_available = true`), e.g. a `Shirt`/`T-shirt` + `Trousers`/`Jeans`/`Skirt`, or a `Dress`.
