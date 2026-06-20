#!/bin/sh
set -eu

export PYTHONPATH="${PYTHONPATH:-/app/backend}"

env_true() {
    value="$(printenv "$1" 2>/dev/null || true)"
    if [ -z "$value" ]; then
        return 1
    fi
    case "$(printf '%s' "$value" | tr '[:upper:]' '[:lower:]')" in
        1|true|yes|on) return 0 ;;
        *) return 1 ;;
    esac
}

echo "Waiting for database..."
attempt=0
until python -c "from sqlalchemy import create_engine, text; import os; engine = create_engine(os.environ['DATABASE_URL'], pool_pre_ping=True); conn = engine.connect(); conn.execute(text('SELECT 1')); conn.close()"; do
    attempt=$((attempt + 1))
    if [ "$attempt" -ge 60 ]; then
        echo "Database did not become ready in time." >&2
        exit 1
    fi
    sleep 2
done

echo "Running database migrations..."
alembic -c backend/alembic.ini upgrade head

echo "Ensuring system email templates..."
python /app/scripts/ensure_system_email_templates.py

echo "Ensuring bootstrap superuser (only if none exists)..."
python /app/scripts/ensure_bootstrap_superuser.py

if env_true "AUTO_SEED_WMS_TEST_DATA"; then
    DEMO_PASSWORD="${WMS_DEMO_PASSWORD:-ChangeMe@123}"
    echo "Auto-seeding WMS demo accounts and manual-test warehouse data..."
    python /app/scripts/seed_frontend_demo_data.py --password "$DEMO_PASSWORD"
fi

BACKEND_PORT="${BACKEND_PORT:-9005}"
echo "Starting API on port ${BACKEND_PORT}..."
exec uvicorn app.main:app --host 0.0.0.0 --port "${BACKEND_PORT}" --app-dir backend
