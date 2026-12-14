"""Sign in, restore a session, and sign out without returning the JWT to JavaScript."""

import secrets

from fastapi import APIRouter, Depends, HTTPException, Request, Response

from backend.auth.dependencies import CSRF_HEADER, check_origin, require_admin
from backend.auth.schemas import AdminProfile, LoginRequest, SessionResponse
from backend.auth.security import create_access_token, verify_password

router = APIRouter(prefix="/auth", tags=["Administrator session"])
COOKIE_OPTIONS = {"path": "/", "httponly": True, "samesite": "lax"}
LOOPBACK_HOSTS = {"localhost", "127.0.0.1", "::1"}


@router.post("/login", dependencies=[Depends(check_origin)], response_model=SessionResponse)
def login(payload: LoginRequest, request: Request, response: Response):
    settings = request.app.state.admin_settings
    if not settings or (not settings.secure_cookie and request.url.hostname not in LOOPBACK_HOSTS):
        raise HTTPException(status_code=503, detail="Administrator sign-in is unavailable.")
    request.app.state.login_limiter.check(request)
    email_matches = secrets.compare_digest(payload.email.lower().encode(), settings.email.encode())
    password_matches = verify_password(payload.password.get_secret_value(), settings.password_hash)
    if not (email_matches and password_matches):
        raise HTTPException(status_code=401, detail="Invalid email or password.")
    token, csrf = create_access_token(settings)
    response.set_cookie(
        settings.cookie_name, token, max_age=settings.expiry_minutes * 60,
        secure=settings.secure_cookie, **COOKIE_OPTIONS,
    )
    response.headers[CSRF_HEADER] = csrf
    return SessionResponse(user=AdminProfile(email=settings.email))


@router.get("/me", response_model=SessionResponse)
def current_session(admin: AdminProfile = Depends(require_admin)):
    return SessionResponse(user=admin)


@router.post("/logout", status_code=204, dependencies=[Depends(require_admin)])
def logout(request: Request, response: Response) -> None:
    settings = request.app.state.admin_settings
    response.delete_cookie(settings.cookie_name, secure=settings.secure_cookie, **COOKIE_OPTIONS)
