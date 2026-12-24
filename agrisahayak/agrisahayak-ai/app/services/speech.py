import io
import wave

import numpy as np

from app.services.audio import SAMPLE_RATE


def to_wav(samples: np.ndarray) -> bytes:
    """Sends Gemini a clean, length-checked WAV instead of the uploaded file."""
    buffer = io.BytesIO()
    with wave.open(buffer, "wb") as out:
        out.setnchannels(1)
        out.setsampwidth(2)
        out.setframerate(SAMPLE_RATE)
        out.writeframes((np.clip(samples, -1, 1) * 32767).astype("<i2").tobytes())
    return buffer.getvalue()
