import uuid
from datetime import datetime
from sqlalchemy import Column, String, Text, DateTime, Float, Integer, ForeignKey, UniqueConstraint
from sqlalchemy.dialects.postgresql import UUID, JSONB
from sqlalchemy.orm import relationship
from pgvector.sqlalchemy import Vector

from app.database import Base


def _uuid():
    return str(uuid.uuid4())


class Project(Base):
    __tablename__ = "projects"
    id          = Column(UUID(as_uuid=False), primary_key=True, default=_uuid)
    name        = Column(Text, nullable=False)
    description = Column(Text)
    color       = Column(String(7), default="#6366f1")
    icon        = Column(Text)
    created_at  = Column(DateTime(timezone=True), default=datetime.utcnow)
    updated_at  = Column(DateTime(timezone=True), default=datetime.utcnow)

    nodes        = relationship("Node", back_populates="project", lazy="dynamic")
    board_columns = relationship("BoardColumn", back_populates="project", order_by="BoardColumn.order_idx", cascade="all, delete-orphan")
    collections  = relationship("Collection", back_populates="project", cascade="all, delete-orphan")


class Tag(Base):
    __tablename__ = "tags"
    id    = Column(UUID(as_uuid=False), primary_key=True, default=_uuid)
    name  = Column(Text, unique=True, nullable=False)
    color = Column(String(7), default="#64748b")


class Collection(Base):
    __tablename__ = "collections"
    id          = Column(UUID(as_uuid=False), primary_key=True, default=_uuid)
    project_id  = Column(UUID(as_uuid=False), ForeignKey("projects.id", ondelete="CASCADE"))
    name        = Column(Text, nullable=False)
    description = Column(Text)
    fields      = Column(JSONB, default=list)
    created_at  = Column(DateTime(timezone=True), default=datetime.utcnow)
    updated_at  = Column(DateTime(timezone=True), default=datetime.utcnow)

    project = relationship("Project", back_populates="collections")
    nodes   = relationship("Node", back_populates="collection")


class BoardColumn(Base):
    __tablename__ = "board_columns"
    id         = Column(UUID(as_uuid=False), primary_key=True, default=_uuid)
    project_id = Column(UUID(as_uuid=False), ForeignKey("projects.id", ondelete="CASCADE"))
    name       = Column(Text, nullable=False)
    color      = Column(String(7), default="#64748b")
    order_idx  = Column(Integer, nullable=False, default=0)

    project = relationship("Project", back_populates="board_columns")


class Node(Base):
    __tablename__ = "nodes"
    id            = Column(UUID(as_uuid=False), primary_key=True, default=_uuid)
    type          = Column(String(50), nullable=False)
    title         = Column(Text, nullable=False, default="")
    content       = Column(JSONB)
    status        = Column(Text)
    project_id    = Column(UUID(as_uuid=False), ForeignKey("projects.id", ondelete="SET NULL"))
    collection_id = Column(UUID(as_uuid=False), ForeignKey("collections.id", ondelete="SET NULL"))
    order_idx     = Column(Float, default=0.0)
    created_at    = Column(DateTime(timezone=True), default=datetime.utcnow)
    updated_at    = Column(DateTime(timezone=True), default=datetime.utcnow)
    extra         = Column("extra", JSONB, default=dict)

    project    = relationship("Project", back_populates="nodes")
    collection = relationship("Collection", back_populates="nodes")
    tags       = relationship("Tag", secondary="node_tags", lazy="joined")
    embedding  = relationship("NodeEmbedding", back_populates="node", uselist=False, cascade="all, delete-orphan")

    outgoing_links = relationship("NodeLink", foreign_keys="NodeLink.source_id", back_populates="source", cascade="all, delete-orphan")
    incoming_links = relationship("NodeLink", foreign_keys="NodeLink.target_id", back_populates="target", cascade="all, delete-orphan")


class NodeTag(Base):
    __tablename__ = "node_tags"
    node_id = Column(UUID(as_uuid=False), ForeignKey("nodes.id", ondelete="CASCADE"), primary_key=True)
    tag_id  = Column(UUID(as_uuid=False), ForeignKey("tags.id",  ondelete="CASCADE"), primary_key=True)


class NodeLink(Base):
    __tablename__ = "node_links"
    __table_args__ = (UniqueConstraint("source_id", "target_id", "link_type"),)
    id         = Column(UUID(as_uuid=False), primary_key=True, default=_uuid)
    source_id  = Column(UUID(as_uuid=False), ForeignKey("nodes.id", ondelete="CASCADE"), nullable=False)
    target_id  = Column(UUID(as_uuid=False), ForeignKey("nodes.id", ondelete="CASCADE"), nullable=False)
    link_type  = Column(String(50), default="related")
    label      = Column(Text)
    created_at = Column(DateTime(timezone=True), default=datetime.utcnow)

    source = relationship("Node", foreign_keys=[source_id], back_populates="outgoing_links")
    target = relationship("Node", foreign_keys=[target_id], back_populates="incoming_links")


class NodeEmbedding(Base):
    __tablename__ = "node_embeddings"
    node_id    = Column(UUID(as_uuid=False), ForeignKey("nodes.id", ondelete="CASCADE"), primary_key=True)
    embedding  = Column(Vector(384))
    model      = Column(Text, default="all-MiniLM-L6-v2")
    updated_at = Column(DateTime(timezone=True), default=datetime.utcnow)

    node = relationship("Node", back_populates="embedding")
