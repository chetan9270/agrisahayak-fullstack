from functools import lru_cache
from pathlib import Path

from pydantic import SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    app_env: str = "development"          # "production" requires service_api_key
    service_api_key: str = ""             # if set, callers must send X-Service-Key
    log_level: str = "INFO"

    documents_dir: Path = Path("data/documents")
    index_dir: Path = Path("data/index")
    # This model truncates input at 128 tokens, so keep chunks small.
    embedding_model: str = "sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2"
    chunk_size: int = 450
    chunk_overlap: int = 80
    top_k: int = 4
    fetch_k: int = 30
    min_score: float = 0.35               # cosine similarity; calibrate on your documents
    ocr_enabled: bool = False
    ocr_languages: str = "eng+hin+mar"
    tesseract_cmd: str = ""

    gemini_api_key: SecretStr = SecretStr("")
    gemini_model: str = "gemini-3.8-flash"
    gemini_tts_model: str = "gemini-3.8-flash-lite-tts"
    gemini_tts_voice: str = "Kore"
    gemini_thinking_level: str = "low"     # empty to omit
    gemini_max_output_tokens: int = 2048   # includes thinking tokens
    llm_timeout_seconds: float = 60
    llm_concurrency: int = 4
    ml_timeout_seconds: float = 120
    ml_concurrency: int = 1
    queue_timeout_seconds: float = 30

    max_image_bytes: int = 5 * 1024 * 1024
    min_image_side: int = 128
    max_image_side: int = 6000

    max_audio_bytes: int = 10 * 1024 * 1024
    max_audio_seconds: float = 60


@lru_cache
def get_settings() -> Settings:
    return Settings()
