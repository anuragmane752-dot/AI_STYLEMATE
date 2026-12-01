from io import BytesIO
from pathlib import Path
from typing import Tuple
import uuid
from fastapi import HTTPException, UploadFile, status
from PIL import Image, UnidentifiedImageError
from app.core.config import settings

ALLOWED_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp"}
ALLOWED_CONTENT_TYPES = {"image/jpeg", "image/png", "image/webp"}
FORMAT_TO_EXT = {"JPEG": ".jpg", "PNG": ".png", "WEBP": ".webp"}


async def save_secure_upload(upload: UploadFile, user_id: int) -> Tuple[Path, str]:
    """Validate file type, image integrity, and size before writing safely under UPLOAD_DIR."""
    if not upload.filename:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded file must include a filename.",
        )

    ext = Path(upload.filename).suffix.lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unsupported file extension '{ext}'. Allowed: {', '.join(sorted(ALLOWED_EXTENSIONS))}.",
        )

    if upload.content_type and upload.content_type.lower() not in ALLOWED_CONTENT_TYPES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unsupported content type '{upload.content_type}'. Allowed: JPEG, PNG, WEBP.",
        )

    data = await upload.read()
    if not data:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Uploaded image is empty.")

    if len(data) > settings.max_upload_bytes:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"File exceeds maximum allowed size of {settings.MAX_UPLOAD_SIZE_MB} MB.",
        )

    # Verify image bytes using Pillow so spoofed non-image files are rejected
    try:
        with Image.open(BytesIO(data)) as img:
            img.verify()
        with Image.open(BytesIO(data)) as img_check:
            fmt = (img_check.format or "").upper()
            if fmt not in FORMAT_TO_EXT:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Uploaded image format must be JPEG, PNG, or WEBP.",
                )
            normalized_ext = FORMAT_TO_EXT[fmt]
    except HTTPException:
        raise
    except (UnidentifiedImageError, Exception) as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid or corrupted image file.",
        ) from exc

    user_dir = (settings.upload_path / f"user_{user_id}").resolve()
    base_dir = settings.upload_path.resolve()
    if base_dir not in user_dir.parents and user_dir != base_dir:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid upload path.")
    user_dir.mkdir(parents=True, exist_ok=True)

    safe_name = f"{uuid.uuid4().hex}{normalized_ext}"
    dest_path = (user_dir / safe_name).resolve()
    dest_path.write_bytes(data)

    relative_url = f"/uploads/user_{user_id}/{safe_name}"
    return dest_path, relative_url


def delete_uploaded_file(relative_url: str) -> None:
    """Safely remove an uploaded file if it resides inside the configured UPLOAD_DIR."""
    if not relative_url or not relative_url.startswith("/uploads/"):
        return
    rel = relative_url.removeprefix("/uploads/").lstrip("/")
    base_dir = settings.upload_path.resolve()
    target = (base_dir / rel).resolve()
    if base_dir in target.parents and target.is_file():
        target.unlink(missing_ok=True)
