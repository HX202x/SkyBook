#!/usr/bin/env bash
set -euo pipefail

if [[ ${DUFFEL_ACCESS_TOKEN:-} != duffel_test_?* ]]; then
  echo "Set DUFFEL_ACCESS_TOKEN to a Duffel test token." >&2
  exit 1
fi

/opt/skybook-venv/bin/uvicorn app.main:app --app-dir /app/backend --host 127.0.0.1 --port 8000 &
backend_pid=$!
cd /app/frontend
node node_modules/next/dist/bin/next start --hostname 0.0.0.0 --port "${PORT:-3000}" &
frontend_pid=$!

cleanup() {
  kill "$backend_pid" "$frontend_pid" 2>/dev/null || true
  wait "$backend_pid" "$frontend_pid" 2>/dev/null || true
}
trap cleanup EXIT
trap 'exit 143' TERM
trap 'exit 130' INT
wait -n "$backend_pid" "$frontend_pid"
