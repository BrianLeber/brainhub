---
name: verify
description: Verify BrainHub changes end-to-end by driving the running app in a headless browser.
---

# Verifying BrainHub changes

The stack is always running via docker compose (`brainhub-postgres` :5435, `brainhub-api` :8000, `brainhub-frontend` :3002). Backend and frontend are bind-mounted with hot reload — edits to `backend/` or `frontend/src/` are live immediately, no rebuild.

## Frontend (GUI surface)

Host lacks browser system libs and passwordless sudo; the cached `~/.cache/ms-playwright` browsers won't launch. Use the Playwright Docker image on the host network instead:

```bash
# one-time per scratchpad: npm init -y && PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1 npm i playwright@1.61
docker run --rm --network host -v <scratchpad>:/work -w /work \
  mcr.microsoft.com/playwright:v1.61.1-noble node drive.js
```

Image version must match the installed `playwright` npm version. App URL inside the container: `http://localhost:3002` (host network).

Gotchas learned:
- Command palette opens with Ctrl+K; its input selector is `input[placeholder*="Search nodes"]`; result rows are `[data-idx]`.
- Wiki editor title is `input[placeholder="Untitled"]` — use its value to assert which doc is open.
- Semantic search takes ~0.5–1s (CPU embedding); wait ≥1200ms after typing before reading result rows.
- Type with `locator.pressSequentially(text, { delay: 25 })` and assert `inputValue()` — `page.keyboard.type` races focus.
- Tests that create nodes write to the LIVE user DB — always delete created nodes afterward via `DELETE http://localhost:8000/nodes/{id}`.

## Backend (API surface)

Direct, no proxy prefix: `curl http://localhost:8000/nodes?q=...`, `/search/query` (POST), `/projects`, `/health`. The frontend proxies `/api/*` → strips the prefix.

Since 2026-07-09 everything except `/health` requires the API token:
```bash
TOKEN=$(grep BRAINHUB_API_TOKEN .env | cut -d= -f2)
curl -H "Authorization: Bearer $TOKEN" http://localhost:8000/projects
```
The browser needs no token (the Vite proxy injects it) — headless UI tests are unaffected.

## Typecheck (not verification, but cheap)

```bash
docker exec brainhub-frontend npx tsc --noEmit
```
