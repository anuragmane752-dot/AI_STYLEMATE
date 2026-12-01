from pathlib import Path
from PIL import Image, ImageDraw
from sqlalchemy.orm import Session
from app.core.config import settings
from app.core.security import hash_password
from app.models.user import UserPreferences, Users
from app.models.wardrobe import WardrobeItems


SEED_ITEMS = [
    {
        "filename": "blue_oxford_shirt.png",
        "rgb": (62, 114, 178),
        "name": "Blue Oxford Shirt",
        "category": "Shirt",
        "colour": "blue",
        "pattern": "solid",
        "season": "all-season",
        "style": "smart casual",
        "occasion_tags": ["Office", "College", "Interview", "Casual"],
        "price": 120.0,
        "usage_count": 3,
    },
    {
        "filename": "white_poplin_shirt.png",
        "rgb": (244, 243, 240),
        "name": "Crisp White Poplin Shirt",
        "category": "Shirt",
        "colour": "white",
        "pattern": "solid",
        "season": "all-season",
        "style": "formal",
        "occasion_tags": ["Office", "Interview", "Wedding", "College"],
        "price": 135.0,
        "usage_count": 6,
    },
    {
        "filename": "cream_tee.png",
        "rgb": (235, 224, 205),
        "name": "Cream Supima T-Shirt",
        "category": "T-shirt",
        "colour": "cream",
        "pattern": "solid",
        "season": "summer",
        "style": "casual",
        "occasion_tags": ["Casual", "College", "Travel"],
        "price": 65.0,
        "usage_count": 5,
    },
    {
        "filename": "navy_jeans.png",
        "rgb": (34, 52, 86),
        "name": "Selvedge Navy Jeans",
        "category": "Jeans",
        "colour": "navy",
        "pattern": "solid",
        "season": "all-season",
        "style": "casual",
        "occasion_tags": ["College", "Casual", "Travel", "Party"],
        "price": 140.0,
        "usage_count": 8,
    },
    {
        "filename": "beige_trousers.png",
        "rgb": (208, 188, 162),
        "name": "Beige Pleated Trousers",
        "category": "Trousers",
        "colour": "beige",
        "pattern": "solid",
        "season": "all-season",
        "style": "formal",
        "occasion_tags": ["Office", "Interview", "Wedding", "Casual"],
        "price": 180.0,
        "usage_count": 2,
    },
    {
        "filename": "black_trousers.png",
        "rgb": (28, 27, 27),
        "name": "Black Tailored Trousers",
        "category": "Trousers",
        "colour": "black",
        "pattern": "solid",
        "season": "all-season",
        "style": "formal",
        "occasion_tags": ["Office", "Interview", "Party", "Wedding"],
        "price": 195.0,
        "usage_count": 4,
    },
    {
        "filename": "camel_blazer_jacket.png",
        "rgb": (176, 136, 96),
        "name": "Camel Wool Jacket",
        "category": "Jacket",
        "colour": "camel",
        "pattern": "textured",
        "season": "autumn",
        "style": "old money",
        "occasion_tags": ["Office", "Interview", "Travel", "Party"],
        "price": 320.0,
        "usage_count": 1,
    },
    {
        "filename": "brown_leather_loafers.png",
        "rgb": (110, 74, 52),
        "name": "Cognac Leather Loafers",
        "category": "Shoes",
        "colour": "brown",
        "pattern": "solid",
        "season": "all-season",
        "style": "smart casual",
        "occasion_tags": ["Office", "Interview", "College", "Casual", "Wedding"],
        "price": 210.0,
        "usage_count": 4,
    },
    {
        "filename": "burgundy_evening_dress.png",
        "rgb": (118, 34, 48),
        "name": "Burgundy Silk Midi Dress",
        "category": "Dress",
        "colour": "burgundy",
        "pattern": "solid",
        "season": "autumn",
        "style": "elegant",
        "occasion_tags": ["Party", "Wedding", "Festivals"],
        "price": 260.0,
        "usage_count": 1,
    },
    {
        "filename": "olive_skirt.png",
        "rgb": (104, 114, 78),
        "name": "Olive Satin Midi Skirt",
        "category": "Skirt",
        "colour": "olive",
        "pattern": "solid",
        "season": "spring",
        "style": "smart casual",
        "occasion_tags": ["College", "Casual", "Party", "Festivals"],
        "price": 115.0,
        "usage_count": 0,
    },
    {
        "filename": "cream_silk_scarf.png",
        "rgb": (228, 214, 192),
        "name": "Silk Foulard Scarf",
        "category": "Accessories",
        "colour": "cream",
        "pattern": "printed",
        "season": "all-season",
        "style": "old money",
        "occasion_tags": ["Office", "Wedding", "Travel", "Festivals"],
        "price": 85.0,
        "usage_count": 1,
    },
]


def _ensure_seed_image(seed_dir: Path, filename: str, rgb: tuple[int, int, int]) -> str:
    target = seed_dir / filename
    if not target.exists():
        img = Image.new("RGB", (320, 400), color=(248, 243, 238))
        draw = ImageDraw.Draw(img)
        draw.rounded_rectangle([40, 50, 280, 350], radius=24, fill=rgb)
        img.save(target, format="PNG")
    return f"/uploads/seed/{filename}"


def seed_demo_data(db: Session) -> None:
    """Create a demo user and starter wardrobe if not already present."""
    demo_email = "elena@stylemate.ai"
    existing = db.query(Users).filter(Users.email == demo_email).first()
    if existing:
        return

    user = Users(
        name="Elena Vance",
        email=demo_email,
        hashed_password=hash_password("StyleMate2026!"),
        age=24,
        is_active=True,
    )
    db.add(user)
    db.flush()

    prefs = UserPreferences(
        user_id=user.id,
        fashion_preferences="Quiet luxury, breathable natural fabrics, tailored silhouettes",
        favourite_colours=["camel", "navy", "cream", "beige", "blue"],
        preferred_styles=["old money", "minimalist", "smart casual", "formal"],
        preferred_occasions=["Office", "College", "Casual", "Party"],
        budget=800.0,
        default_location="Paris",
    )
    db.add(prefs)

    seed_dir = settings.upload_path / "seed"
    seed_dir.mkdir(parents=True, exist_ok=True)

    for entry in SEED_ITEMS:
        rel_url = _ensure_seed_image(seed_dir, entry["filename"], entry["rgb"])
        item = WardrobeItems(
            user_id=user.id,
            name=entry["name"],
            image_path=rel_url,
            category=entry["category"],
            colour=entry["colour"],
            dominant_colours=[entry["colour"]],
            pattern=entry["pattern"],
            season=entry["season"],
            style=entry["style"],
            occasion_tags=entry["occasion_tags"],
            attributes={"seeded": True, "hex_palette": ["#{:02x}{:02x}{:02x}".format(*entry["rgb"])]},
            price=entry["price"],
            is_available=True,
            usage_count=entry["usage_count"],
            classification_confidence=0.98,
        )
        db.add(item)

    db.commit()
