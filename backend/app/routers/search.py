from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, text
from sqlalchemy.orm import selectinload

from app.database import get_db
from app.models import Node, NodeEmbedding
from app.schemas import SimilarResult, NodeSummary, AgentQueryRequest
from app.services import embeddings as emb_svc

router = APIRouter(prefix="/search", tags=["search"])


@router.get("/similar/{node_id}", response_model=list[SimilarResult])
async def similar_to_node(
    node_id: str,
    top_k: int = Query(10, le=50),
    db: AsyncSession = Depends(get_db),
):
    emb = await db.get(NodeEmbedding, node_id)
    if not emb or emb.embedding is None:
        return []
    return await _vector_search(db, emb.embedding, top_k, exclude_id=node_id)


@router.post("/query", response_model=list[SimilarResult])
async def query_similar(body: AgentQueryRequest, db: AsyncSession = Depends(get_db)):
    vec = await emb_svc.embed_text_async(body.query)
    results = await _vector_search(db, vec, body.top_k, node_type=body.node_type, project_id=body.project_id)
    return results


async def _vector_search(
    db: AsyncSession,
    vec: list[float],
    top_k: int,
    exclude_id: str | None = None,
    node_type: str | None = None,
    project_id: str | None = None,
) -> list[SimilarResult]:
    vec_str = "[" + ",".join(str(x) for x in vec) + "]"

    where_clauses = ["ne.embedding IS NOT NULL"]
    if exclude_id:
        where_clauses.append(f"n.id != '{exclude_id}'")
    if node_type:
        where_clauses.append(f"n.type = '{node_type}'")
    if project_id:
        where_clauses.append(f"n.project_id = '{project_id}'")

    where_sql = " AND ".join(where_clauses)

    sql = text(f"""
        SELECT
            n.id, n.type, n.title, n.status, n.project_id, n.updated_at,
            1 - (ne.embedding <=> '{vec_str}'::vector) AS score
        FROM node_embeddings ne
        JOIN nodes n ON n.id = ne.node_id
        WHERE {where_sql}
        ORDER BY ne.embedding <=> '{vec_str}'::vector
        LIMIT :top_k
    """)
    rows = (await db.execute(sql, {"top_k": top_k})).mappings().all()

    results = []
    for row in rows:
        node = NodeSummary(
            id=str(row["id"]),
            type=row["type"],
            title=row["title"],
            status=row["status"],
            project_id=str(row["project_id"]) if row["project_id"] else None,
            updated_at=row["updated_at"],
            tags=[],
        )
        results.append(SimilarResult(node=node, score=float(row["score"])))
    return results
