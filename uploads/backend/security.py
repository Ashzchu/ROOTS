"""Password hashing and session-token helpers (reconstructed).

Passwords are hashed with Argon2 when argon2-cffi is available (it is in
the project's requirements), falling back to PBKDF2-HMAC-SHA256 from the
standard library. Session cookies carry an opaque random token; only its
SHA-256 hash is stored in the database, so a database leak does not leak
live sessions.
"""

from __future__ import annotations

import hashlib
import hmac
import secrets

try:
    from argon2 import PasswordHasher
    from argon2.exceptions import VerifyMismatchError

    _PH = PasswordHasher()

    def hash_password(password: str) -> str:
        return _PH.hash(password)

    def verify_password(password: str, stored: str) -> bool:
        try:
            return _PH.verify(stored, password)
        except (VerifyMismatchError, Exception):
            return False

except Exception:  # pragma: no cover - argon2-cffi missing
    def hash_password(password: str) -> str:
        salt = secrets.token_bytes(16)
        dk = hashlib.pbkdf2_hmac("sha256", password.encode(), salt, 240_000)
        return f"pbkdf2${salt.hex()}${dk.hex()}"

    def verify_password(password: str, stored: str) -> bool:
        try:
            kind, salt_hex, dk_hex = stored.split("$", 2)
            if kind != "pbkdf2":
                return False
            dk = hashlib.pbkdf2_hmac("sha256", password.encode(), bytes.fromhex(salt_hex), 240_000)
            return hmac.compare_digest(dk.hex(), dk_hex)
        except Exception:
            return False


def new_session_token() -> str:
    return secrets.token_urlsafe(32)


def hash_token(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()
