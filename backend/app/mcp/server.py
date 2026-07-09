"""
BrainHub MCP Server

Exposes BrainHub tools to Claude agents via the Model Context Protocol.
Mount at /mcp in the FastAPI app.
"""
import json
import httpx
from mcp.server.fastmcp import FastMCP

from app.config import settings

mcp = FastMCP("BrainHub", stateless_http=True, streamable_http_path="/mcp")
_BASE = "http://localhost:8000"  # self-call within the same container
_HEADERS = {"Authorization": f"Bearer {settings.api_token}"} if settings.api_token else {}


async def _api(path: str, method="GET", **kwargs):
    # Async is required: sync tools run directly on the server's event loop,
    # so a blocking self-request to this same server deadlocks.
    async with httpx.AsyncClient(base_url=_BASE, timeout=30, headers=_HEADERS) as c:
        r = await c.request(method, path, **kwargs)
        r.raise_for_status()
        return r.json()


# ─── Projects ─────────────────────────────────────────────────────────────────

@mcp.tool()
async def list_projects() -> str:
    """List all BrainHub projects."""
    return json.dumps(await _api("/projects"))


@mcp.tool()
async def create_project(name: str, description: str = "", color: str = "#6366f1") -> str:
    """Create a new project."""
    return json.dumps(await _api("/projects", "POST", json={"name": name, "description": description, "color": color}))


# ─── Nodes ────────────────────────────────────────────────────────────────────

@mcp.tool()
async def list_nodes(project_id: str = "", node_type: str = "", status: str = "", q: str = "", limit: int = 50) -> str:
    """List nodes. Filter by project_id, type (doc/task/record/note), status, or text query."""
    params = {"limit": limit}
    if project_id: params["project_id"] = project_id
    if node_type:  params["type"] = node_type
    if status:     params["status"] = status
    if q:          params["q"] = q
    return json.dumps(await _api("/nodes", params=params))


@mcp.tool()
async def get_node(node_id: str) -> str:
    """Get a single node by ID, including full content."""
    return json.dumps(await _api(f"/nodes/{node_id}"))


@mcp.tool()
async def create_node(
    title: str,
    node_type: str = "note",
    content_text: str = "",
    status: str = "",
    project_id: str = "",
    metadata: str = "{}",
) -> str:
    """
    Create a node. node_type: doc | task | record | note.
    content_text is stored as plain-text wrapped in a TipTap paragraph.
    """
    content = None
    if content_text:
        content = {
            "type": "doc",
            "content": [{"type": "paragraph", "content": [{"type": "text", "text": content_text}]}]
        }
    body: dict = {"type": node_type, "title": title}
    if content:    body["content"] = content
    if status:     body["status"] = status
    if project_id: body["project_id"] = project_id
    body["metadata"] = json.loads(metadata)
    return json.dumps(await _api("/nodes", "POST", json=body))


@mcp.tool()
async def update_node(node_id: str, title: str = "", status: str = "", content_text: str = "") -> str:
    """Update a node's title, status, or content."""
    body: dict = {}
    if title:        body["title"] = title
    if status:       body["status"] = status
    if content_text:
        body["content"] = {
            "type": "doc",
            "content": [{"type": "paragraph", "content": [{"type": "text", "text": content_text}]}]
        }
    return json.dumps(await _api(f"/nodes/{node_id}", "PATCH", json=body))


@mcp.tool()
async def delete_node(node_id: str) -> str:
    """Delete a node permanently."""
    await _api(f"/nodes/{node_id}", "DELETE")
    return json.dumps({"deleted": node_id})


# ─── Links ────────────────────────────────────────────────────────────────────

@mcp.tool()
async def link_nodes(source_id: str, target_id: str, link_type: str = "related", label: str = "") -> str:
    """Create an explicit link between two nodes."""
    body = {"source_id": source_id, "target_id": target_id, "link_type": link_type}
    if label: body["label"] = label
    return json.dumps(await _api("/links", "POST", json=body))


@mcp.tool()
async def get_node_links(node_id: str) -> str:
    """Get all explicit links for a node (incoming and outgoing)."""
    return json.dumps(await _api(f"/links/node/{node_id}"))


# ─── Semantic Search ──────────────────────────────────────────────────────────

@mcp.tool()
async def semantic_search(query: str, top_k: int = 10, node_type: str = "", project_id: str = "") -> str:
    """Find nodes semantically similar to a natural-language query using vector embeddings."""
    body: dict = {"query": query, "top_k": top_k}
    if node_type:  body["node_type"] = node_type
    if project_id: body["project_id"] = project_id
    return json.dumps(await _api("/search/query", "POST", json=body))


@mcp.tool()
async def find_similar(node_id: str, top_k: int = 10) -> str:
    """Find nodes similar to a given node by vector cosine similarity."""
    return json.dumps(await _api(f"/search/similar/{node_id}", params={"top_k": top_k}))


# ─── Tags ─────────────────────────────────────────────────────────────────────

@mcp.tool()
async def list_tags() -> str:
    """List all tags."""
    return json.dumps(await _api("/tags"))


@mcp.tool()
async def create_tag(name: str, color: str = "#64748b") -> str:
    """Create a tag."""
    return json.dumps(await _api("/tags", "POST", json={"name": name, "color": color}))
