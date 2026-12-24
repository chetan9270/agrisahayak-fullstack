from fastapi import APIRouter, Depends
from fastapi.responses import JSONResponse

from app.deps import Services, get_services

router = APIRouter(tags=["health"])


@router.get("/health")
async def health():
    return {"status": "ok"}


@router.get("/ready")
async def ready(services: Services = Depends(get_services)):
    checks = {"index": await services.advisor.is_ready(), "gemini": await services.llm.is_ready()}
    ok = all(checks.values())
    return JSONResponse({"status": "ready" if ok else "not_ready", "checks": checks}, status_code=200 if ok else 503)
