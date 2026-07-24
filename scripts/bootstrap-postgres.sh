#!/usr/bin/env bash
set -euo pipefail

DB_NAME="${DAGILE_POSTGRES_DB:-dagile}"
DB_USER="${DAGILE_POSTGRES_USER:-dagile}"
DB_PASSWORD="${DAGILE_POSTGRES_PASSWORD:-dagile}"
DB_HOST="${DAGILE_POSTGRES_HOST:-localhost}"
DB_PORT="${DAGILE_POSTGRES_PORT:-5432}"

if ! command -v psql >/dev/null 2>&1; then
  echo "psql bulunamadı. PostgreSQL client tools kurulu olmalı." >&2
  exit 1
fi

if ! command -v createuser >/dev/null 2>&1; then
  echo "createuser bulunamadı. PostgreSQL client tools kurulu olmalı." >&2
  exit 1
fi

if ! command -v createdb >/dev/null 2>&1; then
  echo "createdb bulunamadı. PostgreSQL client tools kurulu olmalı." >&2
  exit 1
fi

if ! command -v pg_isready >/dev/null 2>&1; then
  echo "pg_isready bulunamadı. PostgreSQL client tools kurulu olmalı." >&2
  exit 1
fi

if ! pg_isready -h "$DB_HOST" -p "$DB_PORT" >/dev/null 2>&1; then
  echo "PostgreSQL $DB_HOST:$DB_PORT üzerinde hazır değil." >&2
  exit 1
fi

candidate_users=()
if [[ -n "${PGUSER:-}" ]]; then
  candidate_users+=("$PGUSER")
fi
candidate_users+=("$(whoami)" "postgres")

superuser=""
for candidate in "${candidate_users[@]}"; do
  if psql -h "$DB_HOST" -p "$DB_PORT" -U "$candidate" -d postgres -tAc "SELECT rolsuper FROM pg_roles WHERE rolname = current_user" >/dev/null 2>&1; then
    if [[ "$(psql -h "$DB_HOST" -p "$DB_PORT" -U "$candidate" -d postgres -tAc "SELECT rolsuper FROM pg_roles WHERE rolname = current_user" | tr -d '[:space:]')" == "t" ]]; then
      superuser="$candidate"
      break
    fi
  fi
done

if [[ -z "$superuser" ]]; then
  echo "Superuser bağlantısı bulunamadı. PGUSER ile yerel PostgreSQL süper kullanıcı adını ver." >&2
  exit 1
fi

role_exists=$(psql -h "$DB_HOST" -p "$DB_PORT" -U "$superuser" -d postgres -tAc "SELECT 1 FROM pg_roles WHERE rolname = '$DB_USER'" | tr -d '[:space:]')
if [[ "$role_exists" != "1" ]]; then
  psql -h "$DB_HOST" -p "$DB_PORT" -U "$superuser" -d postgres -c "CREATE ROLE \"$DB_USER\" WITH LOGIN PASSWORD '$DB_PASSWORD';"
fi

db_exists=$(psql -h "$DB_HOST" -p "$DB_PORT" -U "$superuser" -d postgres -tAc "SELECT 1 FROM pg_database WHERE datname = '$DB_NAME'" | tr -d '[:space:]')
if [[ "$db_exists" != "1" ]]; then
  createdb -h "$DB_HOST" -p "$DB_PORT" -U "$superuser" -O "$DB_USER" "$DB_NAME"
fi

psql -h "$DB_HOST" -p "$DB_PORT" -U "$superuser" -d postgres -c "ALTER ROLE \"$DB_USER\" WITH PASSWORD '$DB_PASSWORD';"

echo "PostgreSQL hazır: role=$DB_USER, db=$DB_NAME"