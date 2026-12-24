import asyncio

from app.errors import AppError


class Limiter:
    """Bounded concurrency with a queue timeout and an execution timeout."""

    def __init__(self, slots: int, queue_timeout: float, run_timeout: float):
        self._sem = asyncio.Semaphore(slots)
        self.queue_timeout, self.run_timeout = queue_timeout, run_timeout

    async def _run(self, make_awaitable, cancel_on_timeout: bool):
        try:
            await asyncio.wait_for(self._sem.acquire(), self.queue_timeout)
        except asyncio.TimeoutError:
            raise AppError(503, "busy", "The service is busy. Try again shortly.") from None
        task = asyncio.ensure_future(make_awaitable())

        def done(finished):
            self._sem.release()
            if not finished.cancelled():
                finished.exception()  # mark as retrieved

        task.add_done_callback(done)
        try:
            return await asyncio.wait_for(asyncio.shield(task), self.run_timeout)
        except asyncio.TimeoutError:
            if cancel_on_timeout:
                task.cancel()
            raise AppError(504, "timeout", "Processing took too long.") from None

    async def thread(self, func, *args):
        # A thread cannot be killed, so its slot stays taken until it finishes.
        return await self._run(lambda: asyncio.to_thread(func, *args), False)

    async def coroutine(self, make_coroutine):
        return await self._run(make_coroutine, True)
