from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from sqlalchemy.orm import selectinload

from app.database import get_db
from app.models import Project, BoardColumn
from app.schemas import ProjectCreate, ProjectUpdate, ProjectOut, BoardColumnCreate, BoardColumnOut

router = APIRouter(prefix="/projects", tags=["projects"])


def _project_opts():
    return [selectinload(Project.board_columns)]

DEFAULT_COLUMNS = [
    ("Backlog",      "#94a3b8", 0),
    ("In Progress",  "#3b82f6", 1),
    ("Review",       "#f59e0b", 2),
    ("Done",         "#22c55e", 3),
]


@router.get("", response_model=list[ProjectOut])
async def list_projects(db: AsyncSession = Depends(get_db)):
    result = await db.execute(
        select(Project).options(*_project_opts()).order_by(Project.created_at)
    )
    return result.scalars().all()


@router.post("", response_model=ProjectOut, status_code=201)
async def create_project(body: ProjectCreate, db: AsyncSession = Depends(get_db)):
    project = Project(**body.model_dump())
    db.add(project)
    await db.flush()
    for name, color, order in DEFAULT_COLUMNS:
        db.add(BoardColumn(project_id=project.id, name=name, color=color, order_idx=order))
    await db.commit()
    result = await db.execute(
        select(Project).options(*_project_opts()).where(Project.id == project.id)
    )
    return result.scalar_one()


@router.get("/{project_id}", response_model=ProjectOut)
async def get_project(project_id: str, db: AsyncSession = Depends(get_db)):
    result = await db.execute(
        select(Project).options(*_project_opts()).where(Project.id == project_id)
    )
    project = result.scalar_one_or_none()
    if not project:
        raise HTTPException(404, "Project not found")
    return project


@router.patch("/{project_id}", response_model=ProjectOut)
async def update_project(project_id: str, body: ProjectUpdate, db: AsyncSession = Depends(get_db)):
    result = await db.execute(
        select(Project).options(*_project_opts()).where(Project.id == project_id)
    )
    project = result.scalar_one_or_none()
    if not project:
        raise HTTPException(404, "Project not found")
    for k, v in body.model_dump(exclude_none=True).items():
        setattr(project, k, v)
    await db.commit()
    await db.refresh(project)
    return project


@router.delete("/{project_id}", status_code=204)
async def delete_project(project_id: str, db: AsyncSession = Depends(get_db)):
    project = await db.get(Project, project_id)
    if not project:
        raise HTTPException(404, "Project not found")
    await db.delete(project)
    await db.commit()


# ─── Board columns ────────────────────────────────────────────────────────────

@router.get("/{project_id}/columns", response_model=list[BoardColumnOut])
async def list_columns(project_id: str, db: AsyncSession = Depends(get_db)):
    result = await db.execute(
        select(BoardColumn)
        .where(BoardColumn.project_id == project_id)
        .order_by(BoardColumn.order_idx)
    )
    return result.scalars().all()


@router.post("/{project_id}/columns", response_model=BoardColumnOut, status_code=201)
async def create_column(project_id: str, body: BoardColumnCreate, db: AsyncSession = Depends(get_db)):
    col = BoardColumn(project_id=project_id, **body.model_dump())
    db.add(col)
    await db.commit()
    await db.refresh(col)
    return col


@router.patch("/{project_id}/columns/{col_id}", response_model=BoardColumnOut)
async def update_column(project_id: str, col_id: str, body: BoardColumnCreate, db: AsyncSession = Depends(get_db)):
    col = await db.get(BoardColumn, col_id)
    if not col or col.project_id != project_id:
        raise HTTPException(404, "Column not found")
    for k, v in body.model_dump(exclude_none=True).items():
        setattr(col, k, v)
    await db.commit()
    await db.refresh(col)
    return col


@router.delete("/{project_id}/columns/{col_id}", status_code=204)
async def delete_column(project_id: str, col_id: str, db: AsyncSession = Depends(get_db)):
    col = await db.get(BoardColumn, col_id)
    if not col or col.project_id != project_id:
        raise HTTPException(404, "Column not found")
    await db.delete(col)
    await db.commit()
