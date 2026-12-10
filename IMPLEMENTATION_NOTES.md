# Implementation Notes — Enterprise Warehouse Management System (WMS)

Last reviewed: **7 December 2026**. Describes the current repository working tree, including uncommitted changes; deployed behavior and the connected database were not independently verified.

This document summarizes the **current implemented architecture** of the Warehouse Management System across backend, web frontend, mobile APK (`WMS/`), database/migrations, caching, and integration.

---

## 1) Architecture & Runtime Stack

| Layer | Technology | Entry / Notes |
|-------|------------|---------------|
| **Backend API** | FastAPI + SQLAlchemy 2 + Pydantic v2 | `backend/app/main.py` (port `9006` in Docker / local dev) |
| **Database** | PostgreSQL 16 + Alembic | `backend/alembic/versions/` (`001`–`073` + branch revisions) |
| **Cache** | Redis 7 (`fail-open` to PostgreSQL) | `backend/core/redis_cache.py` |
| **Web Frontend** | React 18 + Vite 5.4 + Tailwind CSS v4 + Radix UI (`shadcn`) | `frontend/src/App.jsx` (dev server `:3111`, proxies `/api` -> `127.0.0.1:9006`) |
| **Mobile App** | React Native (TypeScript) Android/iOS | `WMS/src/` (APK screens mirror WMS workflows with `client_type: "mobile"`) |
| **Admin DB UI** | SQLAdmin | Mounted at `/sqladmin` (`backend/sqladmin_panel/`) |
| **Container Stack** | Docker Compose | `docker-compose.yml`: `db`, `redis`, `backend`, `frontend` (Nginx), `pgadmin` |

### Brand & Visual Design System
- Primary brand color: Blue (`--wms-primary: #1768ff`, `#2563EB` accents in `frontend/src/styles.css` and `frontend/src/styles/app-design.css`).
- Unified list pagination (`AdminTablePagination` in `frontend/src/components/layout/list-page-ui.jsx`): `Rows per page` (`10, 25, 50, 100`), `Showing X–Y of Z`, `Page P of N`, and first/previous/next/last buttons across workspace and admin tables.

---

## 2) Backend Platform, Auth & RBAC

### Authentication, MFA & Session Governance
- **Endpoints (`backend/modules/platform/auth/routes.py`, `mfa_routes.py`)**:
  - `POST /login` (supports username/email + `client_type`: web or `mobile` gated by `mobile.access`), `POST /refresh`, `GET /me`, `POST /logout`, `POST /forgot-password`, `POST /reset-password`, `/auth/mfa/*`.
- **Middleware & Protections**:
  - `SessionIdleMiddleware` (`backend/modules/platform/auth/session_idle_middleware.py`, backed by `user_sessions` and configurable idle timeout).
  - `AdminAuditMiddleware` (`backend/modules/platform/audit/middleware.py` -> `audit_logs`).
  - IP/credential login rate limiting (`backend/core/login_rate_limit.py`), password policy enforcement (`backend/core/password_policy.py`), and encrypted TOTP MFA (`user_mfa`, `mfa_challenges`, `mfa_setup_tokens`).
  - Email templates & SMTP settings (`email_templates`, `email_template_mappings`, `email_logs`, `settings`).

### RBAC & Warehouse-Scoped Permissions
- **`backend/core/permissions.py`**:
  - `require_permission(...)` and OR-style `require_any_permission(...)` supporting dotted codes (`module.tab.action` or `module.action`) with backward compatibility for legacy `:` separators.
  - 30-second in-memory TTL cache keyed by `(user_id, company_permission_version, user_permission_version)` backed by `rbac_company_permission_versions` and `rbac_user_permission_versions` for instant invalidation after role/permission edits.
  - RBAC mutation audit logging in `rbac_audit_logs` and anti-lockout safety rules in `backend/modules/rbac_safety.py`.
- **Role-to-Warehouse Assignment**:
  - `roles` link to `warehouses` via `role_warehouses` (migration `063_role_warehouses`) and to `org_units` (Plants) via `role_org_units`.
- **Declarative Catalog (`backend/modules/module_config.py` + `rbac_sync.py`)**:
  - Synced automatically during FastAPI startup lifespan (`sync_rbac(db)`): `users`, `org_units` (Plants), `warehouse`, `storage_location`, `rack`, `storage_type`, `bin`, `purchase_order`, `warehouse_ops` (`inventory`, `materials`, `orders`, `reservations`, `storage_units`, `labels`, `tasks`, `physical_inventory`), `roles`, `permissions`, `settings`, `features`, `approval`, `task`, `report`.

---

## 3) Approval Workflows & Unified Tasks

- **Platform Engine (`backend/modules/platform/approvals/`, `tasks/`)**:
  - Tables: `approval_workflows`, `approval_steps`, `approval_workflow_mappings`, `approval_requests`, `approval_tasks`, `approval_actions`, `task_comments`, `task_audit_logs`.
  - Entity timelines exposed at `GET /audit/entity/{entity_type}/{entity_id}`.

---

## 4) Warehouse Hierarchy & Master Data

### Physical Location Hierarchy
```text
Plant (org_units, type = "PLANT")
  └── Warehouse (warehouses: is_quality_inspection_enabled, is_rfid_enabled)
        └── Storage Location (storage_locations)
              ├── Rack (racks, optional)
              └── Bin (bins: storage_location_id NOT NULL, rack_id SET NULL)
```
> Note: `storage_types` was dropped in Alembic revision `fdf435dd6a73` and replaced by `racks` (`059_rack_master`, `064_bins_rack_fk`) with direct `bins.storage_location_id` links (`058_bin_storage_location_direct`).

### Master Modules & Shared Excel Import/Export
- Hierarchy masters (`/admin/org-units`, `/admin/warehouses`, `/admin/storage-locations`, `/admin/racks`, `/admin/bins`) and `purchase_orders` (`/admin/purchase-orders`) all support XLSX template download, import validation, and export via `backend/modules/platform/imports/`.
- Warehouse domain masters under `/warehouse/*`:
  - **Materials** (`materials`, with `is_serial_managed`, packaging hierarchy, attachment `attachment_url`/`attachment_name`, bulk create, CSV/XLSX import/export)
  - **Material Batches** (`material_batches`) & **Material Serials** (`material_serials`)
  - **Suppliers** (`suppliers`), **Storage Units / LPNs** (`storage_units`), **Movement Types** (`movement_types`, auto-seeded at startup by `ensure_default_movement_types(db)`)

---

## 5) Warehouse Operational Workflows (`/warehouse/*`)

All stock changes write immutable ledger rows to **`inventory_transactions`** and maintain live stock balances in **`inventory_quants`** (plus **`material_serials`** for serial-tracked stock):

1. **Goods Receipt (GRN) & Quality Inspection (QI)**
   - Routes: `/warehouse/goods-receipts/*`, `/warehouse/quality-inspections/*`.
   - Frontend: `features/goods-receipts/` (`goods-receipt-list-section.jsx`, `goods-receipt-form-view.jsx`, `goods-receipt-detail-view.jsx`), `features/quality/quality-inspection-section.jsx`.
   - When `warehouses.is_quality_inspection_enabled` is true, GR items generate one consolidated QI per GR (`quality_inspections`, migration `072`); rejected quantities can move to a rejection bin and generate a `supplier_return` document.
2. **Label Printing, Reprinting & QR/Barcode Generation**
   - Routes: `/warehouse/labels/*`, `/warehouse/serials`, `/warehouse/utils/*`.
   - Frontend: `features/inbound/label-print-inbound-view.jsx`, `label-reprint-inbound-view.jsx`, `components/labels/`.
   - Tracks label lifecycle (`warehouse_labels`, `warehouse_label_events`, `warehouse_code_scan_history`) and SVG barcode/QR rendering.
3. **Putaway**
   - Routes: `/warehouse/putaway/pending`, `/warehouse/putaway/tasks/sync`, `/warehouse/putaway/tasks/{task_id}/confirm`, `/warehouse/drafts`.
   - Frontend: `features/inbound/putaway-inbound-view.jsx`.
   - Auto-validating material/serial/bin scan flow backed by `warehouse_tasks`, `warehouse_task_scans`, and `warehouse_drafts`.
4. **Stock Inquiry, Warehouse Map & Empty Bins**
   - Routes: `/warehouse/inventory/quants`, `/warehouse/inventory/empty-bins`, `/warehouse/inventory/bins/{bin_code}/movements`.
   - Frontend: `pages/workspace/workspace-stock-section.jsx`, `features/inventory/bin-stock-detail-view.jsx` (stock grouped by material with expandable putaway records and audit trail), `features/warehouse-map/warehouse-map-view.jsx`.
5. **Transfers (Bin-to-Bin, SL-to-SL, WH-to-WH, Plant-to-Plant)**
   - Routes: `/warehouse/transfers/bin-to-bin/*`, `/warehouse/transfers/storage-location-to-storage-location/*`, `/warehouse/transfers/plant-to-plant/*`.
   - Frontend: `features/transfer/bin-transfer-view.jsx`, `storage-location-transfer-view.jsx`, `warehouse-transfer-view.jsx`, `plant-transfer-view.jsx`, `transfer-document-list.jsx`, `transfer-document-detail.jsx`, `pages/workspace/workspace-transfer-section.jsx`.
   - **Design Choice**: All transfer screens use the **origin-location/origin-bin-first** flow (`Origin Storage Location` / `Origin Bin` -> load source stock/serials -> select destination), with stock selection before destination verification. The former shared `transfer-scan-section.jsx` is absent from the current working tree.
6. **Orders, Reservations, Issue & Returns**
   - Orders & Stock Reservations: `/warehouse/orders/*` (`warehouse_orders`, `warehouse_order_items`, `stock_reservations`, `stock_reservation_audits`).
   - Reservations: `/warehouse/reservations/*` (`warehouse_reservations`, `warehouse_reservation_items`).
   - Issue Execution: `/warehouse/issues/*` + `/warehouse/tasks/{id}/scan|confirm-pick` (`features/issue/issue-against-master-section.jsx`, `features/warehouse/master-issue-scan-panel.jsx`).
   - Returns & Supplier Returns: `/warehouse/returns/*`, `/warehouse/supplier-returns/*` with supplier return PDF export (`supplier_return_pdf.py`).
7. **Physical Inventory (Scan Sessions & Reports)**
   - Routes: `/warehouse/physical-scan/sessions/*`, `/warehouse/inventory-count/*` (legacy document flow).
   - Tables: `physical_scan_sessions` (with `storage_location_code`, `assigned_bins`) and `physical_scan_lines` (migrations `065`, `068` + startup schema guard).
   - Frontend (`features/inventory/physical-inventory/physical-scan-section.jsx`):
     - Operations list with `PI No.`, `Warehouse`, `Date/Time`, clickable `Scope / Bin` popup (`Assigned Bins`), `Status`, `Line Item`, `Actions`, and `AdminTablePagination`.
     - Create session modal with multi-select Storage Locations and `All Bins` or specific bin checkboxes.
     - Counting workspace with **Assigned Bin** panel with SLoc-gated selectable bin buttons and a counted-bin total, side-by-side **Step 1 (`Scan Location`)** and **Step 2 (`Count Materials`)** cards, SLoc-filtered `Origin Bin` dropdown (stocked + empty bins), auto-validation for exact bin/material/serial entries without manual Validate buttons, light-blue row highlighting once counting starts (`isSelected` or positive counted qty in bin), **Submit Physical Inventory** action, and PDF/XLSX/CSV reporting + date comparison.
8. **Operational Reports**
   - Routes: `/warehouse/reports/goods-receipts[.pdf]`, `/warehouse/reports/issued-reservations[.pdf]`, `/warehouse/reports/physical-inventory[.pdf]`, `/reports/*`.
   - Frontend: `features/reports/warehouse-reports-view.jsx`, `components/reports/pdf-preview-dialog.jsx`.

---

## 6) SAP / External Integration & OAuth2 M2M

- **OAuth2 M2M (`backend/core/oauth2_m2m.py`)**: `POST /oauth/token` and `POST /warehouse/oauth/token` using rotatable `client_id` / `client_secret`.
- **SAP Endpoints (`backend/modules/warehouse/routers/sap_router.py`)**:
  - Inbound: `POST /integration/sap/goods-receipt`, `POST /lpn/oracle/lpn/import`, `POST /integration/sap/order`, `POST /integration/sap/material-order`.
  - Outbound / Pull: `GET /integration/sap/stock-movements` (`/oauth/stock-movements`), `GET /integration/sap/bin-stock` (`/oauth/bin-stock`).
- **Logs & Settings (`backend/modules/warehouse/integration/`)**:
  - Tables `integration_inbound_logs` and `integration_outbound_logs` (migration `070_integration_logs`).
  - Admin endpoints `/warehouse/integration/inbound`, `/outbound`, `/settings`, `/rotate-secret`, and `/retry`.

---

## 7) Redis Caching Layer

- Config: `REDIS_URL`, `REDIS_ENABLED` (`backend/core/redis_cache.py`).
- Caches hot **read** APIs:
  - `/warehouse/inventory/quants`
  - `/warehouse/inventory/empty-bins`
  - `/warehouse/goods-receipts/form-options`
  - `/admin/warehouses`
  - `/admin/storage-locations`
- Invalidation: stock-changing writes (putaway confirm, pick confirm, bin/SL/plant transfers, physical adjustments, supplier return dispatch) invalidate inventory cache keys; master writes invalidate warehouse/SLoc/form-option keys. When Redis is unavailable, queries fall through directly to PostgreSQL.

---

## 8) Key Frontend Routes & Files

- **Web App (`frontend/src/App.jsx`)**:
  - `/login` and `/workspace/login` -> `WorkspaceLoginPage` -> `/workspace` (`WarehouseWorkspacePage` in `frontend/src/pages/warehouse-workspace.jsx`).
  - `/admin/login` -> `AdminLoginPage` -> `/admin` (`AdminPortalPage` in `frontend/src/pages/admin-portal.jsx`).
  - `/forgot-password`, `/reset-password`, `/mfa`, `/unauthorized`.
  - `/dashboard/*` redirects via `LegacyDashboardRedirect` to `/workspace`.
- **Vite Proxy (`frontend/vite.config.js`)**: dev port `3111`, proxies `/api` and `/sqladmin` to `http://127.0.0.1:9006` (or `BACKEND_PORT`).
- **Mobile APK (`WMS/`)**: React Native (`WMS/src/screens/`) implementing Login, Dashboard, Label Print/Reprint, Putaway, Empty Bin, Bin/Storage/Warehouse/Plant Transfers, Issue/Return Against Order & Reservation, Physical Inventory, and Physical Scan.

---

## 9) Local / Docker Verification Commands

```bash
# Database migrations & RBAC catalog sync (run from backend/ or repo root)
alembic -c backend/alembic.ini upgrade head
python scripts/sync_modules.py

# Frontend production build verification
cd frontend && npm run build

# Docker full stack (PostgreSQL 16, Redis 7, Backend :9006, Frontend Nginx :3111, pgAdmin)
docker-compose up -d --build
```

## 10) Current Implementation Details and Verification Scope

- **App router composition**: `backend/app_api/routes.py` aggregates auth, MFA, approvals, audit, dashboard, tasks, reports, and the warehouse router. `backend/app_api/deps.py` is currently empty; warehouse service injection and actor/error helpers live in `backend/modules/warehouse/routers/common.py`.
- **Physical scan scope**: `services/physical_scan.py` rejects line creation outside a nonempty persisted `assigned_bins` list. `OPEN` is accepted as a legacy draft status. Completion requires at least one line, records `COMPLETED` and timestamps, and does not post a stock adjustment or require every assigned bin to have a line. Counted-bin totals in the web panel are derived from bins appearing in scan lines.
- **Scan validation**: Physical inventory waits for an exact known bin/material/serial or a structured QR payload before automatic validation. Issue scanning uses candidate-aware debounce, avoids repeated serials, and delays unknown entries before validation; validation remains authoritative on the backend.
- **Transfers**: Bin and SLoc screens include source selection, material/serial selection, a locked transfer list, destination selection, and destination rescan verification. Warehouse and plant screens expose outbound dispatch; the plant transfer view also implements inbound receipt into a destination bin.
- **Pagination**: Goods receipts, label print/reprint, putaway, physical inventory, issues, orders, returns, supplier returns, warehouse transfers, and plant transfers now pass mutable page size to shared pagination. Default size is 10; shared choices are 10, 25, 50, and 100.
- **Assigned Bin UI mismatch**: The current working tree renders clickable bin buttons, status styling, and a counted total. The earlier requested plain, non-clickable `Assigned Bin:` label with bin names only is not reflected in this source snapshot.
- **Documentation validation**: Checked against router composition, physical scan service, transfer views, issue scanning, and shared pagination source. No backend, database, deployment, or mobile runtime tests were run for this documentation update.

## Web Transfer Orders and Mobile Execution (7 December 2026)

- New web Bin, Storage Location, Warehouse, Plant and combined Transfer Order pages use `frontend/src/features/transfer/transfer-orders-view.jsx`. Operators create/edit a draft and release it; mobile executes through APIs. Existing direct-transfer APIs and legacy components remain available for compatibility.
- `backend/modules/warehouse/transfer_order_model.py` adds `transfer_orders` (migration `073_transfer_orders`) with source/destination warehouse FKs, creator, status, plan lines, persisted scans, linked stock documents/transactions and retry history. Planning and scanning do not reserve or move stock.
- `routers/transfer_orders_router.py`, `transfer_order_schema.py`, and `services/transfer_orders.py` provide `/warehouse/transfer-orders` create/list/detail/edit, options, release, source scan, destination scan, delete scan, confirm, dispatch, receive and cancel. Bin/SLoc confirmation moves stock; Warehouse/Plant dispatch and receipt are separate.
- Existing task view/scan/confirm permissions protect the APIs. Warehouse scope is checked for source execution and destination receipt. Posting locks order/warehouse/stock/serial rows, validates current stock, reuses legacy transfer services within one transaction, and persists successful request IDs to prevent duplicate posting.
- Legacy receipt now allows an empty source quant, so dispatching all source stock does not prevent receipt. Legacy source-quant resolution takes a row lock for stock-changing transfer operations.
- See [Transfer Order API](docs/TRANSFER_ORDER_API.md) for payloads, statuses, partial execution, cancellation rules and the mobile integration sequence. No mobile UI or React Native client changes are included.
- The older origin-bin-first descriptions above describe the retained direct execution components. The new web order forms plan materials and quantities; physical scanning and bin selection happen through the execution APIs.

Transfer order source-bin selection: web material lines now select a stocked source bin and show available quantity. `/warehouse/transfer-orders/source-bins` filters by material, warehouse and optional SLoc with warehouse authorization. Selected `items[].source_bin_code` persists in order JSON; plan creation/release checks bin availability and mobile scans must match. Existing orders without a planned bin remain compatible.

## Dashboard and putaway loading — 9 December 2026

Follow-up loading reductions: putaway reads scan history once per page (6 SQL queries for the measured 24-line page, previously 30); dashboard aggregates use 8 queries rather than 13, and operational pages request the 6-query count-only response with `include_charts=false`. Concurrent identical loading reads share an in-flight request scoped to the login token/URL; sharing ends on completion and is cleared after successful writes. Initial dashboard/inbound reads wait for a default warehouse selection when needed. Scan/confirmation callers retain fresh database scan reads. The loading notes contain current validation and a read-only profiling command.

The 20-request dashboard prefetch is replaced by `/dashboard/overview` grouped counts/chart buckets and `/dashboard/material-attention` server paging. Header choices use `/dashboard/catalog`. Putaway uses a read-only, document-paginated `/warehouse/putaway/queue` and loads per-task destination suggestions on opening a task. Receipt/printing task creation, legacy APIs, scan/confirmation rules, exports and draft resume remain supported. Overview caching lasts at most 15 seconds with operational-write invalidation. See [Loading implementation and verification](docs/DASHBOARD_PUTAWAY_LOADING.md).
