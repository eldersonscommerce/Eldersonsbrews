import os
from hashlib import scrypt
from hmac import compare_digest, digest
from secrets import token_bytes
from time import time

from fastapi import HTTPException, Request
from pydantic import BaseModel, SecretStr

from db import database

SESSION_COOKIE = "eldersons_admin"
SESSION_AGE = 8 * 60 * 60


class AdminLogin(BaseModel):
    username: str
    password: SecretStr

class AdminCredentialUpdate(BaseModel):
    username: str
    current_password: SecretStr
    new_password: SecretStr


class LoginCredentialUpdate(AdminCredentialUpdate):
    current_username: str


def stored_credentials(db):
    return db.execute("""
        SELECT username, salt, password_hash FROM eldersons.admin_credentials WHERE singleton
    """).fetchone()


def hash_password(password, salt):
    return scrypt(password.encode(), salt=salt, n=32768, r=8, p=1, maxmem=64 * 1024 * 1024)


def matches(stored, username, password):
    if stored is None:
        expected = os.getenv("ADMIN_PASSWORD")
        expected_user = os.getenv("ADMIN_USERNAME", "admin")
        return bool(expected) and compare_digest(username.encode(), expected_user.encode()) and compare_digest(
            password.encode(), expected.encode()
        )
    return compare_digest(username.encode(), stored["username"].encode()) and compare_digest(
        hash_password(password, stored["salt"]), stored["password_hash"]
    )


def session_identity(stored):
    if stored is not None:
        return stored["username"], stored["password_hash"]
    return os.getenv("ADMIN_USERNAME", "admin"), os.getenv("ADMIN_PASSWORD", "").encode()


def session_signature(username, key, expiry):
    return digest(key, f"eldersons-admin-session:{username}:{expiry}".encode(), "sha256").hex()


def start_session(login):
    password = login.password.get_secret_value()
    if len(login.username) <= 64 and len(password) <= 1024:
        with database() as db:
            stored = stored_credentials(db)
            if matches(stored, login.username, password):
                username, key = session_identity(stored)
                expiry = int(time()) + SESSION_AGE
                return f"{expiry}.{session_signature(username, key, expiry)}"
    raise HTTPException(401, "Username or password is incorrect.")


def session_admin(request: Request):
    cookie = request.cookies.get(SESSION_COOKIE, "")
    expiry, _, signature = cookie.partition(".")
    if len(expiry) != 10 or not expiry.isascii() or not expiry.isdigit() or len(signature) != 64:
        return None
    if not time() <= int(expiry) <= time() + SESSION_AGE:
        return None
    with database() as db:
        username, key = session_identity(stored_credentials(db))
    if key and compare_digest(signature.encode(), session_signature(username, key, expiry).encode()):
        return username
    return None


def require_admin(request: Request):
    username = session_admin(request)
    if username is None:
        raise HTTPException(401, "Please sign in to the admin dashboard.")
    return username


def change_credentials(current_username, update):
    username = update.username.strip()
    current = update.current_password.get_secret_value()
    password = update.new_password.get_secret_value()
    if not (1 <= len(username) <= 64 and all(33 <= ord(char) <= 126 and char != ":" for char in username)):
        raise HTTPException(422, "Use a username with 1–64 printable characters, excluding spaces and colons.")
    if not (12 <= len(password) <= 128 and all(32 <= ord(char) <= 126 for char in password) and password.strip()):
        raise HTTPException(422, "Use a password with 12–128 printable ASCII characters.")
    if len(current) > 1024:
        raise HTTPException(403, "Current password is incorrect.")
    salt = token_bytes(32)
    with database() as db:
        db.execute("SELECT pg_advisory_xact_lock(824744611)")
        if not matches(stored_credentials(db), current_username, current):
            raise HTTPException(403, "Current password is incorrect or the sign-in details have changed.")
        db.execute("""
            INSERT INTO eldersons.admin_credentials (username, salt, password_hash)
            VALUES (%s, %s, %s)
            ON CONFLICT (singleton) DO UPDATE SET username = excluded.username,
                salt = excluded.salt, password_hash = excluded.password_hash
        """, (username, salt, hash_password(password, salt)))
