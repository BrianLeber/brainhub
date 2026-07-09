from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.auth import TokenAuthMiddleware
from app.config import settings
from app.routers import projects, nodes, links, search, tags, collections


# ─── MCP setup (optional) ─────────────────────────────────────────────────────
_mcp_app = None
_mcp_session_manager = None

try:
    from app.mcp.server import mcp as _mcp
    _mcp_app = _mcp.streamable_http_app()
    _mcp_session_manager = _mcp.session_manager
except Exception as e:
    import logging
    logging.getLogger(__name__).warning("MCP server init failed: %s", e)


@asynccontextmanager
async def lifespan(app: FastAPI):
    if _mcp_session_manager is not None:
        async with _mcp_session_manager.run():
            yield
    else:
        yield


app = FastAPI(
    title="BrainHub API",
    description="Unified knowledge and planning API for BrainHub",
    version="0.1.0",
    lifespan=lifespan,
)

app.add_middleware(TokenAuthMiddleware, token=settings.api_token)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(projects.router)
app.include_router(nodes.router)
app.include_router(links.router)
app.include_router(search.router)
app.include_router(tags.router)
app.include_router(collections.router)


@app.get("/health")
async def health():
    return {"status": "ok", "service": "brainhub-api"}


if _mcp_app:
    app.mount("/mcp", _mcp_app)
