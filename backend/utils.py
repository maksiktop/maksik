import os
import uuid

from fastapi import UploadFile, HTTPException
from PIL import Image
import io

from config import settings

ALLOWED_IMAGE_TYPES = {"image/jpeg", "image/png", "image/webp", "image/gif"}


async def save_avatar(file: UploadFile, subfolder: str) -> str:
    if file.content_type not in ALLOWED_IMAGE_TYPES:
        raise HTTPException(status_code=400, detail="Invalid image type. Use JPEG, PNG, WebP, or GIF.")

    content = await file.read()
    if len(content) > settings.MAX_AVATAR_SIZE:
        raise HTTPException(status_code=400, detail="File too large. Max 5MB.")

    img = Image.open(io.BytesIO(content))
    img = img.convert("RGB")

    max_size = (400, 400)
    img.thumbnail(max_size, Image.LANCZOS)

    upload_dir = os.path.join(settings.UPLOAD_DIR, "avatars", subfolder)
    os.makedirs(upload_dir, exist_ok=True)

    filename = f"{uuid.uuid4().hex}.webp"
    filepath = os.path.join(upload_dir, filename)
    img.save(filepath, "WEBP", quality=85)

    return f"/uploads/avatars/{subfolder}/{filename}"
