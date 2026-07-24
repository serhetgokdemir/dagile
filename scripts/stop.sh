#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
COMPOSE_FILE="$ROOT_DIR/docker-compose.yml"
PID_DIR="/tmp/dagile"
BACKEND_PID_FILE="$PID_DIR/backend.pid"
FRONTEND_PID_FILE="$PID_DIR/frontend.pid"
BACKEND_LOG="/tmp/dagile-backend.log"
FRONTEND_LOG="/tmp/dagile-frontend.log"

stop_pid_file() {
  local pid_file=$1
  if [[ -f "$pid_file" ]]; then
    local pid
    pid="$(cat "$pid_file")"
    if [[ -n "$pid" ]] && kill -0 "$pid" >/dev/null 2>&1; then
      kill "$pid" >/dev/null 2>&1 || true
    fi
    rm -f "$pid_file"
  fi
}

stop_pid_file "$BACKEND_PID_FILE"
stop_pid_file "$FRONTEND_PID_FILE"

if command -v docker >/dev/null 2>&1; then
  docker compose -f "$COMPOSE_FILE" down >/dev/null 2>&1 || true
fi

rm -f "$BACKEND_LOG" "$FRONTEND_LOG"

echo "Dagile kapatıldı."
