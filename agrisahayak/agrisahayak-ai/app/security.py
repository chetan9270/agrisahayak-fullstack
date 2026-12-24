import hmac

from starlette.responses import JSONResponse

FORM_OVERHEAD = 64 * 1024


def _error(status: int, code: str, message: str) -> JSONResponse:
    return JSONResponse({"error": {"code": code, "message": message}}, status_code=status)


class GuardMiddleware:
    """Checks the service key and caps request size before anything is parsed."""

    def __init__(self, app, settings):
        self.app, self.settings = app, settings

    def _limit(self, path: str) -> int:
        if path == "/leaf-analysis":
            return self.settings.max_image_bytes + FORM_OVERHEAD
        if path in ("/voice", "/transcribe"):
            return self.settings.max_audio_bytes + FORM_OVERHEAD
        return FORM_OVERHEAD

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http":
            return await self.app(scope, receive, send)
        headers = dict(scope["headers"])
        path = scope["path"]
        key = self.settings.service_api_key
        if key and path != "/health":
            if not hmac.compare_digest(headers.get(b"x-service-key", b""), key.encode()):
                return await _error(401, "unauthorized", "Invalid service key.")(scope, receive, send)

        # Buffer the body (bounded), then replay it to the application.
        limit, body, more = self._limit(path), bytearray(), True
        while more:
            message = await receive()
            if message["type"] == "http.disconnect":
                return
            body.extend(message.get("body", b""))
            more = message.get("more_body", False)
            if len(body) > limit:
                return await _error(413, "payload_too_large", "Request body is too large.")(scope, receive, send)

        sent = False

        async def replay():
            nonlocal sent
            if not sent:
                sent = True
                return {"type": "http.request", "body": bytes(body), "more_body": False}
            return await receive()

        await self.app(scope, replay, send)
