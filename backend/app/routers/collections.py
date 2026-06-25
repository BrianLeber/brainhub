from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.database import get_db
from app.models import Collection
from app.schemas import CollectionCreate, CollectionOut

router = APIRouter(prefix="/collections", tags=["collections"])


@router.get("", response_model=list[CollectionOut])
async def list_collections(db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(Collection).order_by(Collection.created_at))
    return result.scalars().all()


@router.post("", response_model=CollectionOut, status_code=201)
async def create_collection(body: CollectionCreate, db: AsyncSession = Depends(get_db)):
    col = Collection(**body.model_dump())
    db.add(col)
    await db.commit()
    await db.refresh(col)
    return col


@router.get("/{col_id}", response_model=CollectionOut)
async def get_collection(col_id: str, db: AsyncSession = Depends(get_db)):
    col = await db.get(Collection, col_id)
    if not col:
        raise HTTPException(404, "Collection not found")
    return col


@router.delete("/{col_id}", status_code=204)
async def delete_collection(col_id: str, db: AsyncSession = Depends(get_db)):
    col = await db.get(Collection, col_id)
    if not col:
        raise HTTPException(404, "Collection not found")
    await db.delete(col)
    await db.commit()
