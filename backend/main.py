"""FastAPI entry point for the Brew Buddy backend."""

import os
from urllib.parse import urlsplit

from fastapi import Depends, FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from backend.access import require_admin
from backend.auth.config import load_admin_settings
from backend.auth.dependencies import CSRF_HEADER
from backend.request_limits import RequestBodyLimit, RequestLimiter
from backend.routers import alerts, analytics, auth, chat, customer, knowledge, orders, tickets


DEFAULT_ORIGINS = "http://localhost:5173,http://127.0.0.1:5173"


def create_app() -> FastAPI:
    docs_enabled = os.getenv("BREW_BUDDY_API_DOCS", "true") == "true"
    app = FastAPI(
        title="Daily Brew API",
        description="Public Brew Buddy chat and service availability.",
        openapi_url="/openapi.json" if docs_enabled else None,
    )
    origins = [origin.strip() for origin in os.getenv("BREW_BUDDY_ALLOWED_ORIGINS", DEFAULT_ORIGINS).split(",") if origin.strip()]
    for origin in origins:
        url = urlsplit(origin)
        if (url.scheme not in {"http", "https"} or not url.hostname or "*" in origin
                or url.username is not None or url.path or url.query or url.fragment):
            raise ValueError("CORS entries must be explicit HTTP or HTTPS origins.")
    app.state.admin_settings = load_admin_settings()
    app.state.allowed_origins = frozenset(origins)
    app.state.login_limiter = RequestLimiter(per_client=5, total=40, window_seconds=300)
    app.state.customer_limiter = RequestLimiter(per_client=20, total=120, window_seconds=60)
    app.state.admin_chat_limiter = RequestLimiter(per_client=30, total=60, window_seconds=60)
    app.add_middleware(RequestBodyLimit, limits={
        "/api/customer/chat": 32_768, "/api/chat": 32_768, "/api/admin/chat": 32_768,
        "/api/admin/knowledge/retrieve": 32_768, "/api/auth/login": 8192,
    }, ticket_status_limit=4096)

    @app.middleware("http")
    async def disable_api_caching(request: Request, call_next):
        response = await call_next(request)
        if request.url.path.startswith("/api/") and request.url.path != "/api/health":
            response.headers["Cache-Control"] = "no-store"
        return response

    app.add_middleware(
        CORSMiddleware,
        allow_origins=origins,
        allow_methods=["GET", "POST", "PATCH"],
        allow_headers=["Content-Type", CSRF_HEADER],
        expose_headers=[CSRF_HEADER],
        allow_credentials=True,
    )

    @app.exception_handler(RequestValidationError)
    async def invalid_request(_request, _error):
        # The default validation payload can include raw user input.
        return JSONResponse(status_code=422, content={"detail": "Request validation failed. Check the API schema."})

    @app.get("/api/health", tags=["Health"])
    def health():
        """Check that the backend is running without contacting Groq."""
        return {"status": "ok", "service": "brew-buddy"}

    app.include_router(customer.router, prefix="/api")
    app.include_router(auth.router, prefix="/api", include_in_schema=False)
    for router in (chat.router, knowledge.router, analytics.router, orders.router, tickets.router, alerts.router):
        app.include_router(router, prefix="/api", dependencies=[Depends(require_admin)], include_in_schema=False)
    return app


app = create_app()
