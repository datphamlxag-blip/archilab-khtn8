from typing import Optional
from fastapi import APIRouter, Depends, Header, HTTPException
from pydantic import BaseModel, Field
from auth import (
    create_session_token,
    delete_session_token,
    extract_bearer_token,
    hash_password,
    require_user,
    verify_password,
)
from database import get_connection

router = APIRouter(prefix="/api/auth", tags=["Auth"])


class RegisterPayload(BaseModel):
    username: str = Field(..., min_length=3, max_length=40)
    password: str = Field(..., min_length=4, max_length=100)
    full_name: str = Field(..., min_length=2, max_length=80)


class LoginPayload(BaseModel):
    username: str
    password: str


@router.post("/register")
def register(payload: RegisterPayload):
    username = payload.username.strip().lower()
    full_name = payload.full_name.strip()
    # Chỉ cho phép tự đăng ký tài khoản Học sinh; tài khoản Giáo viên do Admin cấp
    role = "student"

    with get_connection() as conn:
        exists = conn.execute("SELECT id FROM users WHERE username = ?", (username,)).fetchone()
        if exists:
            raise HTTPException(status_code=400, detail="Tên đăng nhập đã tồn tại, vui lòng chọn tên khác.")

        cur = conn.execute(
            "INSERT INTO users (username, password_hash, full_name, role, coins) VALUES (?, ?, ?, ?, 0)",
            (username, hash_password(payload.password), full_name, role),
        )
        user_id = cur.lastrowid
        conn.commit()
        user_row = conn.execute(
            "SELECT id, username, full_name, role, coins FROM users WHERE id = ?",
            (user_id,),
        ).fetchone()

    token = create_session_token(user_id)
    return {"token": token, "user": dict(user_row)}


@router.post("/login")
def login(payload: LoginPayload):
    username = payload.username.strip().lower()
    with get_connection() as conn:
        row = conn.execute(
            "SELECT id, username, password_hash, full_name, role, coins FROM users WHERE username = ?",
            (username,),
        ).fetchone()

    if not row or not verify_password(payload.password, row["password_hash"]):
        raise HTTPException(status_code=401, detail="Sai tên đăng nhập hoặc mật khẩu.")

    token = create_session_token(row["id"])
    user = {
        "id": row["id"],
        "username": row["username"],
        "full_name": row["full_name"],
        "role": row["role"],
        "coins": row["coins"],
    }
    return {"token": token, "user": user}


@router.get("/me")
def get_me(user: dict = Depends(require_user)):
    return {"user": user}


@router.post("/logout")
def logout(authorization: Optional[str] = Header(default=None)):
    token = extract_bearer_token(authorization)
    if token:
        delete_session_token(token)
    return {"message": "Đã đăng xuất thành công."}