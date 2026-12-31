from __future__ import annotations

from typing import Any

from pydantic import BaseModel, Field


class LoginRequest(BaseModel):
    username: str
    password: str


class ChatRequest(BaseModel):
    app_id: int = 1
    session_id: int | None = None
    message: str = Field(min_length=1, max_length=4000)
    strategy: str = "hybrid-rerank"


class CreateSessionRequest(BaseModel):
    app_id: int = 1
    title: str = "新对话"


class CreateKBRequest(BaseModel):
    name: str = Field(min_length=2, max_length=80)
    description: str = ""
    category: str = "通用知识"
    visibility: str = "organization"
    color: str = "#3767f5"
    icon: str = "boxes"


class EvalRunRequest(BaseModel):
    suite_id: int = 1
    strategy: str = "hybrid-rerank"


class FeedbackRequest(BaseModel):
    rating: str
    comment: str = ""


class ProfileUpdate(BaseModel):
    display_name: str
    email: str | None = None

class EditorCreateRequest(BaseModel):
    title: str = Field(default="未命名文档", min_length=1, max_length=120)
    folder: str = "我的文档"


class EditorSaveRequest(BaseModel):
    title: str | None = None
    content_html: str
    label: str = "手动保存"


class EditorAIRequest(BaseModel):
    doc_id: int
    prompt: str = Field(min_length=1, max_length=4000)
    action: str = "qa"
    content_html: str | None = None
    plain_text: str | None = None


class EditorTitleRequest(BaseModel):
    title: str = Field(min_length=1, max_length=120)

class EditorMemberRequest(BaseModel):
    user_id: int
    role: str = "editor"
