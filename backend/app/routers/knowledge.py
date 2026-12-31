from __future__ import annotations

import json
from datetime import datetime, timedelta

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile

from ..database import UPLOAD_DIR, embed_text, get_conn, now_iso, rows_dict, tokenize
from ..schemas import CreateKBRequest
from ..security import can_access_kb, get_current_user
from ..services.documents import chunk_text, extract_document_bytes, persist_upload

router = APIRouter(tags=["knowledge"])


def accessible_kb_ids(user: dict) -> list[int]:
    with get_conn() as conn:
        if user["role"] == "ADMIN":
            rows = conn.execute("SELECT id FROM knowledge_bases ORDER BY id").fetchall()
        else:
            rows = conn.execute(
                "SELECT kb.id FROM knowledge_bases kb JOIN kb_members m ON m.kb_id=kb.id WHERE m.user_id=? ORDER BY kb.id",
                (user["id"],),
            ).fetchall()
    return [row["id"] for row in rows]


def serialize_kb(row) -> dict:
    item = dict(row)
    with get_conn() as conn:
        members = rows_dict(conn.execute(
            """SELECT u.id,u.display_name,u.username,u.avatar_color,m.role
               FROM kb_members m JOIN users u ON u.id=m.user_id WHERE m.kb_id=? ORDER BY m.role DESC,u.id LIMIT 5""",
            (item["id"],),
        ).fetchall())
    item["members"] = members
    item["member_count"] = len(members)
    item["retrieval_label"] = {
        "hybrid-rerank": "Hybrid + Rerank",
        "hybrid": "Hybrid · RRF",
        "semantic": "Semantic",
    }.get(item["retrieval_mode"], item["retrieval_mode"])
    return item


@router.get("/overview")
def overview(user: dict = Depends(get_current_user)):
    kb_ids = accessible_kb_ids(user)
    placeholders = ",".join("?" for _ in kb_ids) if kb_ids else "NULL"
    with get_conn() as conn:
        kb_rows = conn.execute(f"SELECT * FROM knowledge_bases WHERE id IN ({placeholders}) ORDER BY updated_at DESC", kb_ids).fetchall()
        kbs = [serialize_kb(row) for row in kb_rows]
        docs = rows_dict(conn.execute(
            f"""SELECT d.*, kb.name AS knowledge_base, kb.color AS kb_color
                FROM documents d JOIN knowledge_bases kb ON kb.id=d.kb_id
                WHERE d.kb_id IN ({placeholders}) ORDER BY d.updated_at DESC LIMIT 6""",
            kb_ids,
        ).fetchall())
        activities = rows_dict(conn.execute("SELECT * FROM activities ORDER BY created_at DESC LIMIT 7").fetchall())
        apps = [dict(app) for app in conn.execute("SELECT * FROM apps ORDER BY question_count DESC").fetchall()]
        accessible = {kb["id"] for kb in kbs}
        apps = [app for app in apps if any(kb_id in accessible for kb_id in json.loads(app["kb_ids"]))]
        total_chunks = sum(kb["chunk_count"] for kb in kbs)
        total_docs = sum(kb["document_count"] for kb in kbs)
        quality = round(sum(kb["quality_score"] for kb in kbs) / max(len(kbs), 1))
        users = conn.execute("SELECT COUNT(*) FROM users").fetchone()[0]
        counts = conn.execute("SELECT COUNT(*) FROM kb_members WHERE kb_id IN (" + placeholders + ")", kb_ids).fetchone()[0] if kb_ids else 0

    today = datetime.now()
    trend = []
    for offset in range(13, -1, -1):
        day = today - timedelta(days=offset)
        wave = (offset * 7) % 13
        trend.append({
            "date": day.strftime("%m/%d"),
            "queries": 1560 + (13 - offset) * 47 + wave * 18,
            "citations": 1180 + (13 - offset) * 36 + wave * 14,
            "accuracy": 88.2 + ((13 - offset) * 0.27) + (wave % 5) * 0.12,
        })

    return {
        "greeting_name": user["display_name"],
        "stats": {
            "knowledge_bases": len(kbs),
            "documents": total_docs,
            "chunks": total_chunks,
            "members": max(counts, users - 1),
            "queries_today": 2486,
            "quality": quality,
            "citation_rate": 96.8,
            "answer_accuracy": 92.4,
            "queries_delta": 12.6,
            "quality_delta": 3.8,
        },
        "trend": trend,
        "knowledge_bases": kbs[:6],
        "recent_documents": docs,
        "activities": activities,
        "apps": apps[:4],
        "health": {
            "retrieval_p95": 214,
            "generation_p95": 1840,
            "index_freshness": 2.6,
            "error_rate": 0.08,
            "vector_store": "healthy",
            "object_storage": "healthy",
            "model_gateway": "healthy",
        },
    }


@router.get("/knowledge-bases")
def list_knowledge_bases(user: dict = Depends(get_current_user)):
    kb_ids = accessible_kb_ids(user)
    if not kb_ids:
        return []
    placeholders = ",".join("?" for _ in kb_ids)
    with get_conn() as conn:
        rows = conn.execute(f"SELECT * FROM knowledge_bases WHERE id IN ({placeholders}) ORDER BY updated_at DESC", kb_ids).fetchall()
    return [serialize_kb(row) for row in rows]


@router.post("/knowledge-bases")
def create_knowledge_base(payload: CreateKBRequest, user: dict = Depends(get_current_user)):
    if user["role"] != "ADMIN":
        raise HTTPException(status_code=403, detail="仅管理员可以创建知识库")
    now = now_iso()
    with get_conn() as conn:
        cur = conn.execute(
            """INSERT INTO knowledge_bases(name,description,icon,color,category,visibility,owner_id,document_count,chunk_count,size_bytes,quality_score,status,retrieval_mode,embedding_model,created_at,updated_at)
               VALUES (?,?,?,?,?,?,?,0,0,0,0,'provisioning','hybrid-rerank','text-embedding-v4',?,?)""",
            (payload.name, payload.description, payload.icon, payload.color, payload.category, payload.visibility, user["id"], now, now),
        )
        kb_id = cur.lastrowid
        conn.execute("INSERT INTO kb_members(kb_id,user_id,role) VALUES (?,?,'owner')", (kb_id, user["id"]))
        conn.execute("INSERT INTO activities(actor,action,target,kind,created_at) VALUES (?,?,?,?,?)", (user["display_name"], "创建了知识库", payload.name, "publish", now))
        row = conn.execute("SELECT * FROM knowledge_bases WHERE id=?", (kb_id,)).fetchone()
    return serialize_kb(row)


@router.get("/knowledge-bases/{kb_id}")
def get_knowledge_base(kb_id: int, user: dict = Depends(get_current_user)):
    if not can_access_kb(user, kb_id):
        raise HTTPException(status_code=403, detail="无权访问该知识库")
    with get_conn() as conn:
        row = conn.execute("SELECT * FROM knowledge_bases WHERE id=?", (kb_id,)).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="知识库不存在")
        docs = rows_dict(conn.execute("SELECT * FROM documents WHERE kb_id=? ORDER BY updated_at DESC", (kb_id,)).fetchall())
        chunks = rows_dict(conn.execute("SELECT id,doc_id,content,page,heading,position FROM chunks WHERE kb_id=? ORDER BY id LIMIT 8", (kb_id,)).fetchall())
        apps_rows = conn.execute("SELECT * FROM apps").fetchall()
    apps = [dict(app) for app in apps_rows if kb_id in json.loads(app["kb_ids"])]
    result = serialize_kb(row)
    result["documents"] = docs
    result["chunk_preview"] = chunks
    result["apps"] = apps
    return result


@router.post("/knowledge-bases/{kb_id}/documents")
async def upload_document(kb_id: int, file: UploadFile = File(...), user: dict = Depends(get_current_user)):
    if not can_access_kb(user, kb_id):
        raise HTTPException(status_code=403, detail="无权访问该知识库")
    if not file.filename:
        raise HTTPException(status_code=400, detail="文件名为空")
    content = await file.read()
    if len(content) > 50 * 1024 * 1024:
        raise HTTPException(status_code=413, detail="单个文件不能超过 50MB")
    try:
        text, page_count, status = extract_document_bytes(file.filename, content)
    except Exception as exc:
        raise HTTPException(status_code=422, detail=f"文档解析失败：{exc}") from exc
    safe_name, path = persist_upload(None, file.filename, content)
    suffix = path.suffix.lower().lstrip(".") or "txt"
    now = now_iso()
    chunks = chunk_text(text)
    with get_conn() as conn:
        cur = conn.execute(
            """INSERT INTO documents(kb_id,name,file_type,size_bytes,status,chunk_count,page_count,summary,uploaded_by,source_path,created_at,updated_at)
               VALUES (?,?,?,?,?,?,?,?,?,?,?,?)""",
            (kb_id, file.filename, suffix, len(content), status, len(chunks), page_count, chunks[0]["content"][:160] if chunks else "未提取到正文", user["id"], str(path), now, now),
        )
        doc_id = cur.lastrowid
        for chunk in chunks:
            embedding = json.dumps(embed_text(chunk["content"]))
            chunk_cur = conn.execute(
                "INSERT INTO chunks(doc_id,kb_id,content,page,heading,position,embedding,created_at) VALUES (?,?,?,?,?,?,?,?)",
                (doc_id, kb_id, chunk["content"], chunk["page"], chunk["heading"], chunk["position"], embedding, now),
            )
            conn.execute("INSERT INTO document_chunks_fts(chunk_id,content,tokenized) VALUES (?,?,?)", (chunk_cur.lastrowid, chunk["content"], " ".join(tokenize(chunk["content"], True))))
        conn.execute(
            "UPDATE knowledge_bases SET document_count=document_count+1, chunk_count=chunk_count+?, size_bytes=size_bytes+?, quality_score=MAX(quality_score,86), updated_at=? WHERE id=?",
            (len(chunks), len(content), now, kb_id),
        )
        conn.execute("INSERT INTO activities(actor,action,target,kind,created_at) VALUES (?,?,?,?,?)", (user["display_name"], "上传并完成解析", file.filename, "index", now))
        row = conn.execute("SELECT * FROM documents WHERE id=?", (doc_id,)).fetchone()
    return {"document": dict(row), "parsed_chunks": len(chunks), "status": status}


@router.delete("/documents/{doc_id}")
def delete_document(doc_id: int, user: dict = Depends(get_current_user)):
    source_path = None
    with get_conn() as conn:
        doc = conn.execute("SELECT * FROM documents WHERE id=?", (doc_id,)).fetchone()
        if not doc:
            raise HTTPException(status_code=404, detail="文档不存在")
        if not can_access_kb(user, doc["kb_id"]):
            raise HTTPException(status_code=403, detail="无权操作")
        source_path = doc["source_path"]
        chunk_count = conn.execute("SELECT COUNT(*) FROM chunks WHERE doc_id=?", (doc_id,)).fetchone()[0]
        conn.execute("DELETE FROM document_chunks_fts WHERE chunk_id IN (SELECT id FROM chunks WHERE doc_id=?)", (doc_id,))
        conn.execute("DELETE FROM chunks WHERE doc_id=?", (doc_id,))
        conn.execute("DELETE FROM documents WHERE id=?", (doc_id,))
        conn.execute(
            "UPDATE knowledge_bases SET document_count=MAX(document_count-1,0), chunk_count=MAX(chunk_count-?,0), updated_at=? WHERE id=?",
            (chunk_count, now_iso(), doc["kb_id"]),
        )
    if source_path:
        cached = Path(source_path).resolve()
        if cached.parent == UPLOAD_DIR.resolve():
            cached.unlink(missing_ok=True)
    return {"ok": True}




