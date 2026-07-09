from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from sqlalchemy.orm import selectinload

from app.database import get_db
from app.models import NodeLink, Node
from app.schemas import LinkCreate, LinkOut, NodeSummary

router = APIRouter(prefix="/links", tags=["links"])


@router.post("", response_model=LinkOut, status_code=201)
async def create_link(body: LinkCreate, db: AsyncSession = Depends(get_db)):
    link = NodeLink(**body.model_dump())
    db.add(link)
    try:
        await db.commit()
    except Exception:
        await db.rollback()
        raise HTTPException(409, "Link already exists")
    await db.refresh(link)
    return link


@router.delete("/{link_id}", status_code=204)
async def delete_link(link_id: str, db: AsyncSession = Depends(get_db)):
    link = await db.get(NodeLink, link_id)
    if not link:
        raise HTTPException(404, "Link not found")
    await db.delete(link)
    await db.commit()


@router.get("/node/{node_id}", response_model=dict)
async def get_node_links(node_id: str, db: AsyncSession = Depends(get_db)):
    """Return all links for a node with basic info about linked nodes."""
    out_result = await db.execute(
        select(NodeLink).where(NodeLink.source_id == node_id)
    )
    in_result = await db.execute(
        select(NodeLink).where(NodeLink.target_id == node_id)
    )
    outgoing = out_result.scalars().all()
    incoming = in_result.scalars().all()

    linked_ids = {l.target_id for l in outgoing} | {l.source_id for l in incoming}
    if linked_ids:
        nodes_result = await db.execute(
            select(Node).where(Node.id.in_(linked_ids))
        )
        # Node.tags is lazy="joined"; joined collection loads require unique()
        nodes_map = {n.id: n for n in nodes_result.scalars().unique().all()}
    else:
        nodes_map = {}

    def link_with_node(link, other_id):
        n = nodes_map.get(other_id)
        return {
            "link_id": link.id,
            "link_type": link.link_type,
            "label": link.label,
            "direction": "outgoing" if other_id == link.target_id else "incoming",
            "node": {"id": n.id, "type": n.type, "title": n.title} if n else None,
        }

    return {
        "outgoing": [link_with_node(l, l.target_id) for l in outgoing],
        "incoming": [link_with_node(l, l.source_id) for l in incoming],
    }
