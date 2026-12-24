"""Validation of uploaded leaf photos."""
import io
import warnings

from PIL import Image, ImageOps

from app.errors import AppError

FORMATS = {"JPEG", "PNG", "WEBP"}

def load_image(data: bytes, settings) -> Image.Image:
    if not data:
        raise AppError(422, "invalid_image", "The image is empty.")
    if len(data) > settings.max_image_bytes:
        raise AppError(413, "payload_too_large", "The image is too large.")
    try:
        with warnings.catch_warnings():
            warnings.simplefilter("error", Image.DecompressionBombWarning)
            image = Image.open(io.BytesIO(data))
            if image.format not in FORMATS:
                raise AppError(415, "unsupported_media", "Only JPEG, PNG and WEBP images are accepted.")
            low, high = settings.min_image_side, settings.max_image_side
            if not (low <= image.width <= high and low <= image.height <= high):
                raise AppError(422, "invalid_dimensions", f"Each image side must be {low} to {high} pixels.")
            image.load()
            return ImageOps.exif_transpose(image).convert("RGB")
    except AppError:
        raise
    except Exception:
        raise AppError(415, "unsupported_media", "The file is not a readable image.") from None
