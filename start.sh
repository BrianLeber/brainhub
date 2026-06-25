#!/usr/bin/env bash
set -e

cd "$(dirname "$0")"

if [ ! -f .env ]; then
  cp .env.example .env
  echo "Created .env from .env.example -- edit it if needed."
fi

echo "Starting BrainHub..."
docker compose up --build -d

echo ""
echo "  BrainHub is starting up"
echo ""
echo "  Frontend  ->  http://localhost:3002"
echo "  API       ->  http://localhost:8000"
echo "  API Docs  ->  http://localhost:8000/docs"
echo "  MCP       ->  http://localhost:8000/mcp"
echo "  Postgres  ->  localhost:5435"
echo ""
echo "Note: first run downloads the embedding model. Give it 2-3 min."
echo "Watch logs: docker compose logs -f api"
