from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException

from ..database import get_conn, hash_password
from ..schemas import LoginRequest, ProfileUpdate
from ..security import create_access_token, get_current_user

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/login")
def login(payload: LoginRequest):
    with get_conn() as conn:
        user = conn.execute("SELECT * FROM users WHERE username=?", (payload.username.strip(),)).fetchone()
    if not user or user["password_hash"] != hash_password(payload.password):
        raise HTTPException(status_code=401, detail="账号或密码错误")
    if user["status"] != "NORMAL":
        raise HTTPException(status_code=403, detail="账号已停用，请联系管理员")
    token = create_access_token(user["id"], user["username"], user["role"])
    return {
        "access_token": token,
        "token_type": "bearer",
        "user": {
            "id": user["id"],
            "username": user["username"],
            "display_name": user["display_name"],
            "email": user["email"],
            "role": user["role"],
            "avatar_color": user["avatar_color"],
        },
    }


@router.get("/me")
def me(user: dict = Depends(get_current_user)):
    return user


@router.patch("/me")
def update_profile(payload: ProfileUpdate, user: dict = Depends(get_current_user)):
    with get_conn() as conn:
        conn.execute("UPDATE users SET display_name=?, email=? WHERE id=?", (payload.display_name, payload.email, user["id"]))
    return {**user, "display_name": payload.display_name, "email": payload.email}
