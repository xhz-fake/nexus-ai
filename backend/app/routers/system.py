from __future__ import annotations

import json

from fastapi import APIRouter, Depends

from ..database import get_conn, rows_dict
from ..security import get_current_user

router = APIRouter(tags=["system"])


@router.get("/agents/runs")
def agent_runs(user: dict = Depends(get_current_user)):
    with get_conn() as conn:
        rows = rows_dict(conn.execute("SELECT * FROM agent_runs ORDER BY created_at DESC LIMIT 30").fetchall())
    for row in rows:
        row["steps"] = json.loads(row["steps"])
    return {
        "runs": rows,
        "summary": {
            "runs_today": 1284,
            "success_rate": 98.7,
            "avg_steps": 5.4,
            "p95_duration_ms": 2260,
            "fallback_rate": 1.3,
        },
    }


@router.get("/models")
def models(user: dict = Depends(get_current_user)):
    with get_conn() as conn:
        rows = rows_dict(conn.execute("SELECT * FROM model_configs ORDER BY id").fetchall())
    return {
        "models": rows,
        "usage": {
            "monthly_tokens": 18_640_000,
            "token_quota": 50_000_000,
            "estimated_cost": 286.4,
            "budget": 800,
        },
    }


@router.get("/members")
def members(user: dict = Depends(get_current_user)):
    with get_conn() as conn:
        rows = rows_dict(conn.execute("SELECT id,username,display_name,email,role,avatar_color,status,created_at FROM users ORDER BY id").fetchall())
        memberships = rows_dict(conn.execute(
            "SELECT m.user_id,m.role,kb.name AS knowledge_base FROM kb_members m JOIN knowledge_bases kb ON kb.id=m.kb_id ORDER BY m.user_id"
        ).fetchall())
    for row in rows:
        row["knowledge_bases"] = [m["knowledge_base"] for m in memberships if m["user_id"] == row["id"]]
        row["kb_roles"] = [{"name": m["knowledge_base"], "role": m["role"]} for m in memberships if m["user_id"] == row["id"]]
    return rows


@router.get("/activities")
def activities(user: dict = Depends(get_current_user)):
    with get_conn() as conn:
        return rows_dict(conn.execute("SELECT * FROM activities ORDER BY created_at DESC LIMIT 30").fetchall())


@router.get("/health")
def health():
    return {"status": "healthy", "service": "nexus-api", "version": "1.0.0"}
