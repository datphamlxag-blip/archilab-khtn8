import hashlib
import os
import secrets
from typing import Optional
from fastapi import Header, HTTPException
from database import get_connection


def hash_password(password: str, salt: Optional[str] = None) -> str:
    if not salt:
        salt = secrets.token_hex(16)
    dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt.encode("utf-8"), 100_000)
    return f"{salt}${dk.hex()}"


def verify_password(password: str, stored_hash: str) -> bool:
    try:
        salt, hex_hash = stored_hash.split("$", 1)
    except ValueError:
        return False
    check = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt.encode("utf-8"), 100_000).hex()
    return secrets.compare_digest(check, hex_hash)


def create_session_token(user_id: int) -> str:
    token = secrets.token_urlsafe(32)
    with get_connection() as conn:
        conn.execute(
            "INSERT INTO sessions (token, user_id) VALUES (?, ?)",
            (token, user_id),
        )
        conn.commit()
    return token


def delete_session_token(token: str) -> None:
    with get_connection() as conn:
        conn.execute("DELETE FROM sessions WHERE token = ?", (token,))
        conn.commit()


def get_user_by_token(token: Optional[str]) -> Optional[dict]:
    if not token:
        return None
    with get_connection() as conn:
        row = conn.execute(
            """
            SELECT u.id, u.username, u.full_name, u.role, u.coins, u.created_at
            FROM sessions s
            JOIN users u ON u.id = s.user_id
            WHERE s.token = ?
            """,
            (token,),
        ).fetchone()
        return dict(row) if row else None


def extract_bearer_token(authorization: Optional[str]) -> Optional[str]:
    if not authorization:
        return None
    parts = authorization.strip().split(" ", 1)
    if len(parts) == 2 and parts[0].lower() == "bearer":
        return parts[1].strip()
    return authorization.strip()


def get_optional_user(authorization: Optional[str] = Header(default=None)) -> Optional[dict]:
    token = extract_bearer_token(authorization)
    return get_user_by_token(token)


def require_user(authorization: Optional[str] = Header(default=None)) -> dict:
    user = get_optional_user(authorization)
    if not user:
        raise HTTPException(status_code=401, detail="Vui lòng đăng nhập để thực hiện chức năng này.")
    return user


def require_teacher(authorization: Optional[str] = Header(default=None)) -> dict:
    user = require_user(authorization)
    if user["role"] != "teacher":
        raise HTTPException(status_code=403, detail="Chỉ tài khoản Giáo viên mới có quyền thực hiện thao tác này.")
    return user
