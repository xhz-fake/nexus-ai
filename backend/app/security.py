from __future__ import annotations

import os
from datetime import datetime, timedelta, timezone

import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from .database import get_conn

SECRET_KEY = os.getenv("JWT_SECRET", "nexus-rag-demo-secret-change-in-production")
ALGORITHM = "HS256"
TOKEN_HOURS = 24 * 7
security = HTTPBearer(auto_error=False)


def decode_access_token(token: str) -> int:
    payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
    return int(payload.get("sub", 0))


def create_access_token(user_id: int, username: str, role: str) -> str:
    payload = {
        "sub": str(user_id),
        "username": username,
        "role": role,
        "exp": datetime.now(timezone.utc) + timedelta(hours=TOKEN_HOURS),
    }
    return jwt.encode(payload, SECRET_KEY, algorithm=ALGORITHM)


def get_current_user(credentials: HTTPAuthorizationCredentials | None = Depends(security)) -> dict:
    if not credentials:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="请先登录")
    try:
        payload = jwt.decode(credentials.credentials, SECRET_KEY, algorithms=[ALGORITHM])
        user_id = int(payload.get("sub", 0))
    except (jwt.PyJWTError, ValueError):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="登录状态已失效，请重新登录")
    with get_conn() as conn:
        row = conn.execute(
            "SELECT id,username,display_name,email,role,avatar_color,status,created_at FROM users WHERE id=?",
            (user_id,),
        ).fetchone()
    if not row or row["status"] != "NORMAL":
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="账号不可用")
    return dict(row)


def can_access_kb(user: dict, kb_id: int) -> bool:
    if user["role"] == "ADMIN":
        return True
    with get_conn() as conn:
        row = conn.execute("SELECT 1 FROM kb_members WHERE kb_id=? AND user_id=?", (kb_id, user["id"])).fetchone()
    return bool(row)

