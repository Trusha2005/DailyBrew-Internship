"""Process-local limits for login attempts and paid customer chat."""

from collections import deque
from threading import Lock
from time import monotonic

from fastapi import HTTPException, Request
from starlette.responses import JSONResponse


class RequestLimiter:
    def __init__(self, *, per_client: int, total: int, window_seconds: int):
        self.per_client = per_client
        self.total = total
        self.window_seconds = window_seconds
        # The global cap also bounds memory across many clients.
        self.attempts = deque()
        self.lock = Lock()

    def check(self, request: Request) -> None:
        client = request.client.host if request.client else "unknown"
        with self.lock:
            now = monotonic()
            while self.attempts and self.attempts[0][0] <= now - self.window_seconds:
                self.attempts.popleft()
            client_attempts = sum(host == client for _, host in self.attempts)
            if len(self.attempts) >= self.total or client_attempts >= self.per_client:
                raise HTTPException(
                    status_code=429, detail="Too many requests. Please wait and try again.",
                    headers={"Retry-After": str(self.window_seconds)},
                )
            self.attempts.append((now, client))


class RequestBodyLimit:
    """Bound actual bytes before JSON parsing, including streamed requests."""

    def __init__(self, app, limits, *, ticket_status_limit):
        self.app = app
        self.limits = limits
        self.ticket_status_limit = ticket_status_limit

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http":
            return await self.app(scope, receive, send)
        path = scope["path"].rstrip("/")
        method = scope["method"]
        limit = self.limits.get(path) if method == "POST" else None
        if method == "PATCH" and path.startswith("/api/admin/tickets/") and path.endswith("/status"):
            limit = self.ticket_status_limit
        if limit is None:
            return await self.app(scope, receive, send)
        body = bytearray()
        while True:
            message = await receive()
            if message["type"] == "http.disconnect":
                return
            chunk = message.get("body", b"")
            if len(body) + len(chunk) > limit:
                response = JSONResponse({"detail": "Request body is too large."}, status_code=413)
                return await response(scope, receive, send)
            body.extend(chunk)
            if not message.get("more_body", False):
                break

        buffered = {"type": "http.request", "body": bytes(body)}

        async def receive_buffered():
            nonlocal buffered
            if buffered is None:
                return await receive()
            message = buffered
            buffered = None
            return message

        return await self.app(scope, receive_buffered, send)
