"""Argon2 passwords and short-lived, signed administrator sessions."""

import secrets
from datetime import datetime, timedelta, timezone

import jwt
from pwdlib import PasswordHash
from pwdlib.exceptions import HashVerificationError, UnknownHashError

from backend.auth.config import ALGORITHM, AUDIENCE, ISSUER, AdminSettings

PASSWORD_HASHER = PasswordHash.recommended()
REQUIRED_CLAIMS = ["sub", "role", "iat", "exp", "iss", "aud", "csrf"]


def hash_password(password: str) -> str:
    return PASSWORD_HASHER.hash(password)


def verify_password(password: str, password_hash: str) -> bool:
    try:
        return PASSWORD_HASHER.verify(password, password_hash)
    except (HashVerificationError, UnknownHashError, ValueError):
        return False


def create_access_token(settings: AdminSettings) -> tuple[str, str]:
    now = datetime.now(timezone.utc)
    csrf = secrets.token_urlsafe(32)
    claims = {
        "sub": settings.email, "role": "admin", "iss": ISSUER, "aud": AUDIENCE,
        "iat": now, "exp": now + timedelta(minutes=settings.expiry_minutes), "csrf": csrf,
    }
    return jwt.encode(claims, settings.secret, algorithm=ALGORITHM), csrf


def validate_access_token(token: str, settings: AdminSettings) -> dict:
    claims = jwt.decode(
        token, settings.secret, algorithms=[ALGORITHM], issuer=ISSUER, audience=AUDIENCE,
        options={"require": REQUIRED_CLAIMS, "strict_aud": True},
    )
    csrf = claims["csrf"]
    if not isinstance(csrf, str) or not csrf.isascii() or len(csrf) != 43:
        raise jwt.InvalidTokenError("Invalid CSRF claim")
    return claims
