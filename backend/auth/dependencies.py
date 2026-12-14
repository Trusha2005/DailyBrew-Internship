"""Server-side authentication and CSRF checks for internal routes."""

import secrets

import jwt
from fastapi import HTTPException, Request, Response

from backend.auth.config import AdminSettings
from backend.auth.schemas import AdminProfile
from backend.auth.security import validate_access_token

CSRF_HEADER = "X-CSRF-Token"
SAFE_METHODS = {"GET", "HEAD", "OPTIONS"}


def check_origin(request: Request) -> None:
    if request.headers.get("Origin") not in request.app.state.allowed_origins:
        raise HTTPException(status_code=403, detail="Request origin is not allowed.")


def require_admin(request: Request, response: Response) -> AdminProfile:
    settings: AdminSettings | None = request.app.state.admin_settings
    token = request.cookies.get(settings.cookie_name) if settings else None
    if not token:
        raise HTTPException(status_code=401, detail="Please sign in to Admin Studio.")
    try:
        claims = validate_access_token(token, settings)
    except (jwt.InvalidTokenError, TypeError, ValueError):
        raise HTTPException(status_code=401, detail="Please sign in to Admin Studio.") from None
    if claims["sub"] != settings.email or claims["role"] != "admin":
        raise HTTPException(status_code=403, detail="Administrator permission is required.")
    if request.method not in SAFE_METHODS:
        check_origin(request)
        supplied = request.headers.get(CSRF_HEADER, "")
        if not supplied.isascii() or not secrets.compare_digest(claims["csrf"], supplied):
            raise HTTPException(status_code=403, detail="Request verification failed.")
    if request.url.path == "/api/auth/me":
        response.headers[CSRF_HEADER] = claims["csrf"]
    return AdminProfile(email=settings.email)
