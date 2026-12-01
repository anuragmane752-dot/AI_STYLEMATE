from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple
import cv2
import httpx
import numpy as np
from PIL import Image
from sklearn.cluster import KMeans
from app.core.config import settings
from app.schemas.wardrobe import CLOTHING_CATEGORIES

# Reference palette for mapping RGB clusters to clean clothing colour names
NAMED_COLOURS: Dict[str, Tuple[int, int, int]] = {
    "black": (25, 24, 24),
    "white": (245, 245, 243),
    "cream": (235, 224, 205),
    "beige": (210, 190, 165),
    "camel": (178, 138, 98),
    "brown": (110, 74, 52),
    "grey": (132, 132, 132),
    "navy": (32, 49, 82),
    "blue": (62, 114, 178),
    "sky blue": (132, 182, 225),
    "olive": (104, 114, 78),
    "green": (58, 128, 84),
    "red": (182, 48, 52),
    "burgundy": (118, 34, 48),
    "pink": (222, 152, 170),
    "yellow": (222, 188, 72),
    "orange": (212, 116, 56),
    "purple": (118, 74, 146),
}

FILENAME_CATEGORY_HINTS: Dict[str, str] = {
    "shirt": "Shirt",
    "poplin": "Shirt",
    "blouse": "Shirt",
    "tshirt": "T-shirt",
    "t-shirt": "T-shirt",
    "tee": "T-shirt",
    "short": "Shorts",
    "jean": "Jeans",
    "denim": "Jeans",
    "trouser": "Trousers",
    "pant": "Trousers",
    "slack": "Trousers",
    "chino": "Trousers",
    "shoe": "Shoes",
    "loafer": "Shoes",
    "sneaker": "Shoes",
    "boot": "Shoes",
    "heel": "Shoes",
    "jacket": "Jacket",
    "blazer": "Jacket",
    "coat": "Jacket",
    "trench": "Jacket",
    "hoodie": "Hoodie",
    "sweatshirt": "Hoodie",
    "dress": "Dress",
    "gown": "Dress",
    "skirt": "Skirt",
    "scarf": "Accessories",
    "bag": "Accessories",
    "belt": "Accessories",
    "watch": "Accessories",
    "hat": "Accessories",
    "sunglass": "Accessories",
}


def _nearest_colour_name(rgb: Tuple[int, int, int]) -> str:
    r, g, b = rgb
    best_name = "beige"
    best_dist = float("inf")
    for name, (cr, cg, cb) in NAMED_COLOURS.items():
        dist = (r - cr) ** 2 + (g - cg) ** 2 + (b - cb) ** 2
        if dist < best_dist:
            best_dist = dist
            best_name = name
    return best_name


def extract_dominant_colours(image_path: Path, k: int = 3) -> Tuple[str, List[str], List[str]]:
    """Use OpenCV + Scikit-learn KMeans on the foreground center region to extract dominant colours."""
    with Image.open(image_path) as pil_img:
        rgb_img = pil_img.convert("RGB")
        rgb_img.thumbnail((200, 200))
        arr = np.array(rgb_img)

    h, w, _ = arr.shape
    # Crop inner 70% to minimize studio wall/background bias while keeping garment centered
    y0, y1 = int(h * 0.15), max(int(h * 0.85), int(h * 0.15) + 1)
    x0, x1 = int(w * 0.15), max(int(w * 0.85), int(w * 0.15) + 1)
    center = arr[y0:y1, x0:x1]
    pixels = center.reshape(-1, 3)

    # Filter extreme near-white studio backdrop unless image is predominantly white
    non_backdrop = pixels[np.sum(pixels, axis=1) < 735]
    sample_pixels = non_backdrop if len(non_backdrop) >= max(50, int(len(pixels) * 0.15)) else pixels

    n_clusters = min(k, len(np.unique(sample_pixels, axis=0)))
    if n_clusters <= 1:
        mean_rgb = tuple(int(v) for v in np.mean(sample_pixels, axis=0))
        name = _nearest_colour_name(mean_rgb)
        hex_code = "#{:02x}{:02x}{:02x}".format(*mean_rgb)
        return name, [name], [hex_code]

    kmeans = KMeans(n_clusters=n_clusters, n_init=5, random_state=42)
    labels = kmeans.fit_predict(sample_pixels)
    counts = np.bincount(labels)
    ordered_idx = np.argsort(-counts)

    names: List[str] = []
    hexes: List[str] = []
    for idx in ordered_idx:
        rgb = tuple(int(np.clip(c, 0, 255)) for c in kmeans.cluster_centers_[idx])
        cname = _nearest_colour_name(rgb)
        if cname not in names:
            names.append(cname)
        hexes.append("#{:02x}{:02x}{:02x}".format(*rgb))

    primary_name = names[0] if names else "beige"
    return primary_name, names, hexes


def detect_pattern_opencv(image_path: Path) -> str:
    """Analyze edge gradients and local variance with OpenCV to detect garment pattern."""
    img = cv2.imread(str(image_path))
    if img is None:
        return "solid"
    img = cv2.resize(img, (180, 180))
    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)

    # Center crop
    crop = gray[25:155, 25:155]
    gx = cv2.Sobel(crop, cv2.CV_64F, 1, 0, ksize=3)
    gy = cv2.Sobel(crop, cv2.CV_64F, 0, 1, ksize=3)

    ex = float(np.mean(np.abs(gx)))
    ey = float(np.mean(np.abs(gy)))
    std_val = float(np.std(crop))

    if std_val < 18.0 and (ex + ey) < 22.0:
        return "solid"
    if ex > 1.55 * max(ey, 1.0) or ey > 1.55 * max(ex, 1.0):
        return "striped"
    if ex > 16.0 and ey > 16.0 and std_val > 34.0:
        return "checkered"
    if std_val > 38.0:
        return "printed"
    return "textured"


def _heuristic_category(
    image_path: Path,
    original_filename: str,
    dominant_colour: str,
    pattern: str,
) -> Tuple[str, float]:
    """Fallback OpenCV contour aspect-ratio + filename cue classifier."""
    lower_name = (original_filename or "").lower()
    for token, category in FILENAME_CATEGORY_HINTS.items():
        if token in lower_name:
            return category, 0.91

    img = cv2.imread(str(image_path))
    if img is None:
        return "Shirt", 0.55

    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    blur = cv2.GaussianBlur(gray, (5, 5), 0)
    edges = cv2.Canny(blur, 40, 130)
    contours, _ = cv2.findContours(edges, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)

    aspect_ratio = img.shape[0] / max(img.shape[1], 1)
    fill_ratio = 0.5
    if contours:
        largest = max(contours, key=cv2.contourArea)
        x, y, cw, ch = cv2.boundingRect(largest)
        if cw > 0 and ch > 0:
            aspect_ratio = ch / cw
            fill_ratio = cv2.contourArea(largest) / max(float(cw * ch), 1.0)

    # Geometric & color-guided classification across the 9 supported categories
    if aspect_ratio < 0.78:
        return ("Shoes", 0.72) if fill_ratio > 0.35 else ("Accessories", 0.68)
    if aspect_ratio > 1.65:
        if dominant_colour in {"navy", "blue", "black"} and pattern == "solid":
            return "Jeans", 0.71
        return "Trousers", 0.70
    if aspect_ratio > 1.32:
        return "Dress", 0.67
    if dominant_colour in {"black", "camel", "olive", "brown"} and pattern in {"textured", "checkered"}:
        return "Jacket", 0.69
    if pattern == "printed":
        return "T-shirt", 0.66
    return "Shirt", 0.68


def _try_external_vision_api(image_path: Path) -> Optional[Tuple[str, float]]:
    """Optional external pretrained vision API hook when VISION_API_URL is configured."""
    if not settings.VISION_API_URL:
        return None
    try:
        headers = {}
        if settings.VISION_API_KEY:
            headers["Authorization"] = f"Bearer {settings.VISION_API_KEY}"
        with open(image_path, "rb") as fh:
            resp = httpx.post(
                settings.VISION_API_URL,
                headers=headers,
                files={"file": (image_path.name, fh, "image/jpeg")},
                timeout=6.0,
            )
        if resp.status_code == 200:
            payload = resp.json()
            cat = payload.get("category")
            conf = float(payload.get("confidence", 0.85))
            if cat in CLOTHING_CATEGORIES:
                return cat, min(max(conf, 0.0), 1.0)
    except Exception:
        return None
    return None


def _infer_season(category: str, dominant_colour: str, pattern: str) -> str:
    if category in {"Jacket", "Hoodie"}:
        return "winter" if dominant_colour in {"black", "brown", "camel", "navy"} else "autumn"
    if category in {"Dress", "Skirt"}:
        return "summer" if dominant_colour in {"white", "pink", "yellow", "sky blue"} else "spring"
    if category in {"T-shirt", "Shorts"}:
        return "summer"
    if pattern == "textured":
        return "autumn"
    return "all-season"


def analyze_clothing_image(
    image_path: Path,
    original_filename: str = "",
    user_category: Optional[str] = None,
) -> Dict[str, Any]:
    """Analyze an uploaded garment image and return category, colours, pattern, season, and attributes."""
    primary_colour, colour_names, hex_palette = extract_dominant_colours(image_path)
    secondary_colour = colour_names[1] if len(colour_names) > 1 else None
    pattern = detect_pattern_opencv(image_path)

    classifier_source = "opencv-sklearn-heuristic-fallback"
    is_ai_model_prediction = False
    external = _try_external_vision_api(image_path)
    if user_category and user_category in CLOTHING_CATEGORIES:
        detected_category = user_category
        confidence = 1.0
        classifier_source = "user-selected"
    elif external is not None:
        detected_category, confidence = external
        classifier_source = "external-vision-api"
        is_ai_model_prediction = True
    else:
        detected_category, confidence = _heuristic_category(
            image_path=image_path,
            original_filename=original_filename,
            dominant_colour=primary_colour,
            pattern=pattern,
        )

    season = _infer_season(detected_category, primary_colour, pattern)
    with Image.open(image_path) as img:
        width, height = img.size

    return {
        "detected_category": detected_category,
        "confidence": round(confidence, 2),
        "dominant_colour": primary_colour,
        "secondary_colour": secondary_colour,
        "dominant_colours": colour_names,
        "pattern": pattern,
        "season": season,
        "attributes": {
            "hex_palette": hex_palette,
            "secondary_colour": secondary_colour,
            "resolution": f"{width}x{height}",
            "fabric_finish": "matte" if pattern in {"solid", "textured"} else "patterned",
        },
        "classifier_source": classifier_source,
        "is_ai_model_prediction": is_ai_model_prediction,
    }
