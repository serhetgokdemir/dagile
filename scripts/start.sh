#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
BACKEND_PROJECT="$ROOT_DIR/src/backend/Dagile.Api/Dagile.Api.csproj"
FRONTEND_DIR="$ROOT_DIR/src/frontend"
STOP_SCRIPT="$ROOT_DIR/scripts/stop.sh"
BOOTSTRAP_SCRIPT="$ROOT_DIR/scripts/bootstrap-postgres.sh"
PID_DIR="/tmp/dagile"
BACKEND_LOG="/tmp/dagile-backend.log"
FRONTEND_LOG="/tmp/dagile-frontend.log"
BACKEND_PID_FILE="$PID_DIR/backend.pid"
FRONTEND_PID_FILE="$PID_DIR/frontend.pid"
APP_URL="${DAGILE_APP_URL:-http://localhost:5173}"
AUTO_OPEN_BROWSER="${DAGILE_AUTO_OPEN:-1}"
BACKEND_HEALTH_URL="${DAGILE_BACKEND_HEALTH_URL:-http://localhost:5093/health/ready}"
STARTUP_TIMEOUT_SECONDS="${DAGILE_STARTUP_TIMEOUT:-30}"

mkdir -p "$PID_DIR"

"$STOP_SCRIPT" >/dev/null 2>&1 || true

kill_port_listeners() {
  local port=$1
  local pids
  pids="$(lsof -tiTCP:"$port" -sTCP:LISTEN 2>/dev/null || true)"

  if [[ -n "$pids" ]]; then
    kill $pids >/dev/null 2>&1 || true
  fi
}

kill_port_listeners 5093
kill_port_listeners 5173

if ! command -v dotnet >/dev/null 2>&1; then
  echo "dotnet bulunamadı. .NET SDK kurulu olmalı." >&2
  exit 1
fi

if ! command -v npm >/dev/null 2>&1; then
  echo "npm bulunamadı. Node.js kurulu olmalı." >&2
  exit 1
fi

"$BOOTSTRAP_SCRIPT"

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

open_browser() {
  local url=$1

  if [[ "$AUTO_OPEN_BROWSER" != "1" ]]; then
    return
  fi

  if command -v open >/dev/null 2>&1; then
    open "$url" >/dev/null 2>&1 || true
    return
  fi

  if command -v xdg-open >/dev/null 2>&1; then
    xdg-open "$url" >/dev/null 2>&1 || true
    return
  fi

  if command -v start >/dev/null 2>&1; then
    start "$url" >/dev/null 2>&1 || true
  fi
}

wait_for_http() {
  local url=$1
  local timeout=$2
  local elapsed=0

  if ! command -v curl >/dev/null 2>&1; then
    return 0
  fi

  while (( elapsed < timeout )); do
    if curl -fsS --max-time 4 "$url" >/dev/null 2>&1; then
      return 0
    fi

    sleep 1
    ((elapsed += 1))
  done

  return 1
}

echo "Backend logu: $BACKEND_LOG"
echo "Frontend logu: $FRONTEND_LOG"
echo "PostgreSQL sunucusu localhost:5432 üzerinde çalışıyor olmalı."

dotnet run --project "$BACKEND_PROJECT" >"$BACKEND_LOG" 2>&1 &
BACKEND_PID=$!
echo "$BACKEND_PID" >"$BACKEND_PID_FILE"

cd "$FRONTEND_DIR"
npm run dev -- --port 5173 --strictPort >"$FRONTEND_LOG" 2>&1 &
FRONTEND_PID=$!
echo "$FRONTEND_PID" >"$FRONTEND_PID_FILE"

if ! wait_for_http "$BACKEND_HEALTH_URL" "$STARTUP_TIMEOUT_SECONDS"; then
  echo "Uyari: backend beklenen surede hazir olmadi ($BACKEND_HEALTH_URL)." >&2
fi

if ! wait_for_http "$APP_URL" "$STARTUP_TIMEOUT_SECONDS"; then
  echo "Uyari: frontend beklenen surede hazir olmadi ($APP_URL)." >&2
fi

open_browser "$APP_URL"

wait "$BACKEND_PID" "$FRONTEND_PID"
