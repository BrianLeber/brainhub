import asyncio
from fastapi import APIRouter, Depends, HTTPException, Query, BackgroundTasks
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from sqlalchemy.orm import selectinload
from datetime import datetime

from app.database import get_db
from app.models import Node, Tag, NodeTag, NodeEmbedding
from app.schemas import NodeCreate, NodeUpdate, NodeOut, NodeSummary, SearchResult
from app.services import embeddings as emb_svc

router = APIRouter(prefix="/nodes", tags=["nodes"])


def _load_options():
    return [selectinload(Node.tags), selectinload(Node.embedding)]


async def _upsert_embedding(node_id: str, title: str, content, model: str, db_url: str):
    """Background task: compute and store embedding for a node."""
    from sqlalchemy.ext.asyncio import create_async_engine, async_sessionmaker, AsyncSession as AS
    engine = create_async_engine(db_url, echo=False)
    SessionLocal = async_sessionmaker(engine, expire_on_commit=False, class_=AS)
    text = emb_svc.node_text(title, content)
    if not text.strip():
        return
    vec = await emb_svc.embed_text_async(text)
    async with SessionLocal() as session:
        existing = await session.get(NodeEmbedding, node_id)
        if existing:
            existing.embedding = vec
            existing.updated_at = datetime.utcnow()
        else:
            session.add(NodeEmbedding(node_id=node_id, embedding=vec, model=model))
        await session.commit()
    await engine.dispose()


@router.get("", response_model=SearchResult)
async def list_nodes(
    project_id: str | None = Query(None),
    node_type: str | None = Query(None, alias="type"),
    status: str | None = Query(None),
    collection_id: str | None = Query(None),
    q: str | None = Query(None),
    limit: int = Query(50, le=500),
    offset: int = Query(0),
    db: AsyncSession = Depends(get_db),
):
    stmt = select(Node).options(*_load_options())
    if project_id:
        stmt = stmt.where(Node.project_id == project_id)
    if node_type:
        stmt = stmt.where(Node.type == node_type)
    if status:
        stmt = stmt.where(Node.status == status)
    if collection_id:
        stmt = stmt.where(Node.collection_id == collection_id)
    if q:
        stmt = stmt.where(Node.title.ilike(f"%{q}%"))

    count_stmt = select(func.count()).select_from(stmt.subquery())
    total = (await db.execute(count_stmt)).scalar_one()

    stmt = stmt.order_by(Node.updated_at.desc()).limit(limit).offset(offset)
    nodes = (await db.execute(stmt)).scalars().all()
    return {"nodes": nodes, "total": total}


@router.post("", response_model=NodeOut, status_code=201)
async def create_node(
    body: NodeCreate,
    background_tasks: BackgroundTasks,
    db: AsyncSession = Depends(get_db),
):
    from app.config import settings
    data = body.model_dump()
    node = Node(
        type=data["type"],
        title=data["title"],
        content=data.get("content"),
        status=data.get("status"),
        project_id=data.get("project_id"),
        collection_id=data.get("collection_id"),
        order_idx=data.get("order_idx", 0.0),
        extra=data.get("extra", {}),
    )
    db.add(node)
    await db.commit()
    await db.refresh(node, ["tags", "embedding"])

    background_tasks.add_task(
        _upsert_embedding,
        node.id, node.title, node.content, settings.embed_model, settings.database_url
    )
    return node


@router.get("/{node_id}", response_model=NodeOut)
async def get_node(node_id: str, db: AsyncSession = Depends(get_db)):
    result = await db.execute(
        select(Node).options(*_load_options()).where(Node.id == node_id)
    )
    node = result.scalar_one_or_none()
    if not node:
        raise HTTPException(404, "Node not found")
    return node


@router.patch("/{node_id}", response_model=NodeOut)
async def update_node(
    node_id: str,
    body: NodeUpdate,
    background_tasks: BackgroundTasks,
    db: AsyncSession = Depends(get_db),
):
    from app.config import settings
    result = await db.execute(
        select(Node).options(*_load_options()).where(Node.id == node_id)
    )
    node = result.scalar_one_or_none()
    if not node:
        raise HTTPException(404, "Node not found")

    data = body.model_dump(exclude_none=True)
    tag_ids = data.pop("tag_ids", None)

    for k, v in data.items():
        setattr(node, k, v)

    if tag_ids is not None:
        tags = (await db.execute(select(Tag).where(Tag.id.in_(tag_ids)))).scalars().all()
        node.tags = tags

    node.updated_at = datetime.utcnow()
    await db.commit()
    await db.refresh(node, ["tags", "embedding"])

    if "title" in data or "content" in data:
        background_tasks.add_task(
            _upsert_embedding,
            node.id, node.title, node.content, settings.embed_model, settings.database_url
        )
    return node


@router.delete("/{node_id}", status_code=204)
async def delete_node(node_id: str, db: AsyncSession = Depends(get_db)):
    node = await db.get(Node, node_id)
    if not node:
        raise HTTPException(404, "Node not found")
    await db.delete(node)
    await db.commit()
