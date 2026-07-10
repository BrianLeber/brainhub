# BrainHub

Unified knowledge + planning hub: projects, docs, tasks, records, links — Board/Table/Wiki/Graph views, semantic search, MCP server. The *deliberate* knowledge layer of the ecosystem (Brain at `~/brain` is the *autobiographical* one).

## Stack

- FastAPI backend :8000 (docker `brainhub-api`) — **live bind-mounted with `--reload`: edits under `backend/` restart the running API immediately**
- React/TS/Vite frontend :3002 · PostgreSQL 16 + pgvector :5435
- Start: `docker compose up -d` · Admin: `./brainhub-admin stats|rebuild-embeddings|orphan-check|shell`

## Auth

Everything except `/health` needs `BRAINHUB_API_TOKEN` (in `.env`): `Authorization: Bearer`, `X-API-Key`, or `?token=`. The browser UI needs no token (Vite proxy injects it). Middleware: `backend/app/auth.py` — keep it pure ASGI (BaseHTTPMiddleware breaks MCP SSE).

## MCP

- Local: `http://localhost:8000/mcp/mcp` (`.claude/mcp.json`, expects `BRAINHUB_API_TOKEN` exported)
- Public: `https://elitedesk.tail2a2941.ts.net/brainhub-mcp` — path route on the shared Tailscale Funnel. Brain owns `/` on that hostname; **only touch Funnel config with `tailscale funnel --set-path`, never `tailscale serve`** (silently un-publics the whole port).
- MCP tools in `backend/app/mcp/server.py` **must be `async def`** — sync tools run on the event loop and the HTTP self-call deadlocks.

## Working conventions

- Verify changes with the `verify` skill (headless Playwright via Docker; host can't run browsers).
- Dogfood: move BrainHub Development board cards as features ship; agent writes set `extra` = `{agent_name, model, timestamp}`.
- Roadmaps: `ROADMAP.md` (ops/hardening, untracked) · in-app "BrainHub Roadmap" doc (features).
- Commit at feature boundaries and push (remote: github-personal:BrianLeber/brainhub).

## Ecosystem context (read before assuming anything about the host)

This machine runs many other services. **Port claims, Funnel config, backups, and the project registry live in `~/SYSTEM_REFERENCE.md`** — check it before binding ports or touching shared infra. Cross-project status, decisions, and per-project docs live in **BrainHub itself** — query the MCP (`semantic_search`, `list_projects`) instead of assuming. Each active project has a status doc linked to the System Reference mirror node.
