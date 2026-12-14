"""Use isolated, generated test credentials and an offline SDK guard."""

import os
import secrets
import unittest
from dataclasses import replace
from datetime import datetime, timezone
from unittest.mock import patch

import jwt
from fastapi.testclient import TestClient

from backend.auth.config import ALGORITHM, AUDIENCE, ISSUER, AdminSettings, load_admin_settings
from backend.auth.security import hash_password, verify_password
from backend.main import create_app

ORIGIN = "http://127.0.0.1:5173"
EMAIL = "test-admin@example.test"


class AuthFixture(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.password = " " + secrets.token_urlsafe(24) + " "
        cls.settings = AdminSettings(EMAIL, hash_password(cls.password), secrets.token_bytes(32), 60, False)

    def setUp(self):
        self.enterContext(patch("llm_client.groq.Groq", side_effect=AssertionError("Unexpected Groq request")))
        with patch("backend.main.load_admin_settings", return_value=self.settings):
            self.app = create_app()
        self.client = self.enterContext(TestClient(self.app, base_url="http://127.0.0.1:8000"))

    def login(self, *, email=EMAIL, password=None):
        return self.client.post("/api/auth/login", headers={"Origin": ORIGIN},
                                json={"email": email, "password": self.password if password is None else password})

    def csrf_headers(self):
        return {"Origin": ORIGIN, "X-CSRF-Token": self.login().headers["x-csrf-token"]}


class AuthTests(AuthFixture):
    def test_configuration_rejects_placeholders_and_unsupported_algorithm(self):
        config = {
            "ADMIN_EMAIL": EMAIL, "ADMIN_PASSWORD_HASH": self.settings.password_hash,
            "JWT_SECRET_KEY": self.settings.secret.hex(), "COOKIE_SECURE": "false",
        }
        with patch("backend.auth.config.dotenv_values", return_value={}):
            with patch.dict(os.environ, config, clear=True):
                self.assertEqual(load_admin_settings(), self.settings)
            for key, value in (("JWT_SECRET_KEY", ""), ("JWT_ALGORITHM", "none"),
                               ("ADMIN_EMAIL", "administrator@example.com"), ("COOKIE_SECURE", "maybe")):
                with patch.dict(os.environ, {**config, key: value}, clear=True):
                    self.assertIsNone(load_admin_settings())

    def test_argon2_and_malformed_hash(self):
        self.assertTrue(self.settings.password_hash.startswith("$argon2id$"))
        self.assertTrue(verify_password(self.password, self.settings.password_hash))
        self.assertFalse(verify_password(self.password.strip(), self.settings.password_hash))
        self.assertFalse(verify_password(self.password, "$argon2id$broken"))
        self.app.state.admin_settings = replace(self.settings, password_hash="$argon2id$broken")
        self.assertEqual(self.login().status_code, 401)

    def test_login_and_restore_return_public_profile_only(self):
        response = self.login(email=EMAIL.upper())
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), {"success": True, "user": {"email": EMAIL, "role": "admin"}})
        cookie = response.headers["set-cookie"].lower()
        for attribute in ("httponly", "samesite=lax", "path=/", "max-age=3600"):
            self.assertIn(attribute, cookie)
        self.assertNotIn("; secure", cookie)
        self.assertEqual(response.headers["cache-control"], "no-store")
        session = self.client.get("/api/auth/me", headers={"Origin": ORIGIN})
        self.assertEqual(session.json(), response.json())
        self.assertEqual(session.headers["x-csrf-token"], response.headers["x-csrf-token"])
        self.assertEqual(session.headers["access-control-allow-credentials"], "true")
        self.assertIn("X-CSRF-Token", session.headers["access-control-expose-headers"])

    def test_secure_cookie_attributes_and_matching_logout(self):
        self.app.state.admin_settings = replace(self.settings, secure_cookie=True)
        with TestClient(self.app, base_url="https://127.0.0.1:8000") as https:
            login = https.post("/api/auth/login", headers={"Origin": ORIGIN},
                               json={"email": EMAIL, "password": self.password})
            self.assertIn("__Host-daily_brew_admin=", login.headers["set-cookie"])
            self.assertIn("; Secure", login.headers["set-cookie"])
            self.assertEqual(https.get("/api/auth/me").status_code, 200)
            headers = {"Origin": ORIGIN, "X-CSRF-Token": login.headers["x-csrf-token"]}
            logout = https.post("/api/auth/logout", headers=headers)
            self.assertEqual(logout.status_code, 204)
            for attribute in ("Max-Age=0", "Secure", "HttpOnly", "Path=/", "SameSite=lax"):
                self.assertIn(attribute, logout.headers["set-cookie"])
            self.assertEqual(https.get("/api/auth/me").status_code, 401)

    def test_local_http_cookie_only_on_loopback(self):
        with TestClient(self.app) as non_local:
            response = non_local.post("/api/auth/login", headers={"Origin": ORIGIN},
                                      json={"email": EMAIL, "password": self.password})
        self.assertEqual(response.status_code, 503)

    def test_wrong_email_and_password_use_identical_error(self):
        wrong_email = self.login(email="other@example.test")
        wrong_password = self.login(password=self.password.strip())
        for response in (wrong_email, wrong_password):
            self.assertEqual(response.status_code, 401)
            self.assertNotIn("set-cookie", response.headers)
            self.assertEqual(response.json(), {"detail": "Invalid email or password."})

    def test_malformed_requests_do_not_echo_password(self):
        for payload in ({}, {"email": "invalid", "password": self.password},
                        {"email": EMAIL, "password": ""}, {"email": EMAIL, "password": 12}):
            with self.subTest(fields=list(payload)):
                response = self.client.post("/api/auth/login", json=payload, headers={"Origin": ORIGIN})
                self.assertEqual(response.status_code, 422)
                self.assertNotIn(self.password, response.text)
        response = self.client.post("/api/auth/login", content=b"{broken", headers={"Origin": ORIGIN})
        self.assertEqual(response.status_code, 422)

    def test_login_blocks_untrusted_or_missing_origin(self):
        for headers in ({}, {"Origin": "https://other.example.test"}):
            response = self.client.post("/api/auth/login", headers=headers,
                                        json={"email": EMAIL, "password": self.password})
            self.assertEqual(response.status_code, 403)
            self.assertNotIn("set-cookie", response.headers)

    def test_missing_and_invalid_jwt(self):
        self.assertEqual(self.client.get("/api/auth/me").status_code, 401)
        now = int(datetime.now(timezone.utc).timestamp())
        claims = {"sub": EMAIL, "role": "admin", "iss": ISSUER, "aud": AUDIENCE,
                  "exp": now + 60, "iat": now - 60, "csrf": secrets.token_urlsafe(32)}
        unsigned = jwt.encode(claims, "", algorithm="none")
        wrong_signature = jwt.encode(claims, secrets.token_bytes(32), algorithm=ALGORITHM)
        for token in ("invalid", unsigned, wrong_signature):
            self.client.cookies.set(self.settings.cookie_name, token)
            self.assertEqual(self.client.get("/api/auth/me").status_code, 401)
        for changes in ({"exp": now - 1}, {"iss": "wrong"}, {"aud": "wrong"}, {"iat": None},
                        {"role": "customer"}, {"sub": "wrong@example.test"}):
            malformed = {**claims, **changes}
            token = jwt.encode(malformed, self.settings.secret, algorithm=ALGORITHM)
            self.client.cookies.set(self.settings.cookie_name, token)
            self.assertEqual(self.client.get("/api/auth/me").status_code,
                             403 if changes.keys() & {"role", "sub"} else 401)
        for required in claims:
            token = jwt.encode({key: val for key, val in claims.items() if key != required},
                               self.settings.secret, algorithm=ALGORITHM)
            self.client.cookies.set(self.settings.cookie_name, token)
            self.assertEqual(self.client.get("/api/auth/me").status_code, 401)

    def test_login_limiter_checks_before_argon2(self):
        with patch("backend.routers.auth.verify_password", return_value=False) as verify:
            for _ in range(5):
                self.assertEqual(self.login().status_code, 401)
            response = self.login()
        self.assertEqual(response.status_code, 429)
        self.assertEqual(response.headers["retry-after"], "300")
        self.assertEqual(verify.call_count, 5)

    def test_logout_rejects_missing_wrong_and_stale_csrf(self):
        old_headers = self.csrf_headers()
        headers = self.csrf_headers()
        for bad_headers in ({}, {"Origin": ORIGIN}, {**headers, "Origin": "https://other.example.test"}, old_headers):
            self.assertEqual(self.client.post("/api/auth/logout", headers=bad_headers).status_code, 403)
        self.assertEqual(self.client.post("/api/auth/logout", headers=headers).status_code, 204)
        self.assertEqual(self.client.get("/api/auth/me").status_code, 401)
