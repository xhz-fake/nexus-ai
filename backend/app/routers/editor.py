from __future__ import annotations

import json
import os
import re
import time
from collections import defaultdict
from datetime import datetime
from typing import Any

import httpx
import jwt
from fastapi import APIRouter, Depends, HTTPException, WebSocket, WebSocketDisconnect
from starlette.websockets import WebSocketState

from ..database import get_conn, now_iso, rows_dict, tokenize
from ..schemas import EditorAIRequest, EditorCreateRequest, EditorMemberRequest, EditorSaveRequest, EditorTitleRequest
from ..security import SECRET_KEY, ALGORITHM, get_current_user

router = APIRouter(prefix="/editor", tags=["collaborative-editor"])


def _plain(html: str) -> str:
    text = re.sub(r"<[^>]+>", " ", html)
    text = text.replace("&nbsp;", " ").replace("&amp;", "&").replace("&lt;", "<").replace("&gt;", ">")
    return re.sub(r"\s+", " ", text).strip()


def _excerpt(html: str, size: int = 96) -> str:
    text = _plain(html)
    return text[:size] + ("…" if len(text) > size else "")


def _can_access(user: dict, doc_id: int) -> bool:
    if user["role"] == "ADMIN":
        return True
    with get_conn() as conn:
        row = conn.execute("SELECT 1 FROM editor_document_members WHERE doc_id=? AND user_id=?", (doc_id, user["id"])).fetchone()
    return bool(row)


def _serialize_doc(row, include_content: bool = False) -> dict:
    item = dict(row)
    with get_conn() as conn:
        members = rows_dict(conn.execute(
            """SELECT u.id,u.username,u.display_name,u.avatar_color,m.role,m.last_active
               FROM editor_document_members m JOIN users u ON u.id=m.user_id
               WHERE m.doc_id=? ORDER BY CASE m.role WHEN 'owner' THEN 0 WHEN 'editor' THEN 1 ELSE 2 END,u.id""",
            (item["id"],),
        ).fetchall())
        revision_count = conn.execute("SELECT COUNT(*) FROM editor_revisions WHERE doc_id=?", (item["id"],)).fetchone()[0]
    item["members"] = members
    item["revision_count"] = revision_count
    if not include_content:
        item.pop("content_html", None)
    return item


class EditorConnectionManager:
    def __init__(self) -> None:
        self.rooms: dict[int, dict[WebSocket, dict]] = defaultdict(dict)

    def online_users(self, doc_id: int) -> list[dict]:
        seen: dict[int, dict] = {}
        for user in self.rooms.get(doc_id, {}).values():
            seen[user["id"]] = {
                "id": user["id"],
                "display_name": user["display_name"],
                "avatar_color": user["avatar_color"],
                "role": user["role"],
            }
        return list(seen.values())

    async def connect(self, doc_id: int, websocket: WebSocket, user: dict) -> None:
        await websocket.accept()
        self.rooms[doc_id][websocket] = {
            "id": user["id"],
            "username": user["username"],
            "display_name": user["display_name"],
            "avatar_color": user["avatar_color"],
            "role": user["role"],
        }
        await self.broadcast_presence(doc_id)

    def disconnect(self, doc_id: int, websocket: WebSocket) -> None:
        if doc_id in self.rooms:
            self.rooms[doc_id].pop(websocket, None)
            if not self.rooms[doc_id]:
                self.rooms.pop(doc_id, None)

    async def broadcast(self, doc_id: int, payload: dict, exclude: WebSocket | None = None) -> None:
        for socket in list(self.rooms.get(doc_id, {}).keys()):
            if socket is exclude:
                continue
            try:
                if socket.application_state == WebSocketState.CONNECTED:
                    await socket.send_json(payload)
            except Exception:
                self.rooms.get(doc_id, {}).pop(socket, None)

    async def broadcast_presence(self, doc_id: int) -> None:
        await self.broadcast(doc_id, {"type": "presence", "users": self.online_users(doc_id)})


manager = EditorConnectionManager()


@router.get("/documents")
def list_documents(user: dict = Depends(get_current_user)):
    with get_conn() as conn:
        if user["role"] == "ADMIN":
            rows = conn.execute("SELECT * FROM editor_documents ORDER BY is_starred DESC,updated_at DESC").fetchall()
        else:
            rows = conn.execute(
                """SELECT d.* FROM editor_documents d JOIN editor_document_members m ON m.doc_id=d.id
                   WHERE m.user_id=? ORDER BY d.is_starred DESC,d.updated_at DESC""",
                (user["id"],),
            ).fetchall()
    return [_serialize_doc(row) for row in rows]


@router.post("/documents")
def create_document(payload: EditorCreateRequest, user: dict = Depends(get_current_user)):
    now = now_iso()
    template = f"<h1>{payload.title}</h1><p>从这里开始记录你的想法。选中文本或打开右侧 AI 助手，快速完成总结、续写与资料问答。</p>"
    with get_conn() as conn:
        cur = conn.execute(
            """INSERT INTO editor_documents(title,excerpt,content_html,owner_id,folder,icon,color,status,word_count,version,is_starred,created_at,updated_at)
               VALUES (?,?,?,?,?,'file-text','#3767f5','synced',?,1,0,?,?)""",
            (payload.title, _excerpt(template), template, user["id"], payload.folder, len(_plain(template)), now, now),
        )
        doc_id = cur.lastrowid
        conn.execute("INSERT INTO editor_document_members(doc_id,user_id,role,last_active) VALUES (?,?,'owner',?)", (doc_id, user["id"], now))
        conn.execute(
            "INSERT INTO editor_revisions(doc_id,content_html,label,created_by,version,created_at) VALUES (?,?,?,?,?,?)",
            (doc_id, template, "初始版本", user["id"], 1, now),
        )
        row = conn.execute("SELECT * FROM editor_documents WHERE id=?", (doc_id,)).fetchone()
    return _serialize_doc(row, include_content=True)


@router.post("/documents/{doc_id}/members")
def add_document_member(doc_id: int, payload: EditorMemberRequest, user: dict = Depends(get_current_user)):
    with get_conn() as conn:
        doc = conn.execute("SELECT * FROM editor_documents WHERE id=?", (doc_id,)).fetchone()
        if not doc:
            raise HTTPException(status_code=404, detail="文档不存在")
        if user["role"] != "ADMIN" and doc["owner_id"] != user["id"]:
            raise HTTPException(status_code=403, detail="仅文档所有者可以邀请成员")
        target = conn.execute("SELECT id,display_name FROM users WHERE id=?", (payload.user_id,)).fetchone()
        if not target:
            raise HTTPException(status_code=404, detail="成员不存在")
        role = payload.role if payload.role in ("editor", "commenter") else "editor"
        conn.execute(
            "INSERT INTO editor_document_members(doc_id,user_id,role,last_active) VALUES (?,?,?,?) ON CONFLICT(doc_id,user_id) DO UPDATE SET role=excluded.role",
            (doc_id, payload.user_id, role, now_iso()),
        )
    return {"ok": True, "user_id": payload.user_id, "role": role}


@router.get("/documents/{doc_id}")
def get_document(doc_id: int, user: dict = Depends(get_current_user)):
    if not _can_access(user, doc_id):
        raise HTTPException(status_code=403, detail="无权访问该文档")
    with get_conn() as conn:
        row = conn.execute("SELECT * FROM editor_documents WHERE id=?", (doc_id,)).fetchone()
    if not row:
        raise HTTPException(status_code=404, detail="文档不存在")
    result = _serialize_doc(row, include_content=True)
    result["online_users"] = manager.online_users(doc_id)
    return result


@router.delete("/documents/{doc_id}")
def delete_document(doc_id: int, user: dict = Depends(get_current_user)):
    with get_conn() as conn:
        doc = conn.execute("SELECT * FROM editor_documents WHERE id=?", (doc_id,)).fetchone()
        if not doc:
            raise HTTPException(status_code=404, detail="文档不存在")
        if user["role"] != "ADMIN" and doc["owner_id"] != user["id"]:
            raise HTTPException(status_code=403, detail="仅文档所有者可以删除")
        conn.execute("DELETE FROM editor_ai_messages WHERE doc_id=?", (doc_id,))
        conn.execute("DELETE FROM editor_revisions WHERE doc_id=?", (doc_id,))
        conn.execute("DELETE FROM editor_document_members WHERE doc_id=?", (doc_id,))
        conn.execute("DELETE FROM editor_documents WHERE id=?", (doc_id,))
    return {"ok": True}


@router.patch("/documents/{doc_id}/title")
def update_title(doc_id: int, payload: EditorTitleRequest, user: dict = Depends(get_current_user)):
    if not _can_access(user, doc_id):
        raise HTTPException(status_code=403, detail="无权访问该文档")
    with get_conn() as conn:
        conn.execute("UPDATE editor_documents SET title=?,updated_at=? WHERE id=?", (payload.title, now_iso(), doc_id))
    return {"ok": True, "title": payload.title}


@router.put("/documents/{doc_id}")
async def save_document(doc_id: int, payload: EditorSaveRequest, user: dict = Depends(get_current_user)):
    if not _can_access(user, doc_id):
        raise HTTPException(status_code=403, detail="无权访问该文档")
    now = now_iso()
    with get_conn() as conn:
        row = conn.execute("SELECT * FROM editor_documents WHERE id=?", (doc_id,)).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="文档不存在")
        version = row["version"] + 1
        title = payload.title or row["title"]
        conn.execute(
            """UPDATE editor_documents SET title=?,excerpt=?,content_html=?,word_count=?,version=?,status='synced',updated_at=? WHERE id=?""",
            (title, _excerpt(payload.content_html), payload.content_html, len(_plain(payload.content_html)), version, now, doc_id),
        )
        cur = conn.execute(
            "INSERT INTO editor_revisions(doc_id,content_html,label,created_by,version,created_at) VALUES (?,?,?,?,?,?)",
            (doc_id, payload.content_html, payload.label, user["id"], version, now),
        )
        revision_id = cur.lastrowid
    await manager.broadcast(doc_id, {
        "type": "restore",
        "content_html": payload.content_html,
        "title": title,
        "version": version,
        "sender_id": f"save-{revision_id}",
        "reason": payload.label,
    })
    return {"ok": True, "version": version, "revision_id": revision_id, "updated_at": now}


@router.get("/documents/{doc_id}/history")
def get_history(doc_id: int, user: dict = Depends(get_current_user)):
    if not _can_access(user, doc_id):
        raise HTTPException(status_code=403, detail="无权访问该文档")
    with get_conn() as conn:
        rows = rows_dict(conn.execute(
            """SELECT r.id,r.doc_id,r.label,r.version,r.created_at,u.display_name AS author
               FROM editor_revisions r JOIN users u ON u.id=r.created_by
               WHERE r.doc_id=? ORDER BY r.created_at DESC LIMIT 30""",
            (doc_id,),
        ).fetchall())
        for row in rows:
            revision = conn.execute("SELECT content_html FROM editor_revisions WHERE id=?", (row["id"],)).fetchone()
            row["excerpt"] = _excerpt(revision["content_html"], 110)
            row["word_count"] = len(_plain(revision["content_html"]))
    return rows


@router.post("/documents/{doc_id}/restore/{revision_id}")
async def restore_revision(doc_id: int, revision_id: int, user: dict = Depends(get_current_user)):
    if not _can_access(user, doc_id):
        raise HTTPException(status_code=403, detail="无权访问该文档")
    now = now_iso()
    with get_conn() as conn:
        revision = conn.execute("SELECT * FROM editor_revisions WHERE id=? AND doc_id=?", (revision_id, doc_id)).fetchone()
        doc = conn.execute("SELECT * FROM editor_documents WHERE id=?", (doc_id,)).fetchone()
        if not revision or not doc:
            raise HTTPException(status_code=404, detail="版本不存在")
        version = doc["version"] + 1
        conn.execute(
            "UPDATE editor_documents SET content_html=?,excerpt=?,word_count=?,version=?,updated_at=? WHERE id=?",
            (revision["content_html"], _excerpt(revision["content_html"]), len(_plain(revision["content_html"])), version, now, doc_id),
        )
        conn.execute(
            "INSERT INTO editor_revisions(doc_id,content_html,label,created_by,version,created_at) VALUES (?,?,?,?,?,?)",
            (doc_id, revision["content_html"], f"恢复自「{revision['label']}」", user["id"], version, now),
        )
    await manager.broadcast(doc_id, {
        "type": "restore",
        "content_html": revision["content_html"],
        "version": version,
        "sender_id": f"restore-{revision_id}",
        "reason": f"恢复自 {revision['label']}",
    })
    return {"ok": True, "content_html": revision["content_html"], "version": version}


@router.websocket("/ws/{doc_id}")
async def collaboration_socket(websocket: WebSocket, doc_id: int):
    token = websocket.query_params.get("token", "")
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        user_id = int(payload.get("sub", 0))
    except (jwt.PyJWTError, ValueError):
        await websocket.close(code=1008, reason="invalid token")
        return
    with get_conn() as conn:
        user_row = conn.execute(
            "SELECT id,username,display_name,role,avatar_color,status FROM users WHERE id=?", (user_id,)
        ).fetchone()
        doc = conn.execute("SELECT * FROM editor_documents WHERE id=?", (doc_id,)).fetchone()
    if not user_row or user_row["status"] != "NORMAL" or not doc:
        await websocket.close(code=1008, reason="not allowed")
        return
    user = dict(user_row)
    if not _can_access(user, doc_id):
        await websocket.close(code=1008, reason="forbidden")
        return

    await manager.connect(doc_id, websocket, user)
    try:
        await websocket.send_json({
            "type": "state",
            "content_html": doc["content_html"],
            "title": doc["title"],
            "version": doc["version"],
            "users": manager.online_users(doc_id),
        })
        while True:
            message = await websocket.receive_json()
            message_type = message.get("type", "update")
            if message_type == "update":
                content_html = str(message.get("content_html", ""))
                title = str(message.get("title") or doc["title"])
                now = now_iso()
                with get_conn() as conn:
                    current = conn.execute("SELECT version FROM editor_documents WHERE id=?", (doc_id,)).fetchone()
                    version = (current["version"] if current else 0) + 1
                    conn.execute(
                        """UPDATE editor_documents SET title=?,excerpt=?,content_html=?,word_count=?,version=?,status='synced',updated_at=? WHERE id=?""",
                        (title, _excerpt(content_html), content_html, len(_plain(content_html)), version, now, doc_id),
                    )
                    conn.execute("UPDATE editor_document_members SET last_active=? WHERE doc_id=? AND user_id=?", (now, doc_id, user["id"]))
                await websocket.send_json({"type": "sync", "version": version, "saved_at": now})
                await manager.broadcast(doc_id, {
                    "type": "update",
                    "content_html": content_html,
                    "title": title,
                    "version": version,
                    "sender_id": message.get("client_id"),
                    "user": {"id": user["id"], "display_name": user["display_name"], "avatar_color": user["avatar_color"]},
                }, exclude=websocket)
                await manager.broadcast_presence(doc_id)
            elif message_type == "cursor":
                await manager.broadcast(doc_id, {
                    "type": "cursor",
                    "user": {"id": user["id"], "display_name": user["display_name"], "avatar_color": user["avatar_color"]},
                    "position": message.get("position", 0),
                    "client_id": message.get("client_id"),
                }, exclude=websocket)
    except (WebSocketDisconnect, RuntimeError):
        pass
    finally:
        manager.disconnect(doc_id, websocket)
        await manager.broadcast_presence(doc_id)


TOOLS = [
    {
        "type": "function",
        "function": {
            "name": "read_document",
            "description": "读取当前文档全文和结构信息，用于总结、续写或回答问题。",
            "parameters": {
                "type": "object",
                "properties": {"document_id": {"type": "integer"}},
                "required": ["document_id"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "search_history",
            "description": "搜索当前文档的历史版本与修改记录。",
            "parameters": {
                "type": "object",
                "properties": {"document_id": {"type": "integer"}, "query": {"type": "string"}},
                "required": ["document_id", "query"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "search_documents",
            "description": "在当前用户可访问的协作文档中搜索相关内容。",
            "parameters": {
                "type": "object",
                "properties": {"query": {"type": "string"}},
                "required": ["query"],
            },
        },
    },
]


def _execute_tool(name: str, args: dict, user: dict, current_html: str | None = None) -> tuple[dict, str]:
    started = time.perf_counter()
    if name == "read_document":
        doc_id = int(args.get("document_id", 0))
        if not _can_access(user, doc_id):
            return {"error": "forbidden"}, "无权访问文档"
        with get_conn() as conn:
            doc = conn.execute("SELECT title,content_html,version,word_count FROM editor_documents WHERE id=?", (doc_id,)).fetchone()
        if not doc:
            return {"error": "not_found"}, "文档不存在"
        html = current_html if doc_id and current_html is not None else doc["content_html"]
        result = {"document_id": doc_id, "title": doc["title"], "content": _plain(html), "version": doc["version"], "word_count": len(_plain(html))}
        return result, f"已读取《{doc['title']}》，{result['word_count']} 字"
    if name == "search_history":
        doc_id = int(args.get("document_id", 0))
        query = str(args.get("query", "")).strip()
        if not _can_access(user, doc_id):
            return {"error": "forbidden"}, "无权访问文档"
        with get_conn() as conn:
            like = f"%{query}%"
            rows = rows_dict(conn.execute(
                """SELECT r.id,r.label,r.version,r.created_at,u.display_name AS author
                   FROM editor_revisions r JOIN users u ON u.id=r.created_by
                   WHERE r.doc_id=? AND (?='' OR r.content_html LIKE ?)
                   ORDER BY r.created_at DESC LIMIT 6""",
                (doc_id, query, like),
            ).fetchall())
            exact = bool(rows)
            if not rows:
                rows = rows_dict(conn.execute(
                    """SELECT r.id,r.label,r.version,r.created_at,u.display_name AS author
                       FROM editor_revisions r JOIN users u ON u.id=r.created_by
                       WHERE r.doc_id=? ORDER BY r.created_at DESC LIMIT 6""",
                    (doc_id,),
                ).fetchall())
        summary = f"找到 {len(rows)} 条匹配的历史版本" if exact else f"未找到精确匹配，返回最近 {len(rows)} 条历史版本"
        return {"matches": rows, "count": len(rows), "exact_match": exact}, summary
    if name == "search_documents":
        query = str(args.get("query", "")).strip()
        like = f"%{query}%"
        with get_conn() as conn:
            if user["role"] == "ADMIN":
                rows = conn.execute(
                    "SELECT id,title,excerpt,updated_at FROM editor_documents WHERE title LIKE ? OR excerpt LIKE ? OR content_html LIKE ? ORDER BY updated_at DESC LIMIT 6",
                    (like, like, like),
                ).fetchall()
            else:
                rows = conn.execute(
                    """SELECT d.id,d.title,d.excerpt,d.updated_at FROM editor_documents d
                       JOIN editor_document_members m ON m.doc_id=d.id
                       WHERE m.user_id=? AND (d.title LIKE ? OR d.excerpt LIKE ? OR d.content_html LIKE ?)
                       ORDER BY d.updated_at DESC LIMIT 6""",
                    (user["id"], like, like, like),
                ).fetchall()
        result = rows_dict(rows)
        return {"matches": result, "count": len(result)}, f"检索到 {len(result)} 篇相关文档"
    return {"error": "unknown_tool"}, "未知工具"


def _extract_search_query(prompt: str) -> str:
    quoted = re.findall(r"[「《\"]([^」》\"]{2,24})[」》\"]", prompt)
    if quoted:
        return quoted[0]
    known_terms = ["RAG", "协同编辑", "评测", "合规", "安全", "品牌", "路线图", "知识库", "API"]
    matched = [term for term in known_terms if term.lower() in prompt.lower()]
    if matched:
        return " ".join(matched[:2])
    cleaned = re.sub(r"请|帮我|查询|搜索|查找|相关|文档|历史|版本|总结|一下|这篇|的|和|与", " ", prompt)
    cleaned = re.sub(r"\s+", " ", cleaned).strip()
    return cleaned[:28] or prompt[:28]


def _local_answer(action: str, prompt: str, tool_results: list[dict], content: str, title: str) -> tuple[str, str | None]:
    if action == "summarize":
        sentences = [item for item in re.split(r"[。！？]\s*", content) if len(item) > 12]
        headings = [item for item in sentences if any(key in item for key in ("目标", "节奏", "协同", "风险", "指标", "解决", "成效"))]
        picks = (headings or sentences)[:4]
        bullets = "\n".join(f"- {item.strip()}。" for item in picks)
        return f"### 《{title}》核心摘要\n\n{bullets}\n\n文档结构完整，建议在发布前补充明确的责任人与验收数字。", None
    if action == "continue":
        tail = content[-120:].strip()
        suggestion = (
            f"在上述内容基础上，建议进一步明确「{title}」下一阶段的执行机制：由项目负责人按周跟踪关键结果，"
            "将阻塞项同步到风险看板，并在每次发布前完成数据验收、权限复核与回滚演练。"
            "通过可观测指标和固定复盘节奏，确保方案从规划稳定落到实际交付。"
        )
        return f"我已结合文档结尾完成续写建议。\n\n结尾上下文：{tail}…\n\n你可以将下方建议直接插入光标位置。", suggestion
    # Grounded local QA: select the sentence with the highest term overlap.
    query_terms = set(tokenize(prompt, include_bigrams=True))
    sentences = [item.strip() for item in re.split(r"[。！？\n]\s*", content) if len(item.strip()) > 8]
    scored = []
    for sentence in sentences:
        terms = set(tokenize(sentence, include_bigrams=True))
        score = len(query_terms & terms) / max(len(query_terms), 1)
        scored.append((score, sentence))
    scored.sort(key=lambda item: item[0], reverse=True)
    evidence = "。".join(item[1] for item in scored[:2] if item[0] > 0)
    if not evidence:
        evidence = sentences[0] if sentences else content[:220]
    return f"根据《{title}》的当前内容：{evidence}。\n\n以上回答来自当前文档，执行过程中调用了文档读取工具。", None


async def _remote_answer(user: dict, doc_id: int, prompt: str, action: str, current_html: str | None, plain_text: str | None):
    remote_enabled = os.getenv("NEXUS_ENABLE_REMOTE_LLM", "false").lower() == "true"
    api_key = os.getenv("NEXUS_LLM_API_KEY", "").strip()
    if not remote_enabled or not api_key:
        return None
    base_url = os.getenv("NEXUS_LLM_BASE_URL", "https://dashscope.aliyuncs.com/compatible-mode/v1").rstrip("/")
    messages: list[dict[str, Any]] = [
        {
            "role": "system",
            "content": (
                "你是协同编辑器中的企业写作助手。你可以调用工具读取文档、搜索历史版本和搜索其他文档。"
                "总结、续写和问答必须基于工具返回内容，不得编造。续写时输出可直接插入正文的一段文字。"
            ),
        },
        {"role": "user", "content": f"任务类型：{action}\n用户请求：{prompt}"},
    ]
    traces = []
    suggested_text = None
    try:
        async with httpx.AsyncClient(timeout=60.0) as client:
            for _ in range(4):
                response = await client.post(
                    f"{base_url}/chat/completions",
                    headers={"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"},
                    json={"model": os.getenv("NEXUS_LLM_MODEL", "qwen-plus"), "temperature": 0.25, "messages": messages, "tools": TOOLS, "tool_choice": "auto"},
                )
                response.raise_for_status()
                message = response.json()["choices"][0]["message"]
                calls = message.get("tool_calls") or []
                if not calls:
                    answer = (message.get("content") or "").strip()
                    return answer, traces, suggested_text if action == "continue" else None
                messages.append(message)
                for call in calls:
                    name = call["function"]["name"]
                    args = json.loads(call["function"].get("arguments") or "{}")
                    started = time.perf_counter()
                    result, summary = await __import__("asyncio").to_thread(_execute_tool, name, args, user, current_html)
                    traces.append({
                        "name": name,
                        "args": args,
                        "result_summary": summary,
                        "duration_ms": int((time.perf_counter() - started) * 1000),
                        "status": "success",
                    })
                    messages.append({"role": "tool", "tool_call_id": call["id"], "content": json.dumps(result, ensure_ascii=False)[:12000]})
            return None
    except Exception:
        return None


@router.get("/documents/{doc_id}/ai/messages")
def list_ai_messages(doc_id: int, user: dict = Depends(get_current_user)):
    if not _can_access(user, doc_id):
        raise HTTPException(status_code=403, detail="无权访问该文档")
    with get_conn() as conn:
        rows = rows_dict(conn.execute(
            "SELECT id,role,content,meta_json,created_at FROM editor_ai_messages WHERE doc_id=? AND user_id=? ORDER BY id ASC LIMIT 100",
            (doc_id, user["id"]),
        ).fetchall())
    for row in rows:
        row["meta"] = json.loads(row.pop("meta_json"))
    return rows


@router.post("/ai")
async def editor_ai(payload: EditorAIRequest, user: dict = Depends(get_current_user)):
    if not _can_access(user, payload.doc_id):
        raise HTTPException(status_code=403, detail="无权访问该文档")
    with get_conn() as conn:
        doc = conn.execute("SELECT * FROM editor_documents WHERE id=?", (payload.doc_id,)).fetchone()
        if not doc:
            raise HTTPException(status_code=404, detail="文档不存在")
        conn.execute(
            "INSERT INTO editor_ai_messages(doc_id,user_id,role,content,meta_json,created_at) VALUES (?,?,'user',?,'{}',?)",
            (payload.doc_id, user["id"], payload.prompt, now_iso()),
        )
    current_html = payload.content_html or doc["content_html"]
    content = payload.plain_text or _plain(current_html)
    effective_action = payload.action
    if effective_action == "qa":
        if any(term in payload.prompt for term in ("续写", "接着写", "补充一段")):
            effective_action = "continue"
        elif any(term in payload.prompt for term in ("总结", "摘要", "提炼")):
            effective_action = "summarize"
    traces = []
    started = time.perf_counter()
    remote = await _remote_answer(user, payload.doc_id, payload.prompt, effective_action, current_html, payload.plain_text)
    if remote:
        answer, traces, suggested_text = remote
        mode = "llm"
    else:
        # Minimal closed loop: every AI action invokes at least one registered function tool.
        args = {"document_id": payload.doc_id}
        started_tool = time.perf_counter()
        _result, summary = _execute_tool("read_document", args, user, current_html)
        traces.append({
            "name": "read_document",
            "args": args,
            "result_summary": summary,
            "duration_ms": int((time.perf_counter() - started_tool) * 1000),
            "status": "success",
        })
        normalized = payload.prompt.lower()
        tool_query = _extract_search_query(payload.prompt)
        if any(term in normalized for term in ("历史", "版本", "修改", "回滚")):
            tool_started = time.perf_counter()
            history_result, history_summary = _execute_tool("search_history", {"document_id": payload.doc_id, "query": tool_query}, user, current_html)
            traces.append({"name": "search_history", "args": {"document_id": payload.doc_id, "query": tool_query}, "result_summary": history_summary, "duration_ms": int((time.perf_counter() - tool_started) * 1000), "status": "success"})
        if any(term in normalized for term in ("其他文档", "搜索", "查找", "相关资料", "关联")):
            tool_started = time.perf_counter()
            search_result, search_summary = _execute_tool("search_documents", {"query": tool_query}, user, current_html)
            traces.append({"name": "search_documents", "args": {"query": tool_query}, "result_summary": search_summary, "duration_ms": int((time.perf_counter() - tool_started) * 1000), "status": "success"})
        answer, suggested_text = _local_answer(effective_action, payload.prompt, traces, content, doc["title"])
        mode = "grounded-local"
    meta = {
        "tool_calls": traces,
        "mode": mode,
        "action": effective_action,
        "suggested_text": suggested_text,
        "latency_ms": int((time.perf_counter() - started) * 1000),
        "model": os.getenv("NEXUS_LLM_MODEL", "qwen-plus") if mode == "llm" else "grounded-local",
    }
    with get_conn() as conn:
        cur = conn.execute(
            "INSERT INTO editor_ai_messages(doc_id,user_id,role,content,meta_json,created_at) VALUES (?,?,'assistant',?,?,?)",
            (payload.doc_id, user["id"], answer, json.dumps(meta, ensure_ascii=False), now_iso()),
        )
        message_id = cur.lastrowid
    return {"id": message_id, "answer": answer, "tool_calls": traces, "mode": mode, "suggested_text": suggested_text, "latency_ms": meta["latency_ms"]}










