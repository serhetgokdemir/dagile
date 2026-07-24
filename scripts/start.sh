#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
BACKEND_PROJECT="$ROOT_DIR/src/backend/Dagile.Api/Dagile.Api.csproj"
FRONTEND_DIR="$ROOT_DIR/src/frontend"
COMPOSE_FILE="$ROOT_DIR/docker-compose.yml"
PID_DIR="/tmp/dagile"
BACKEND_LOG="/tmp/dagile-backend.log"
FRONTEND_LOG="/tmp/dagile-frontend.log"
BACKEND_PID_FILE="$PID_DIR/backend.pid"
FRONTEND_PID_FILE="$PID_DIR/frontend.pid"

mkdir -p "$PID_DIR"

if command -v docker >/dev/null 2>&1; then
  docker compose -f "$COMPOSE_FILE" up -d postgres
else
  echo "Docker bulunamadı. PostgreSQL'in ayrı çalışıyor olması gerekiyor." >&2
fi

if ! command -v dotnet >/dev/null 2>&1; then
  echo "dotnet bulunamadı. .NET SDK kurulu olmalı." >&2
  exit 1
fi

if ! command -v npm >/dev/null 2>&1; then
  echo "npm bulunamadı. Node.js kurulu olmalı." >&2
  exit 1
fi

cleanup() {
  local exit_code=$?
  if [[ -n "${BACKEND_PID:-}" ]] && kill -0 "$BACKEND_PID" >/dev/null 2>&1; then
    kill "$BACKEND_PID" >/dev/null 2>&1 || true
  fi
  if [[ -n "${FRONTEND_PID:-}" ]] && kill -0 "$FRONTEND_PID" >/dev/null 2>&1; then
    kill "$FRONTEND_PID" >/dev/null 2>&1 || true
  fi
  rm -f "$BACKEND_PID_FILE" "$FRONTEND_PID_FILE"
  exit "$exit_code"
}

trap cleanup EXIT INT TERM

echo "Backend logu: $BACKEND_LOG"
echo "Frontend logu: $FRONTEND_LOG"

dotnet run --project "$BACKEND_PROJECT" >"$BACKEND_LOG" 2>&1 &
BACKEND_PID=$!
echo "$BACKEND_PID" >"$BACKEND_PID_FILE"

cd "$FRONTEND_DIR"
npm run dev >"$FRONTEND_LOG" 2>&1 &
FRONTEND_PID=$!
echo "$FRONTEND_PID" >"$FRONTEND_PID_FILE"

wait "$BACKEND_PID" "$FRONTEND_PID"
