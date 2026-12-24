class AppError(Exception):
    """An expected failure that is returned to the caller as a JSON error."""

    def __init__(self, status: int, code: str, message: str):
        super().__init__(message)
        self.status, self.code, self.message = status, code, message


def unavailable(code: str, message: str) -> AppError:
    return AppError(503, code, message)
