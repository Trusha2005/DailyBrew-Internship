"""Retain the existing import path for the administrator dependency."""

from backend.auth.dependencies import require_admin

__all__ = ["require_admin"]
