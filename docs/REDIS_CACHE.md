# Redis cache (web performance)

## What it does

Redis caches hot **read** APIs used by the workspace:

- `/warehouse/inventory/quants`
- `/warehouse/inventory/empty-bins`
- `/warehouse/goods-receipts/form-options`
- `/admin/warehouses`
- `/admin/storage-locations`

Stock-changing actions (putaway confirm, pick confirm, bin transfer) invalidate inventory keys. Master writes invalidate form/master keys.

If Redis is down or `REDIS_ENABLED=false`, the API falls through to Postgres (fail-open).

## Docker

`docker-compose.yml` includes `warehouse-redis`. Backend gets:

```
REDIS_URL=redis://redis:6379/0
REDIS_ENABLED=true
```

Deploy:

```bash
docker-compose up -d
# or after code pull:
docker-compose build backend && docker-compose up -d
```

## Local (without Docker Redis)

```bash
# optional
docker run -d --name wms-redis -p 6379:6379 redis:7-alpine
export REDIS_URL=redis://localhost:6379/0
export REDIS_ENABLED=true
```
