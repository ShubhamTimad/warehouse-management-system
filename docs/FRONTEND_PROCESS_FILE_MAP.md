# Frontend Process File Map

This document separates the React UI files and API files by process so the project is easier to understand.

## Admin Panel

### Main entry
- UI entry: `frontend/src/pages/admin-portal.tsx`
- Shared admin types: `frontend/src/features/admin/types.ts`
- Shared admin helpers: `frontend/src/features/admin/utils.ts`
- Shared admin API calls: `frontend/src/features/admin/api/admin-portal-api.ts`

### Layout
- Sidebar UI: `frontend/src/features/admin/components/admin-sidebar.tsx`
- Header UI: `frontend/src/features/admin/components/admin-header.tsx`

### Processes

#### Overview
- UI: `frontend/src/features/admin/sections/overview-section.tsx`
- API source: `frontend/src/features/admin/api/admin-portal-api.ts`
- Backend APIs:
  - `GET /admin/users`
  - `GET /admin/roles`
  - `GET /admin/permissions/catalog`
  - `GET /admin/org-units?type=PLANT`
  - `GET /admin/settings/auth-policy`
  - `GET /admin/settings/session-idle`

#### Master Setup
- UI: `frontend/src/features/admin/sections/master-setup-section.tsx`
- API source: `frontend/src/features/admin/api/admin-portal-api.ts`
- Backend APIs:
  - `POST /admin/org-units`
  - `POST /admin/warehouses`
  - `POST /admin/storage-locations`
  - `POST /admin/storage-types`
  - `POST /admin/bins`
  - `GET /admin/org-units?type=PLANT`
  - `GET /admin/warehouses`
  - `GET /admin/storage-locations`
  - `GET /admin/storage-types`
  - `GET /admin/bins`

#### Users
- UI: `frontend/src/features/admin/sections/users-section.tsx`
- API source: `frontend/src/features/admin/api/admin-portal-api.ts`
- Backend APIs:
  - `GET /admin/users`
  - `POST /admin/users`
  - `PATCH /admin/users/{id}`
  - `POST /admin/users/{id}/resend-welcome`

#### Roles
- UI: `frontend/src/features/admin/sections/roles-section.tsx`
- API source: `frontend/src/features/admin/api/admin-portal-api.ts`
- Backend APIs:
  - `GET /admin/roles`
  - `GET /admin/roles/{id}`
  - `POST /admin/roles`
  - `PATCH /admin/roles/{id}`

#### Permissions
- UI: `frontend/src/features/admin/sections/permissions-section.tsx`
- API source: `frontend/src/features/admin/api/admin-portal-api.ts`
- Backend APIs:
  - `GET /admin/permissions/catalog`
  - `POST /admin/permissions/sync`

#### Settings
- UI: `frontend/src/features/admin/sections/settings-section.tsx`
- API source: `frontend/src/features/admin/api/admin-portal-api.ts`
- Backend APIs:
  - `PUT /admin/settings/auth-policy`
  - `PUT /admin/settings/password-policy`
  - `PUT /admin/settings/session-idle`
  - `PUT /admin/settings/financial-year`

## Warehouse User

### Main entry
- UI entry: `frontend/src/pages/warehouse-workspace.tsx`
- Shared HTTP helper: `frontend/src/lib/api.ts`
- Shared API response types: `frontend/src/types/api.ts`

### Note
- The warehouse user workspace is still in one main file.
- The admin panel has now been split into process-based UI files and one clear API file.
- If needed, the same structure can be applied next to the warehouse user workspace process by process.

## Docker Deploy File Map

### Frontend deploy files
- Frontend image: `frontend/Dockerfile`
- Frontend reverse proxy: `frontend/nginx/default.conf.template`

### Backend deploy files
- Backend image: `backend/Dockerfile`
- Backend startup and auto-seed: `backend/docker-entrypoint.sh`

### Stack files
- Compose stack: `docker-compose.yml`
- Docker env template: `.env.docker.example`
- Server deploy guide: `docs/SERVER_DEPLOY.md`
