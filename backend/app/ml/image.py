import base64
import binascii

import cv2
import numpy as np
from fastapi import HTTPException

from app.core.config import Settings


def decode_image(encoded: str, settings: Settings) -> np.ndarray:
    content = encoded.split(",", maxsplit=1)[-1]
    max_encoded_bytes = ((settings.max_image_bytes + 2) // 3) * 4
    if len(content) > max_encoded_bytes:
        raise HTTPException(
            status_code=413,
            detail=f"Image must be between 1 byte and {settings.max_image_bytes} bytes.",
        )
    try:
        raw = base64.b64decode(content, validate=True)
    except (binascii.Error, ValueError) as exc:
        raise HTTPException(status_code=422, detail="Image must be valid base64.") from exc
    if not raw or len(raw) > settings.max_image_bytes:
        raise HTTPException(
            status_code=413,
            detail=f"Image must be between 1 byte and {settings.max_image_bytes} bytes.",
        )
    image = cv2.imdecode(np.frombuffer(raw, dtype=np.uint8), cv2.IMREAD_COLOR)
    if image is None:
        raise HTTPException(status_code=422, detail="Image could not be decoded.")
    height, width = image.shape[:2]
    if width > settings.max_image_dimension or height > settings.max_image_dimension:
        raise HTTPException(status_code=413, detail="Image dimensions exceed the configured limit.")
    return image
