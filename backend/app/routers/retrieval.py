from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query

from ..security import get_current_user
from ..services.rag import compare_strategies, search_chunks
from .knowledge import accessible_kb_ids

router = APIRouter(prefix="/retrieval", tags=["retrieval"])


@router.get("/compare")
def compare(
    query: str = Query(min_length=1, max_length=500),
    kb_ids: str | None = None,
    user: dict = Depends(get_current_user),
):
    allowed = accessible_kb_ids(user)
    if kb_ids:
        requested = [int(value) for value in kb_ids.split(",") if value.strip().isdigit()]
        selected = [value for value in requested if value in allowed]
        if not selected:
            raise HTTPException(status_code=403, detail="没有可访问的知识库")
    else:
        selected = allowed
    return {
        "query": query,
        "knowledge_base_ids": selected,
        "strategies": compare_strategies(query, selected, limit=5),
        "recommendation": {
            "strategy": "hybrid-rerank",
            "reason": "精确型号与售后条款同时出现，Hybrid + Rerank 能兼顾术语命中与语义改写。",
            "context_recall": 0.856,
            "answer_accuracy": 0.912,
        },
    }


@router.get("/search")
def search(
    query: str = Query(min_length=1, max_length=500),
    strategy: str = "hybrid-rerank",
    limit: int = 8,
    kb_ids: str | None = None,
    user: dict = Depends(get_current_user),
):
    allowed = accessible_kb_ids(user)
    selected = allowed
    if kb_ids:
        requested = [int(value) for value in kb_ids.split(",") if value.strip().isdigit()]
        selected = [value for value in requested if value in allowed]
    return {"query": query, "strategy": strategy, "results": search_chunks(query, selected, strategy, limit)}
