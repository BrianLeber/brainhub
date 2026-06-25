"""
BrainHub MCP Server

Exposes BrainHub tools to Claude agents via the Model Context Protocol.
Mount at /mcp in the FastAPI app.
"""
import json
import httpx
from mcp.server.fastmcp import FastMCP

mcp = FastMCP("BrainHub", stateless_http=True, streamable_http_path="/mcp")
_BASE = "http://localhost:8000"  # self-call within the same container


def _api(path: str, method="GET", **kwargs):
    with httpx.Client(base_url=_BASE, timeout=30) as c:
        r = getattr(c, method.lower())(path, **kwargs)
        r.raise_for_status()
        return r.json()


# ─── Projects ─────────────────────────────────────────────────────────────────

@mcp.tool()
def list_projects() -> str:
    """List all BrainHub projects."""
    return json.dumps(_api("/projects"))


@mcp.tool()
def create_project(name: str, description: str = "", color: str = "#6366f1") -> str:
    """Create a new project."""
    return json.dumps(_api("/projects", "POST", json={"name": name, "description": description, "color": color}))


# ─── Nodes ────────────────────────────────────────────────────────────────────

@mcp.tool()
def list_nodes(project_id: str = "", node_type: str = "", status: str = "", q: str = "", limit: int = 50) -> str:
    """List nodes. Filter by project_id, type (doc/task/record/note), status, or text query."""
    params = {"limit": limit}
    if project_id: params["project_id"] = project_id
    if node_type:  params["type"] = node_type
    if status:     params["status"] = status
    if q:          params["q"] = q
    return json.dumps(_api("/nodes", params=params))


@mcp.tool()
def get_node(node_id: str) -> str:
    """Get a single node by ID, including full content."""
    return json.dumps(_api(f"/nodes/{node_id}"))


@mcp.tool()
def create_node(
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
    return json.dumps(_api("/nodes", "POST", json=body))


@mcp.tool()
def update_node(node_id: str, title: str = "", status: str = "", content_text: str = "") -> str:
    """Update a node's title, status, or content."""
    body: dict = {}
    if title:        body["title"] = title
    if status:       body["status"] = status
    if content_text:
        body["content"] = {
            "type": "doc",
            "content": [{"type": "paragraph", "content": [{"type": "text", "text": content_text}]}]
        }
    return json.dumps(_api(f"/nodes/{node_id}", "PATCH", json=body))


@mcp.tool()
def delete_node(node_id: str) -> str:
    """Delete a node permanently."""
    _api(f"/nodes/{node_id}", "DELETE")
    return json.dumps({"deleted": node_id})


# ─── Links ────────────────────────────────────────────────────────────────────

@mcp.tool()
def link_nodes(source_id: str, target_id: str, link_type: str = "related", label: str = "") -> str:
    """Create an explicit link between two nodes."""
    body = {"source_id": source_id, "target_id": target_id, "link_type": link_type}
    if label: body["label"] = label
    return json.dumps(_api("/links", "POST", json=body))


@mcp.tool()
def get_node_links(node_id: str) -> str:
    """Get all explicit links for a node (incoming and outgoing)."""
    return json.dumps(_api(f"/links/node/{node_id}"))


# ─── Semantic Search ──────────────────────────────────────────────────────────

@mcp.tool()
def semantic_search(query: str, top_k: int = 10, node_type: str = "", project_id: str = "") -> str:
    """Find nodes semantically similar to a natural-language query using vector embeddings."""
    body: dict = {"query": query, "top_k": top_k}
    if node_type:  body["node_type"] = node_type
    if project_id: body["project_id"] = project_id
    return json.dumps(_api("/search/query", "POST", json=body))


@mcp.tool()
def find_similar(node_id: str, top_k: int = 10) -> str:
    """Find nodes similar to a given node by vector cosine similarity."""
    return json.dumps(_api(f"/search/similar/{node_id}", params={"top_k": top_k}))


# ─── Tags ─────────────────────────────────────────────────────────────────────

@mcp.tool()
def list_tags() -> str:
    """List all tags."""
    return json.dumps(_api("/tags"))


@mcp.tool()
def create_tag(name: str, color: str = "#64748b") -> str:
    """Create a tag."""
    return json.dumps(_api("/tags", "POST", json={"name": name, "color": color}))
