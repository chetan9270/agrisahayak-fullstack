import time
import uuid

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException

from app.config import Settings, get_settings
from app.deps import Services, build_services
from app.errors import AppError
from app.logging_setup import safe_trace, setup_logging
from app.routers import advisory, chat, health, leaf, voice
from app.security import GuardMiddleware


def error_response(status: int, code: str, message: str, **extra) -> JSONResponse:
    return JSONResponse({"error": {"code": code, "message": message, **extra}}, status_code=status)


def create_app(settings: Settings | None = None, services: Services | None = None) -> FastAPI:
    settings = settings or get_settings()
    if settings.app_env == "production" and len(settings.service_api_key) < 32:
        raise RuntimeError("SERVICE_API_KEY of at least 32 characters is required in production.")
    logger = setup_logging(settings.log_level)
    production = settings.app_env == "production"
    app = FastAPI(title="AgriSahayak AI Service", version="1.0.0",
                  docs_url=None if production else "/docs", redoc_url=None,
                  openapi_url=None if production else "/openapi.json")
    app.state.services = services or build_services(settings)

    @app.middleware("http")
    async def log_requests(request: Request, call_next):
        request_id, start = uuid.uuid4().hex[:12], time.perf_counter()
        try:
            response = await call_next(request)
        except Exception as exc:
            logger.error("unhandled_error", extra={"fields": {
                "requestId": request_id, "type": type(exc).__name__, "trace": safe_trace(exc)}})
            response = error_response(500, "internal_error", "Unexpected server error.")
        response.headers["X-Request-ID"] = request_id
        logger.info("request", extra={"fields": {
            "requestId": request_id, "method": request.method, "path": request.url.path,
            "status": response.status_code, "ms": round((time.perf_counter() - start) * 1000)}})
        return response

    app.add_middleware(GuardMiddleware, settings=settings)

    @app.exception_handler(AppError)
    async def on_app_error(_, exc: AppError):
        return error_response(exc.status, exc.code, exc.message)

    @app.exception_handler(RequestValidationError)
    async def on_invalid(_, exc: RequestValidationError):
        fields = [".".join(str(p) for p in e["loc"]) for e in exc.errors()]  # never echo input
        return error_response(422, "validation_error", "Invalid request.", fields=fields)

    @app.exception_handler(HTTPException)
    async def on_http(_, exc: HTTPException):
        return error_response(exc.status_code, "http_error", str(exc.detail))

    for module in (health, chat, advisory, leaf, voice):
        app.include_router(module.router)
    return app


app = create_app()
