"""Safe sign-in request and response shapes."""

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, SecretStr

from backend.auth.config import EMAIL_PATTERN


class LoginRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    email: str = Field(min_length=3, max_length=254, pattern=f"^{EMAIL_PATTERN}$")
    password: SecretStr = Field(min_length=1, max_length=256)


class AdminProfile(BaseModel):
    email: str
    role: Literal["admin"] = "admin"


class SessionResponse(BaseModel):
    success: Literal[True] = True
    user: AdminProfile
