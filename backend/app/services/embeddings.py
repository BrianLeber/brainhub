import asyncio
import logging
from functools import lru_cache
from typing import Optional

logger = logging.getLogger(__name__)

_model = None


def _load_model(model_name: str):
    global _model
    if _model is None:
        from sentence_transformers import SentenceTransformer
        logger.info("Loading embedding model %s", model_name)
        _model = SentenceTransformer(model_name)
        logger.info("Embedding model loaded")
    return _model


def embed_text(text: str, model_name: str = "all-MiniLM-L6-v2") -> list[float]:
    model = _load_model(model_name)
    vec = model.encode(text, normalize_embeddings=True)
    return vec.tolist()


async def embed_text_async(text: str, model_name: str = "all-MiniLM-L6-v2") -> list[float]:
    loop = asyncio.get_event_loop()
    return await loop.run_in_executor(None, embed_text, text, model_name)


def node_text(title: str, content: Optional[dict]) -> str:
    """Extract plain text from a node for embedding."""
    parts = [title]
    if content and isinstance(content, dict):
        parts.append(_extract_tiptap_text(content))
    return " ".join(p for p in parts if p).strip()


def _extract_tiptap_text(node: dict) -> str:
    """Recursively pull text from a TipTap JSON document."""
    if node.get("type") == "text":
        return node.get("text", "")
    children = node.get("content", [])
    return " ".join(_extract_tiptap_text(c) for c in children)
