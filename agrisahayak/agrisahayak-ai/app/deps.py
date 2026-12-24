from dataclasses import dataclass

from fastapi import Request

from app.services.advisor import Advisor
from app.services.gemini import GeminiClient
from app.services.leaf_vision import VisionLeafService
from app.services.limiter import Limiter


@dataclass
class Services:
    settings: object
    llm: object
    gemini: GeminiClient
    advisor: Advisor
    vision: VisionLeafService
    ml: Limiter
    llm_limit: Limiter


def build_services(settings, llm=None, embeddings=None, gemini=None) -> Services:
    gemini = gemini or GeminiClient(settings)
    llm = llm or gemini
    ml = Limiter(settings.ml_concurrency, settings.queue_timeout_seconds, settings.ml_timeout_seconds)
    llm_limit = Limiter(settings.llm_concurrency, settings.queue_timeout_seconds, settings.llm_timeout_seconds)
    return Services(
        settings=settings, llm=llm, gemini=gemini,
        advisor=Advisor(settings, llm, ml, llm_limit, embeddings),
        vision=VisionLeafService(settings, ml, llm_limit, gemini),
        ml=ml, llm_limit=llm_limit,
    )


def get_services(request: Request) -> Services:
    return request.app.state.services
