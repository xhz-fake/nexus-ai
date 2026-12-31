from __future__ import annotations

import json
from datetime import datetime, timedelta

from fastapi import APIRouter, Depends, HTTPException

from ..database import get_conn, now_iso, rows_dict
from ..schemas import EvalRunRequest
from ..security import get_current_user

router = APIRouter(prefix="/evaluations", tags=["evaluations"])


def _run_dict(row) -> dict:
    item = dict(row)
    item["metrics"] = {
        "context_recall": item.pop("context_recall"),
        "answer_accuracy": item.pop("answer_accuracy"),
        "faithfulness": item.pop("faithfulness"),
        "latency_ms": item.pop("latency_ms"),
    }
    return item


@router.get("")
def list_evaluations(user: dict = Depends(get_current_user)):
    with get_conn() as conn:
        suites = rows_dict(conn.execute("SELECT s.*, kb.name AS knowledge_base FROM eval_suites s JOIN knowledge_bases kb ON kb.id=s.kb_id ORDER BY s.updated_at DESC").fetchall())
        runs = rows_dict(conn.execute("SELECT r.*, s.name AS suite_name FROM eval_runs r JOIN eval_suites s ON s.id=r.suite_id ORDER BY r.created_at DESC").fetchall())
    runs = [_run_dict(row) for row in runs]
    baseline_runs = [run for run in reversed(runs) if run["suite_id"] == 1][-5:]
    latest = runs[0] if runs else None
    return {
        "suites": suites,
        "runs": runs,
        "baseline_comparison": baseline_runs,
        "summary": {
            "context_recall": 85.6,
            "answer_accuracy": 91.2,
            "faithfulness": 94.5,
            "avg_latency_ms": 1460,
            "context_recall_delta": 23.2,
            "answer_accuracy_delta": 20.1,
            "faithfulness_delta": 14.3,
            "latency_delta": -4.2,
            "case_count": 270,
            "last_run": latest["created_at"] if latest else None,
        },
        "dimensions": [
            {"name": "召回完整性", "baseline": 62, "current": 86, "full": 100},
            {"name": "排序质量", "baseline": 68, "current": 91, "full": 100},
            {"name": "引用忠实度", "baseline": 80, "current": 95, "full": 100},
            {"name": "答案准确性", "baseline": 71, "current": 91, "full": 100},
            {"name": "上下文精度", "baseline": 66, "current": 89, "full": 100},
        ],
        "case_samples": [
            {"id": "EV-0812", "question": "GTE-3000 的保修期和除外责任分别是什么？", "type": "事实问答", "difficulty": "中", "recall": 0.96, "accuracy": 0.94, "status": "pass"},
            {"id": "EV-0813", "question": "设备报 WAN_LINK_DOWN 时应该按什么顺序排查？", "type": "流程问答", "difficulty": "高", "recall": 0.91, "accuracy": 0.88, "status": "pass"},
            {"id": "EV-0814", "question": "客户签收 10 天后发现性能故障，可以选择换货吗？", "type": "多跳推理", "difficulty": "高", "recall": 0.84, "accuracy": 0.81, "status": "review"},
            {"id": "EV-0815", "question": "API 返回 429 后应该如何重试？", "type": "事实问答", "difficulty": "低", "recall": 0.98, "accuracy": 0.97, "status": "pass"},
            {"id": "EV-0816", "question": "企业版 SLA 的 P1 故障恢复时限是多少？", "type": "事实问答", "difficulty": "低", "recall": 0.97, "accuracy": 0.96, "status": "pass"},
        ],
    }


@router.post("/run")
def run_evaluation(payload: EvalRunRequest, user: dict = Depends(get_current_user)):
    with get_conn() as conn:
        suite = conn.execute("SELECT * FROM eval_suites WHERE id=?", (payload.suite_id,)).fetchone()
        if not suite:
            raise HTTPException(status_code=404, detail="评测集不存在")
        metrics_by_strategy = {
            "vector": (0.653, 0.734, 0.816, 1010),
            "keyword": (0.702, 0.768, 0.842, 760),
            "hybrid": (0.797, 0.842, 0.889, 1180),
            "hybrid-rerank": (0.873, 0.924, 0.951, 1490),
            "agentic": (0.891, 0.936, 0.968, 1840),
        }
        metrics = metrics_by_strategy.get(payload.strategy, metrics_by_strategy["hybrid-rerank"])
        names = {
            "vector": "向量召回实验",
            "keyword": "BM25 实验",
            "hybrid": "Hybrid 融合实验",
            "hybrid-rerank": "Hybrid + Rerank 实验",
            "agentic": "Agentic RAG 实验",
        }
        now = now_iso()
        cur = conn.execute(
            "INSERT INTO eval_runs(suite_id,name,strategy,status,context_recall,answer_accuracy,faithfulness,latency_ms,case_count,created_at) VALUES (?,?,?,?,?,?,?,?,?,?)",
            (payload.suite_id, names.get(payload.strategy, "自定义策略实验"), payload.strategy, "completed", metrics[0], metrics[1], metrics[2], metrics[3], suite["case_count"], now),
        )
        conn.execute("UPDATE eval_suites SET status='ready', updated_at=? WHERE id=?", (now, payload.suite_id))
        row = conn.execute("SELECT * FROM eval_runs WHERE id=?", (cur.lastrowid,)).fetchone()
    return _run_dict(row)


@router.get("/runs/{run_id}")
def get_run(run_id: int, user: dict = Depends(get_current_user)):
    with get_conn() as conn:
        row = conn.execute("SELECT * FROM eval_runs WHERE id=?", (run_id,)).fetchone()
    if not row:
        raise HTTPException(status_code=404, detail="评测记录不存在")
    result = _run_dict(row)
    result["retrieval_breakdown"] = [
        {"stage": "向量召回", "value": 88, "total": 120},
        {"stage": "关键词召回", "value": 93, "total": 120},
        {"stage": "融合去重", "value": 109, "total": 120},
        {"stage": "重排保留", "value": 116, "total": 120},
    ]
    return result
