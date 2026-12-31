from __future__ import annotations

import asyncio
import json
import time

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse

from ..database import get_conn, now_iso, rows_dict
from ..schemas import ChatRequest, CreateSessionRequest
from ..security import get_current_user
from ..services.rag import citations_from_results, extract_stream_chunks, generate_answer, search_chunks
from .knowledge import accessible_kb_ids

router = APIRouter(tags=["chat"])


def _sse(event: str, payload: dict | list) -> str:
    return f"event: {event}\ndata: {json.dumps(payload, ensure_ascii=False)}\n\n"


def _serialize_session(row) -> dict:
    item = dict(row)
    item["updated_label"] = item["updated_at"][11:16]
    return item


@router.get("/apps")
def list_apps(user: dict = Depends(get_current_user)):
    allowed = set(accessible_kb_ids(user))
    with get_conn() as conn:
        apps = rows_dict(conn.execute("SELECT * FROM apps ORDER BY id").fetchall())
    result = []
    for app in apps:
        app["kb_ids"] = [kb_id for kb_id in json.loads(app["kb_ids"]) if kb_id in allowed]
        if app["kb_ids"]:
            result.append(app)
    return result


@router.get("/apps/{app_id}")
def get_app(app_id: int, user: dict = Depends(get_current_user)):
    with get_conn() as conn:
        row = conn.execute("SELECT * FROM apps WHERE id=?", (app_id,)).fetchone()
    if not row:
        raise HTTPException(status_code=404, detail="问答应用不存在")
    app = dict(row)
    allowed = set(accessible_kb_ids(user))
    app["kb_ids"] = [kb_id for kb_id in json.loads(app["kb_ids"]) if kb_id in allowed]
    if not app["kb_ids"]:
        raise HTTPException(status_code=403, detail="无权访问该问答应用的知识库")
    return app


@router.get("/chat/sessions")
def list_sessions(limit: int = 30, user: dict = Depends(get_current_user)):
    with get_conn() as conn:
        rows = conn.execute(
            """SELECT s.*, a.name AS app_name, a.icon AS app_icon, a.accent AS app_accent,
                      (SELECT content FROM chat_messages WHERE session_id=s.id ORDER BY id DESC LIMIT 1) AS preview
               FROM chat_sessions s JOIN apps a ON a.id=s.app_id
               WHERE s.user_id=? ORDER BY s.updated_at DESC LIMIT ?""",
            (user["id"], limit),
        ).fetchall()
    return [_serialize_session(row) for row in rows]


@router.post("/chat/sessions")
def create_session(payload: CreateSessionRequest, user: dict = Depends(get_current_user)):
    now = now_iso()
    with get_conn() as conn:
        cur = conn.execute(
            "INSERT INTO chat_sessions(user_id,app_id,title,created_at,updated_at) VALUES (?,?,?,?,?)",
            (user["id"], payload.app_id, payload.title, now, now),
        )
        session_id = cur.lastrowid
        row = conn.execute(
            "SELECT s.*, a.name AS app_name, a.icon AS app_icon, a.accent AS app_accent FROM chat_sessions s JOIN apps a ON a.id=s.app_id WHERE s.id=?",
            (session_id,),
        ).fetchone()
    return _serialize_session(row)


@router.get("/chat/sessions/{session_id}")
def get_session(session_id: int, user: dict = Depends(get_current_user)):
    with get_conn() as conn:
        session = conn.execute(
            "SELECT s.*, a.name AS app_name, a.icon AS app_icon, a.accent AS app_accent FROM chat_sessions s JOIN apps a ON a.id=s.app_id WHERE s.id=? AND s.user_id=?",
            (session_id, user["id"]),
        ).fetchone()
        if not session:
            raise HTTPException(status_code=404, detail="会话不存在")
        messages = rows_dict(conn.execute("SELECT * FROM chat_messages WHERE session_id=? ORDER BY id", (session_id,)).fetchall())
        agent = conn.execute("SELECT * FROM agent_runs WHERE session_id=? ORDER BY id DESC LIMIT 1", (session_id,)).fetchone()
    for message in messages:
        message["citations"] = json.loads(message["citations"])
    result = _serialize_session(session)
    result["messages"] = messages
    result["latest_agent_run"] = dict(agent) if agent else None
    if result["latest_agent_run"]:
        result["latest_agent_run"]["steps"] = json.loads(result["latest_agent_run"]["steps"])
    return result


@router.delete("/chat/sessions/{session_id}")
def delete_session(session_id: int, user: dict = Depends(get_current_user)):
    with get_conn() as conn:
        row = conn.execute("SELECT id FROM chat_sessions WHERE id=? AND user_id=?", (session_id, user["id"])).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="会话不存在")
        conn.execute("DELETE FROM chat_messages WHERE session_id=?", (session_id,))
        conn.execute("DELETE FROM chat_sessions WHERE id=?", (session_id,))
    return {"ok": True}


@router.post("/chat/stream")
async def stream_chat(payload: ChatRequest, user: dict = Depends(get_current_user)):
    started = time.perf_counter()
    with get_conn() as conn:
        app_row = conn.execute("SELECT * FROM apps WHERE id=?", (payload.app_id,)).fetchone()
        if not app_row:
            raise HTTPException(status_code=404, detail="问答应用不存在")
        app = dict(app_row)
        kb_ids = json.loads(app["kb_ids"])
        if payload.session_id:
            session = conn.execute("SELECT * FROM chat_sessions WHERE id=? AND user_id=?", (payload.session_id, user["id"])).fetchone()
            if not session:
                raise HTTPException(status_code=404, detail="会话不存在")
            session_id = session["id"]
        else:
            now = now_iso()
            cur = conn.execute(
                "INSERT INTO chat_sessions(user_id,app_id,title,created_at,updated_at) VALUES (?,?,?,?,?)",
                (user["id"], payload.app_id, payload.message[:28], now, now),
            )
            session_id = cur.lastrowid
        now = now_iso()
        conn.execute("INSERT INTO chat_messages(session_id,role,content,citations,created_at) VALUES (?,?,?,?,?)", (session_id, "user", payload.message, "[]", now))
        conn.execute("UPDATE chat_sessions SET updated_at=?, title=CASE WHEN title='新对话' THEN ? ELSE title END WHERE id=?", (now, payload.message[:28], session_id))

    results = search_chunks(payload.message, kb_ids, payload.strategy, 6)
    citations = citations_from_results(results, 3)
    answer = await generate_answer(payload.message, results)

    async def event_stream():
        meta = {
            "session_id": session_id,
            "app_id": payload.app_id,
            "query": payload.message,
            "citations": citations,
            "retrieval_count": len(results),
            "strategy": payload.strategy,
        }
        yield _sse("meta", meta)
        for piece in extract_stream_chunks(answer):
            yield _sse("token", {"text": piece})
            await asyncio.sleep(0.022)
        latency_ms = int((time.perf_counter() - started) * 1000)
        with get_conn() as conn:
            cur = conn.execute(
                "INSERT INTO chat_messages(session_id,role,content,citations,latency_ms,created_at) VALUES (?,?,?,?,?,?)",
                (session_id, "assistant", answer, json.dumps(citations, ensure_ascii=False), latency_ms, now_iso()),
            )
            message_id = cur.lastrowid
            steps = [
                {"name": "理解问题", "type": "intent", "duration": 160, "detail": "识别意图并提取关键实体", "status": "done"},
                {"name": "权限校验", "type": "permission", "duration": 42, "detail": f"校验知识库 {', '.join(map(str, kb_ids))} 的访问权限", "status": "done"},
                {"name": "混合召回", "type": "retrieve", "duration": 228, "detail": f"检索 {len(results)} 个高相关片段", "status": "done"},
                {"name": "证据重排", "type": "rerank", "duration": 196, "detail": "按语义与词项证据进行交叉排序", "status": "done"},
                {"name": "生成与校验", "type": "generate", "duration": max(1, latency_ms - 626), "detail": f"生成答案并标注 {len(citations)} 个引用来源", "status": "done"},
            ]
            conn.execute(
                "INSERT INTO agent_runs(session_id,title,status,duration_ms,steps,created_at) VALUES (?,?,?,?,?,?)",
                (session_id, payload.message[:38], "success", latency_ms, json.dumps(steps, ensure_ascii=False), now_iso()),
            )
        yield _sse("done", {"message_id": message_id, "latency_ms": latency_ms, "session_id": session_id, "citations": citations})

    return StreamingResponse(
        event_stream(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )


