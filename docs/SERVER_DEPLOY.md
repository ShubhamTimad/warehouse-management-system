# Server Deploy

This project now deploys as a 3-container Docker stack:

- `db` — PostgreSQL
- `backend` — FastAPI + Alembic + startup seed hooks
- `frontend` — React build served by nginx

The public browser entry is the `frontend` container. The backend stays internal and is reached through nginx at `/api/*`.

## Browser URLs

Replace `YOUR_SERVER_IP` with your server IP or domain.

| Area | URL |
|---|---|
| Workspace / login chooser | `http://YOUR_SERVER_IP:3111/login` |
| Admin login | `http://YOUR_SERVER_IP:3111/admin/login` |
| Warehouse workspace | `http://YOUR_SERVER_IP:3111/dashboard` |
| API through nginx | `http://YOUR_SERVER_IP:3111/api/docs` |
| Direct backend docs (local machine only) | `http://127.0.0.1:9006/docs` |

For normal browser use, prefer the nginx URL on port `3111`. The direct backend port is published to `127.0.0.1` only for local debugging on the same machine.

## Files Used For Deploy

| Purpose | File |
|---|---|
| Compose stack | `docker-compose.yml` |
| Backend image | `backend/Dockerfile` |
| Backend startup flow | `backend/docker-entrypoint.sh` |
| Frontend image | `frontend/Dockerfile` |
| Frontend nginx proxy | `frontend/nginx/default.conf.template` |
| Docker env template | `.env.docker.example` |

## First Deploy

From the project root:

```bash
cp .env.docker.example .env.docker
```

Edit `.env.docker` before starting:

- `POSTGRES_PASSWORD`
- `JWT_SECRET_KEY`
- `FRONTEND_APP_URL`
- `FRONTEND_ORIGIN`
- `FRONTEND_ADMIN_URL`
- `SMTP_*` if email sending is required

Then start:

```bash
chmod +x scripts/docker-*.sh
./scripts/docker-rebuild.sh
```

Open:

```text
http://YOUR_SERVER_IP:3111/login
```

## Automatic Startup Flow

When the `backend` container starts, `backend/docker-entrypoint.sh` does this automatically:

1. Wait for PostgreSQL
2. Run `alembic upgrade head`
3. Run `scripts/ensure_system_email_templates.py`
4. Run `scripts/ensure_bootstrap_superuser.py`
5. If `AUTO_SEED_WMS_TEST_DATA=true`, run `scripts/seed_frontend_demo_data.py`
6. Start FastAPI on `BACKEND_PORT` (default `9006`)

## Automatic Manual-Test Seed

The Docker env template is already prepared for UAT/manual testing:

```env
AUTO_SEED_WMS_TEST_DATA=true
WMS_DEMO_PASSWORD=ChangeMe@123
```

That means every backend container start will refresh the seeded WMS demo dataset described in [WMS_TESTER_MANUAL.md](/Users/shubhambharambe/Desktop/INV-3/warehouse-management-system/docs/WMS_TESTER_MANUAL.md).

Important behavior:

- Demo users are upserted automatically.
- Demo warehouse rows with prefix `WMSD-` are recreated automatically.
- This is correct for UAT/demo servers.
- Set `AUTO_SEED_WMS_TEST_DATA=false` for live production data.

## Fast Restart vs Rebuild

Use these helper scripts from the project root:

```bash
./scripts/docker-up.sh
./scripts/docker-rebuild.sh
./scripts/docker-deploy.sh
```

Use `docker-up.sh` when only env values changed.

Use `docker-rebuild.sh` after code changes or `git pull`.

## Main Docker Variables

| Variable | Meaning |
|---|---|
| `APP_HOST_BIND` | Host bind address for the frontend container |
| `APP_PORT` | Public web port, default `3111` |
| `BACKEND_PORT` | Internal backend port, default `9006` |
| `BACKEND_HOST_BIND` | Host bind address for direct backend access, default `127.0.0.1` |
| `BACKEND_PUBLIC_PORT` | Host port for direct backend access, default `9006` |
| `VITE_API_URL` | Frontend API prefix, use `/api` |
| `POSTGRES_DB` | Database name |
| `POSTGRES_USER` | Database user |
| `POSTGRES_PASSWORD` | Database password |
| `FRONTEND_APP_URL` | Public app base URL |
| `FRONTEND_ORIGIN` | CORS origin |
| `FRONTEND_ADMIN_URL` | Public admin route URL |
| `AUTO_SEED_WMS_TEST_DATA` | Auto-load the manual-test dataset on backend startup |
| `WMS_DEMO_PASSWORD` | Password applied to demo users |

## Service Checks

```bash
docker compose --env-file .env.docker ps
docker compose --env-file .env.docker logs -f backend
docker compose --env-file .env.docker logs -f frontend
```

Quick API checks:

```bash
curl -I http://127.0.0.1:3111/
curl -I http://127.0.0.1:3111/api/docs
```

## Manual Seed Commands

If you want to run them manually inside the backend container:

```bash
docker compose --env-file .env.docker exec backend \
  python /app/scripts/seed_frontend_demo_data.py

docker compose --env-file .env.docker exec backend \
  python /app/scripts/seed_warehouse_demo_data.py --reset-only
```

## Notes

- `/admin/login` on the backend returns a `307` redirect by design. The real admin page is served by the frontend SPA.
- The frontend nginx container rewrites `/api/*` to the FastAPI backend.
- The backend container is not published directly to the host.
