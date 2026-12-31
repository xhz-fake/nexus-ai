from __future__ import annotations

import hashlib
import json
import math
import os
import re
import sqlite3
from contextlib import contextmanager
from datetime import datetime, timedelta
from pathlib import Path
from typing import Any, Iterable

BASE_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = BASE_DIR / "data"
DATA_DIR.mkdir(parents=True, exist_ok=True)
DB_PATH = Path(os.getenv("DATABASE_PATH", DATA_DIR / "nexus.db"))
UPLOAD_DIR = DATA_DIR / "uploads"
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)


@contextmanager
def get_conn():
    conn = sqlite3.connect(DB_PATH, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def row_dict(row: sqlite3.Row | None) -> dict[str, Any] | None:
    return dict(row) if row else None


def rows_dict(rows: Iterable[sqlite3.Row]) -> list[dict[str, Any]]:
    return [dict(row) for row in rows]


def now_iso() -> str:
    return datetime.now().replace(microsecond=0).isoformat()


def hash_password(password: str) -> str:
    return hashlib.sha256(("nexus::" + password).encode("utf-8")).hexdigest()


SCHEMA = """
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  display_name TEXT NOT NULL,
  email TEXT,
  role TEXT NOT NULL DEFAULT 'USER',
  avatar_color TEXT DEFAULT '#3b6cf6',
  status TEXT NOT NULL DEFAULT 'NORMAL',
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS knowledge_bases (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  icon TEXT NOT NULL,
  color TEXT NOT NULL,
  category TEXT NOT NULL,
  visibility TEXT NOT NULL DEFAULT 'organization',
  owner_id INTEGER NOT NULL,
  document_count INTEGER NOT NULL DEFAULT 0,
  chunk_count INTEGER NOT NULL DEFAULT 0,
  size_bytes INTEGER NOT NULL DEFAULT 0,
  quality_score INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'healthy',
  retrieval_mode TEXT NOT NULL DEFAULT 'hybrid-rerank',
  embedding_model TEXT NOT NULL DEFAULT 'text-embedding-v4',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY(owner_id) REFERENCES users(id)
);
CREATE TABLE IF NOT EXISTS kb_members (
  kb_id INTEGER NOT NULL,
  user_id INTEGER NOT NULL,
  role TEXT NOT NULL DEFAULT 'viewer',
  PRIMARY KEY (kb_id, user_id)
);
CREATE TABLE IF NOT EXISTS documents (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  kb_id INTEGER NOT NULL,
  name TEXT NOT NULL,
  file_type TEXT NOT NULL,
  size_bytes INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'ready',
  chunk_count INTEGER NOT NULL DEFAULT 0,
  page_count INTEGER NOT NULL DEFAULT 0,
  summary TEXT,
  uploaded_by INTEGER NOT NULL,
  source_path TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY(kb_id) REFERENCES knowledge_bases(id)
);
CREATE TABLE IF NOT EXISTS chunks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  doc_id INTEGER NOT NULL,
  kb_id INTEGER NOT NULL,
  content TEXT NOT NULL,
  page INTEGER NOT NULL DEFAULT 1,
  heading TEXT,
  position INTEGER NOT NULL DEFAULT 0,
  embedding TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS apps (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  icon TEXT NOT NULL,
  accent TEXT NOT NULL,
  kb_ids TEXT NOT NULL,
  model TEXT NOT NULL,
  strategy TEXT NOT NULL,
  question_count INTEGER NOT NULL DEFAULT 0,
  accuracy REAL NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'online',
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS chat_sessions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  app_id INTEGER NOT NULL,
  title TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS chat_messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  session_id INTEGER NOT NULL,
  role TEXT NOT NULL,
  content TEXT NOT NULL,
  citations TEXT NOT NULL DEFAULT '[]',
  latency_ms INTEGER DEFAULT 0,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS eval_suites (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  kb_id INTEGER NOT NULL,
  case_count INTEGER NOT NULL,
  coverage INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'ready',
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS eval_runs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  suite_id INTEGER NOT NULL,
  name TEXT NOT NULL,
  strategy TEXT NOT NULL,
  status TEXT NOT NULL,
  context_recall REAL NOT NULL,
  answer_accuracy REAL NOT NULL,
  faithfulness REAL NOT NULL,
  latency_ms INTEGER NOT NULL,
  case_count INTEGER NOT NULL,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS agent_runs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  session_id INTEGER,
  title TEXT NOT NULL,
  status TEXT NOT NULL,
  duration_ms INTEGER NOT NULL,
  steps TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS activities (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  actor TEXT NOT NULL,
  action TEXT NOT NULL,
  target TEXT NOT NULL,
  kind TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS model_configs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  provider TEXT NOT NULL,
  model_type TEXT NOT NULL,
  model_id TEXT NOT NULL,
  protocol TEXT NOT NULL,
  dimension INTEGER,
  status TEXT NOT NULL,
  latency_ms INTEGER,
  monthly_calls INTEGER DEFAULT 0,
  is_default INTEGER DEFAULT 0
);
CREATE TABLE IF NOT EXISTS document_chunks_fts (
  chunk_id INTEGER PRIMARY KEY,
  content TEXT NOT NULL,
  tokenized TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS editor_documents (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  excerpt TEXT NOT NULL DEFAULT '',
  content_html TEXT NOT NULL DEFAULT '',
  owner_id INTEGER NOT NULL,
  folder TEXT NOT NULL DEFAULT '我的文档',
  icon TEXT NOT NULL DEFAULT 'file-text',
  color TEXT NOT NULL DEFAULT '#3767f5',
  status TEXT NOT NULL DEFAULT 'synced',
  word_count INTEGER NOT NULL DEFAULT 0,
  version INTEGER NOT NULL DEFAULT 1,
  is_starred INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY(owner_id) REFERENCES users(id)
);
CREATE TABLE IF NOT EXISTS editor_document_members (
  doc_id INTEGER NOT NULL,
  user_id INTEGER NOT NULL,
  role TEXT NOT NULL DEFAULT 'editor',
  last_active TEXT,
  PRIMARY KEY (doc_id, user_id)
);
CREATE TABLE IF NOT EXISTS editor_revisions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  doc_id INTEGER NOT NULL,
  content_html TEXT NOT NULL,
  label TEXT NOT NULL,
  created_by INTEGER NOT NULL,
  version INTEGER NOT NULL,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS editor_ai_messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  doc_id INTEGER NOT NULL,
  user_id INTEGER NOT NULL,
  role TEXT NOT NULL,
  content TEXT NOT NULL,
  meta_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL
);
"""


def init_db() -> None:
    from .seed import seed_database
    from .seed_editor import seed_editor_documents
    with get_conn() as conn:
        conn.executescript(SCHEMA)
        count = conn.execute("SELECT COUNT(*) FROM users").fetchone()[0]
    if count == 0:
        seed_database()
    with get_conn() as conn:
        editor_count = conn.execute("SELECT COUNT(*) FROM editor_documents").fetchone()[0]
    if editor_count == 0:
        seed_editor_documents()


def embed_text(text: str, dimensions: int = 128) -> list[float]:
    """Deterministic local embedding fallback; production can swap this adapter for an API."""
    vector = [0.0] * dimensions
    for token in tokenize(text, include_bigrams=True):
        digest = hashlib.blake2b(token.encode("utf-8"), digest_size=8).digest()
        idx = int.from_bytes(digest[:4], "little") % dimensions
        sign = 1.0 if digest[4] % 2 == 0 else -1.0
        vector[idx] += sign * (1.0 + digest[5] / 255.0)
    norm = math.sqrt(sum(value * value for value in vector)) or 1.0
    return [round(value / norm, 6) for value in vector]


def cosine(left: list[float], right: list[float]) -> float:
    if not left or not right:
        return 0.0
    return sum(a * b for a, b in zip(left, right))


TOKEN_RE = re.compile(r"[a-zA-Z0-9][a-zA-Z0-9_.:/-]*|[\u4e00-\u9fff]")


def tokenize(text: str, include_bigrams: bool = False) -> list[str]:
    text = text.lower().replace("gte-3000", "gte3000")
    tokens = TOKEN_RE.findall(text)
    if include_bigrams:
        cjk = "".join(tokens)
        chars = [char for char in cjk if "\u4e00" <= char <= "\u9fff"]
        tokens.extend(a + b for a, b in zip(chars, chars[1:]))
    return tokens


SYNONYM_GROUPS = [
    ("保修", "质保", "维修", "售后服务"),
    ("限流", "每分钟", "429", "retry-after", "重试"),
    ("退换货", "退货", "换货", "退款"),
    ("年假", "带薪假", "休假", "顺延"),
    ("数据泄露", "安全事件", "事件响应", "泄露"),
    ("可用性", "sla", "服务等级", "恢复时限"),
    ("接口", "api", "endpoint", "请求"),
    ("故障", "告警", "排查", "恢复"),
]


def keyword_score(query: str, content: str) -> float:
    normalized_query = query.lower().replace("gte-3000", "gte3000")
    normalized_content = content.lower().replace("gte-3000", "gte3000")
    q_tokens = set(tokenize(normalized_query, include_bigrams=True))
    c_tokens = tokenize(normalized_content, include_bigrams=True)
    if not q_tokens or not c_tokens:
        return 0.0
    counts = {token: c_tokens.count(token) for token in q_tokens}
    coverage = sum(1 for value in counts.values() if value) / max(len(q_tokens), 1)
    frequency = sum(min(value, 4) for value in counts.values()) / max(len(q_tokens), 1)
    exact_bonus = 0.18 if normalized_query in normalized_content else 0.0
    synonym_bonus = 0.0
    for group in SYNONYM_GROUPS:
        query_hit = any(term in normalized_query for term in group)
        content_hit = any(term in normalized_content for term in group)
        if query_hit and content_hit:
            synonym_bonus = 0.34
            break
    model_bonus = 0.18 if "gte3000" in normalized_query and "gte3000" in normalized_content else 0.0
    heading_bonus = 0.12 if any(term in normalized_content[:40] for term in ("保修", "质保", "年假", "限流", "退换货", "sla")) and any(term in normalized_query for term in ("保修", "质保", "年假", "限流", "退换", "sla")) else 0.0
    intent_bonus = 0.0
    if any(term in normalized_query for term in ("除外", "不在", "哪些情况", "范围")) and any(term in normalized_content for term in ("不在免费保修", "除外责任", "不在保修", "不属于免费保修")):
        intent_bonus = 0.24
    if any(term in normalized_query for term in ("多久", "期限", "几年", "保修期")) and any(term in normalized_content for term in ("个月", "保修期", "保修期限")):
        intent_bonus = max(intent_bonus, 0.16)
    return min(0.99, coverage * 0.44 + min(frequency, 2.0) * 0.09 + exact_bonus + synonym_bonus + model_bonus + heading_bonus + intent_bonus)



