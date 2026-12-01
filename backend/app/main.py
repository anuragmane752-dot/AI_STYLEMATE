from contextlib import asynccontextmanager
from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from app.api.routes import (
    auth,
    chat,
    favourites,
    feedback,
    planner,
    profile,
    recommendations,
    wardrobe,
    weather,
)
from app.core.config import settings
from app.core.database import SessionLocal, init_db
from app.seed import seed_demo_data


@asynccontextmanager
async def lifespan(_app: FastAPI):
    init_db()
    settings.upload_path.mkdir(parents=True, exist_ok=True)
    if settings.SEED_DEMO_DATA:
        db = SessionLocal()
        try:
            seed_demo_data(db)
        finally:
            db.close()
    yield


app = FastAPI(
    title=settings.APP_NAME,
    version="1.0.0",
    description=(
        "AI StyleMate Backend API: Digital Wardrobe Management, Computer Vision Clothing "
        "Classification, 6-Factor Outfit Recommendation Engine, Weather Integration, "
        "Weekly Outfit Planner, and Personal AI Stylist Chatbot."
    ),
    docs_url="/docs",
    redoc_url="/redoc",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Serve uploaded clothing images securely from configured UPLOAD_DIR
settings.upload_path.mkdir(parents=True, exist_ok=True)
app.mount("/uploads", StaticFiles(directory=str(settings.upload_path)), name="uploads")


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(_request: Request, exc: RequestValidationError):
    return JSONResponse(
        status_code=422,
        content={
            "error": "Validation Error",
            "details": exc.errors(),
        },
    )


@app.exception_handler(HTTPException)
async def http_exception_handler(_request: Request, exc: HTTPException):
    return JSONResponse(
        status_code=exc.status_code,
        content={"detail": exc.detail},
        headers=exc.headers,
    )


@app.get("/health", tags=["Health"])
def health_check():
    return {"status": "ok", "app": settings.APP_NAME, "env": settings.APP_ENV}


app.include_router(auth.router)
app.include_router(profile.router)
app.include_router(wardrobe.router)
app.include_router(recommendations.router)
app.include_router(favourites.router)
app.include_router(feedback.router)
app.include_router(planner.router)
app.include_router(chat.router)
app.include_router(weather.router)

# Serve frontend static files when present alongside the backend directory
FRONTEND_DIR = settings.upload_path.parent.parent / "frontend"
if (FRONTEND_DIR / "index.html").is_file():
    app.mount("/", StaticFiles(directory=str(FRONTEND_DIR), html=True), name="frontend")
