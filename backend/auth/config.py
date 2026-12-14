"""Read private administrator settings from the root .env and process environment."""

import os
import re
from dataclasses import dataclass, field
from pathlib import Path

from dotenv import dotenv_values

ENV_FILE = Path(__file__).resolve().parents[2] / ".env"
ALGORITHM = "HS256"
ISSUER = "daily-brew"
AUDIENCE = "admin-studio"
EMAIL_PATTERN = r"[^\s@]+@[^\s@]+\.[^\s@]+"


@dataclass(frozen=True)
class AdminSettings:
    email: str
    password_hash: str = field(repr=False)
    secret: bytes = field(repr=False)
    expiry_minutes: int
    secure_cookie: bool

    @property
    def cookie_name(self) -> str:
        return "__Host-daily_brew_admin" if self.secure_cookie else "daily_brew_admin"


def load_admin_settings() -> AdminSettings | None:
    values = {**dotenv_values(ENV_FILE, interpolate=False), **os.environ}
    email = (values.get("ADMIN_EMAIL") or "").strip().lower()
    password_hash = values.get("ADMIN_PASSWORD_HASH") or ""
    secret = values.get("JWT_SECRET_KEY") or ""
    secure = values.get("COOKIE_SECURE", "true")
    minutes = values.get("JWT_ACCESS_TOKEN_EXPIRE_MINUTES", "60")
    if (not re.fullmatch(EMAIL_PATTERN, email) or not email.isascii() or len(email) > 254
            or email == "administrator@example.com" or not password_hash.startswith("$argon2id$")
            or not re.fullmatch(r"[0-9a-fA-F]{64}", secret)
            or values.get("JWT_ALGORITHM", ALGORITHM) != ALGORITHM
            or secure not in {"true", "false"}
            or not re.fullmatch(r"[0-9]{1,3}", minutes or "") or not 1 <= int(minutes) <= 120):
        return None
    return AdminSettings(email, password_hash, bytes.fromhex(secret), int(minutes), secure == "true")
