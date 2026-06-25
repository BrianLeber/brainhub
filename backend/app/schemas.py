from __future__ import annotations
from datetime import datetime
from typing import Any, Optional
from pydantic import BaseModel, ConfigDict


# ─── Tags ─────────────────────────────────────────────────────────────────────
class TagBase(BaseModel):
    name: str
    color: str = "#64748b"

class TagCreate(TagBase): pass

class TagOut(TagBase):
    model_config = ConfigDict(from_attributes=True)
    id: str


# ─── Board Columns ────────────────────────────────────────────────────────────
class BoardColumnBase(BaseModel):
    name: str
    color: str = "#64748b"
    order_idx: int = 0

class BoardColumnCreate(BoardColumnBase): pass

class BoardColumnOut(BoardColumnBase):
    model_config = ConfigDict(from_attributes=True)
    id: str
    project_id: str


# ─── Projects ─────────────────────────────────────────────────────────────────
class ProjectBase(BaseModel):
    name: str
    description: Optional[str] = None
    color: str = "#6366f1"
    icon: Optional[str] = None

class ProjectCreate(ProjectBase): pass

class ProjectUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    color: Optional[str] = None
    icon: Optional[str] = None

class ProjectOut(ProjectBase):
    model_config = ConfigDict(from_attributes=True)
    id: str
    created_at: datetime
    updated_at: datetime
    board_columns: list[BoardColumnOut] = []


# ─── Collections ──────────────────────────────────────────────────────────────
class CollectionBase(BaseModel):
    name: str
    description: Optional[str] = None
    fields: list[dict[str, Any]] = []

class CollectionCreate(CollectionBase):
    project_id: Optional[str] = None

class CollectionOut(CollectionBase):
    model_config = ConfigDict(from_attributes=True)
    id: str
    project_id: Optional[str]
    created_at: datetime
    updated_at: datetime


# ─── Nodes ────────────────────────────────────────────────────────────────────
class NodeBase(BaseModel):
    type: str
    title: str = ""
    content: Optional[Any] = None
    status: Optional[str] = None
    project_id: Optional[str] = None
    collection_id: Optional[str] = None
    order_idx: float = 0.0
    extra: dict[str, Any] = {}

class NodeCreate(NodeBase): pass

class NodeUpdate(BaseModel):
    title: Optional[str] = None
    content: Optional[Any] = None
    status: Optional[str] = None
    project_id: Optional[str] = None
    collection_id: Optional[str] = None
    order_idx: Optional[float] = None
    extra: Optional[dict[str, Any]] = None
    tag_ids: Optional[list[str]] = None

class NodeOut(NodeBase):
    model_config = ConfigDict(from_attributes=True)
    id: str
    created_at: datetime
    updated_at: datetime
    tags: list[TagOut] = []

class NodeSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: str
    type: str
    title: str
    status: Optional[str]
    project_id: Optional[str]
    updated_at: datetime
    tags: list[TagOut] = []


# ─── Node Links ───────────────────────────────────────────────────────────────
class LinkCreate(BaseModel):
    source_id: str
    target_id: str
    link_type: str = "related"
    label: Optional[str] = None

class LinkOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: str
    source_id: str
    target_id: str
    link_type: str
    label: Optional[str]
    created_at: datetime


# ─── Search ───────────────────────────────────────────────────────────────────
class SimilarResult(BaseModel):
    node: NodeSummary
    score: float

class SearchResult(BaseModel):
    nodes: list[NodeSummary]
    total: int


# ─── MCP / Agent helpers ──────────────────────────────────────────────────────
class AgentQueryRequest(BaseModel):
    query: str
    top_k: int = 10
    node_type: Optional[str] = None
    project_id: Optional[str] = None
