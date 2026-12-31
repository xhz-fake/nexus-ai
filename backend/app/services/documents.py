from __future__ import annotations

import io
import os
import re
import uuid
import zipfile
from pathlib import Path
from xml.etree import ElementTree

from docx import Document as WordDocument
from pypdf import PdfReader

from ..database import UPLOAD_DIR, embed_text, tokenize


def _clean(text: str) -> str:
    text = re.sub(r"[ \t]+", " ", text)
    text = re.sub(r"\n{3,}", "\n\n", text)
    return text.strip()


def extract_document_bytes(filename: str, content: bytes) -> tuple[str, int, str]:
    suffix = Path(filename).suffix.lower()
    if suffix in (".txt", ".md", ".csv", ".json"):
        for encoding in ("utf-8", "gb18030", "latin-1"):
            try:
                return _clean(content.decode(encoding)), 1, "ready"
            except UnicodeDecodeError:
                continue
        return _clean(content.decode("utf-8", errors="ignore")), 1, "ready"

    if suffix == ".pdf":
        reader = PdfReader(io.BytesIO(content))
        pages = [page.extract_text() or "" for page in reader.pages]
        return _clean("\n\n".join(pages)), max(1, len(pages)), "ready"

    if suffix == ".docx":
        document = WordDocument(io.BytesIO(content))
        text = "\n".join(paragraph.text for paragraph in document.paragraphs)
        for table in document.tables:
            for row in table.rows:
                text += "\n" + " | ".join(cell.text for cell in row.cells)
        return _clean(text), 1, "ready"

    if suffix == ".pptx":
        texts: list[str] = []
        with zipfile.ZipFile(io.BytesIO(content)) as archive:
            slide_names = sorted(name for name in archive.namelist() if re.match(r"ppt/slides/slide\d+\.xml$", name))
            for name in slide_names:
                root = ElementTree.fromstring(archive.read(name))
                texts.extend(node.text or "" for node in root.iter() if node.tag.endswith("}t"))
        return _clean("\n".join(texts)), max(1, len(slide_names)), "ready"

    if suffix in (".png", ".jpg", ".jpeg", ".webp", ".tif", ".tiff"):
        return (
            "图片已上传，待 OCR 引擎识别文字。当前演示环境未安装本地 OCR 依赖，"
            "可在生产配置中接入 RapidOCR 或 PaddleOCR 后重新解析。",
            1,
            "needs_review",
        )

    raise ValueError("暂不支持该文件格式，请上传 PDF、Word、Markdown、TXT、PPTX 或图片")


def chunk_text(text: str, max_chars: int = 620, overlap: int = 80) -> list[dict]:
    paragraphs = [part.strip() for part in re.split(r"\n\s*\n", text) if part.strip()]
    if not paragraphs:
        return []
    chunks: list[str] = []
    current = ""
    for paragraph in paragraphs:
        if len(paragraph) > max_chars:
            if current:
                chunks.append(current)
                current = ""
            for start in range(0, len(paragraph), max_chars - overlap):
                chunks.append(paragraph[start : start + max_chars])
            continue
        candidate = (current + "\n\n" + paragraph).strip()
        if len(candidate) <= max_chars:
            current = candidate
        else:
            if current:
                chunks.append(current)
            current = paragraph
    if current:
        chunks.append(current)

    result = []
    for index, chunk in enumerate(chunks):
        heading = chunk.split("\n", 1)[0][:36] if len(chunk) < 80 else f"片段 {index + 1}"
        result.append({"content": chunk, "heading": heading, "position": index, "page": index + 1})
    return result


def persist_upload(conn, filename: str, content: bytes) -> tuple[str, Path]:
    safe_name = re.sub(r"[^0-9A-Za-z\u4e00-\u9fff._-]+", "_", filename)
    object_key = f"{uuid.uuid4().hex[:10]}_{safe_name}"
    path = UPLOAD_DIR / object_key
    path.write_bytes(content)

    # Docker deployments mirror uploads to MinIO while retaining a local cache.
    endpoint = os.getenv("MINIO_ENDPOINT")
    if endpoint:
        try:
            from minio import Minio

            bucket = os.getenv("MINIO_BUCKET", "nexus-documents")
            client = Minio(
                endpoint,
                access_key=os.getenv("MINIO_ACCESS_KEY", "nexus"),
                secret_key=os.getenv("MINIO_SECRET_KEY", "nexus-minio-secret"),
                secure=os.getenv("MINIO_SECURE", "false").lower() == "true",
            )
            if not client.bucket_exists(bucket):
                client.make_bucket(bucket)
            client.put_object(bucket, object_key, io.BytesIO(content), length=len(content), content_type="application/octet-stream")
        except Exception:
            # Local persistence remains the source of truth in standalone mode.
            pass
    return safe_name, path


