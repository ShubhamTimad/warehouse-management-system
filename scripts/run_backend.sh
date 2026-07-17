#!/usr/bin/env sh
# Local backend launcher.
#
# Why this exists:
# - `python -m uvicorn` guarantees the same interpreter that has your deps installed.
# - bare `uvicorn` can resolve to a stale global executable even inside an activated env.
#
# Usage:
#   ./scripts/run_backend.sh
#   BACKEND_PORT=8001 ./scripts/run_backend.sh

set -eu

ROOT="$(CDPATH= cd -- "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

if [ ! -f "$ROOT/.env" ]; then
  echo "Missing .env — run: cp .env.example .env" >&2
  exit 1
fi

PYTHON_BIN="${PYTHON_BIN:-}"

if [ -z "$PYTHON_BIN" ]; then
  for candidate in \
    "$ROOT/.venv/bin/python" \
    "$ROOT/venv/bin/python" \
    "$ROOT/env/bin/python" \
    "$ROOT/man/bin/python" \
    "$ROOT/engin/bin/python"
  do
    if [ -x "$candidate" ]; then
      PYTHON_BIN="$candidate"
      break
    fi
  done
fi

if [ -z "$PYTHON_BIN" ]; then
  if command -v python3 >/dev/null 2>&1; then
    PYTHON_BIN="$(command -v python3)"
  else
    echo "Missing Python interpreter. Create a virtualenv first." >&2
    exit 1
  fi
elif [ ! -x "$PYTHON_BIN" ]; then
  echo "PYTHON_BIN is not executable: $PYTHON_BIN" >&2
  exit 1
fi

echo "==> Starting backend with: $PYTHON_BIN"
exec "$PYTHON_BIN" -m uvicorn app.main:app \
  --reload \
  --app-dir "$ROOT/backend" \
  --host "${BACKEND_HOST:-127.0.0.1}" \
  --port "${BACKEND_PORT:-8000}" \
  "$@"
