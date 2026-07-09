"""
Static bearer-token auth (roadmap A4 phase 1).

Pure ASGI middleware — BaseHTTPMiddleware would buffer/break the MCP
streamable-HTTP (SSE) responses. Accepts the token via:
  - Authorization: Bearer <token>
  - X-API-Key: <token>
  - ?token=<token>   (for MCP clients that can't set headers)

If no token is configured, all requests pass (local dev).
"""
import hmac
from urllib.parse import parse_qs

from starlette.datastructures import Headers
from starlette.responses import JSONResponse

EXEMPT_PATHS = {"/health"}


class TokenAuthMiddleware:
    def __init__(self, app, token: str):
        self.app = app
        self.token = token

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http" or not self.token:
            return await self.app(scope, receive, send)
        if scope["path"] in EXEMPT_PATHS or scope["method"] == "OPTIONS":
            return await self.app(scope, receive, send)

        if hmac.compare_digest(self._presented(scope), self.token):
            return await self.app(scope, receive, send)

        response = JSONResponse({"detail": "Not authenticated"}, status_code=401)
        return await response(scope, receive, send)

    @staticmethod
    def _presented(scope) -> str:
        headers = Headers(scope=scope)
        auth = headers.get("authorization", "")
        if auth.lower().startswith("bearer "):
            return auth[7:].strip()
        if headers.get("x-api-key"):
            return headers["x-api-key"].strip()
        params = parse_qs(scope.get("query_string", b"").decode())
        return (params.get("token") or [""])[0]
