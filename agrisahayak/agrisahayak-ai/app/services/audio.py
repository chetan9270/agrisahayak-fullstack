import io

import av
import numpy as np

from app.errors import AppError

SAMPLE_RATE = 16000
CONTAINERS = {"wav", "mp3", "ogg", "flac", "aac", "amr", "mov", "mp4", "m4a", "webm", "matroska"}


def decode_audio(data: bytes, settings) -> np.ndarray:
    """Decodes in memory to 16 kHz mono and stops as soon as the limit is passed."""
    if not data:
        raise AppError(422, "invalid_audio", "The audio file is empty.")
    if len(data) > settings.max_audio_bytes:
        raise AppError(413, "payload_too_large", "The audio file is too large.")
    limit = int(settings.max_audio_seconds * SAMPLE_RATE)
    chunks, total = [], 0
    try:
        with av.open(io.BytesIO(data), mode="r") as container:
            if not CONTAINERS & set(container.format.name.split(",")) or not container.streams.audio:
                raise ValueError("format")
            resampler = av.AudioResampler(format="s16", layout="mono", rate=SAMPLE_RATE)
            for frame in container.decode(audio=0):
                for out in resampler.resample(frame):
                    samples = out.to_ndarray().reshape(-1)
                    chunks.append(samples)
                    total += samples.size
                if total > limit:
                    raise AppError(413, "audio_too_long",
                                   f"Audio must be at most {settings.max_audio_seconds:g} seconds.")
            chunks.extend(o.to_ndarray().reshape(-1) for o in resampler.resample(None))
    except AppError:
        raise
    except Exception:
        raise AppError(415, "unsupported_media", "The file is not readable audio.") from None
    if not chunks:
        raise AppError(422, "invalid_audio", "The audio contains no sound data.")
    return np.concatenate(chunks).astype("float32") / 32768.0
