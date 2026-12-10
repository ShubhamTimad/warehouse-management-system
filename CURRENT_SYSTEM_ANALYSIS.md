# Current System Analysis and Architecture Overview

Last reviewed: **7 December 2026**. Describes the current repository working tree, including uncommitted changes; deployed behavior and the connected database were not independently verified.

## Document Purpose

This document describes the **implemented platform and Warehouse Management System (WMS)** in `warehouse-management-system/`, covering backend runtime composition, PostgreSQL database architecture, RBAC and warehouse scoping, operational workflows, Redis caching, SAP/OAuth2 integration, React/Vite web UI, React Native mobile APK (`WMS/`), and deployment topology.

### Historical Scope Exclusion (Legacy Remnants)

The following legacy domains were deprecated and replaced by the normalized Warehouse Management modules:

- Asset Management, Asset Masters, Asset Orders / Physical Orders, and Asset Verification (migrations `030`–`047`, except `041` session idle tracking and `044` mobile permissions).
- `storage_types` hierarchy level was dropped by Alembic revision `fdf435dd6a73` and replaced by `racks` (`059_rack_master`, `064_bins_rack_fk`) with direct `bins.storage_location_id` links (`058_bin_storage_location_direct`).

---

## Repository Scope & Runtime Findings

| Path | Role in Current System |
|---|---|
| `backend/` | FastAPI + SQLAlchemy 2 + Alembic (`001`–`073` + branch revisions), Redis caching (`core/redis_cache.py`), OAuth2 M2M (`core/oauth2_m2m.py`), platform services (`modules/platform/*`), warehouse execution engine (`modules/warehouse/*`), reporting/export (`modules/reports/*`), SQLAdmin (`sqladmin_panel/`). |
| `frontend/` | React 18 + Vite 5.4 (`.jsx`) SPA serving both `/workspace` (warehouse operators & managers) and `/admin` (superuser/admin setup). Uses Tailwind CSS v4, Radix UI (`shadcn`), `html5-qrcode`, `jsbarcode`, `qrcode.react`, `pdfjs-dist`, `xlsx`, and unified `AdminTablePagination`. |
| `WMS/` | Active React Native (TypeScript) Android/iOS mobile client (`WMS/src/screens/`, `WMS/src/api/`) mapped to backend `/warehouse/*` endpoints with `client_type: "mobile"`. |
| `docs/` | Supplementary architecture & operational guides (`API_DOCUMENTATION.md`, `REDIS_CACHE.md`, `FRONTEND_PROCESS_FILE_MAP.md`, `SERVER_DEPLOY.md`, `PERMISSIONS_REFERENCE.md`, `DB_DIAGRAM.md`). |
| `docker-compose.yml` | Containerized stack: PostgreSQL 16 (`db`), Redis 7 (`redis`), FastAPI (`backend:9006`), Nginx SPA + `/api` proxy (`frontend:3111`), and `pgadmin`. |

---

# 1. Current Active Platform & Runtime Composition

## Runtime Composition (`backend/app/main.py`)

- **App API (`/`, proxied via `/api/*`)**:
  - `auth` & `mfa`, `approvals`, `audit`, `dashboard` (`app_router`), `tasks`, `reports`, and `/warehouse/*` (`goods_receipts`, `quality_inspections`, `materials`, `suppliers`, `storage_units`, `inventory`, `putaway`, `drafts`, `labels`, `issues`, `orders`, `reservations`, `tasks`, `returns`, `supplier_returns`, `transfers`, `inventory_count`, `physical_scan`, `ops_reports`, `utils`, `sap`, `integration`).
  - Root-level integration/OAuth routes also mounted on `app` (`/oauth/token`, `/warehouse/oauth/token`, `/integration/sap/*`, `/lpn/oracle/lpn/import`, `/oauth/stock-movements`, `/oauth/bin-stock`).
- **Admin API (`/admin/*`, proxied via `/api/admin/*`)**:
  - `dashboard`, `users`, `org-units` (`PLANT`), `warehouses`, `storage-locations`, `racks`, `bins`, `purchase-orders`, `features`, `approval-workflows`, `workflow-mappings`, `email-templates`, `permissions`, `roles`, `settings`.
- **Middleware & Startup Lifespan**:
  - `AdminAuditMiddleware`, `SessionIdleMiddleware`, `CORSMiddleware`, `apply_forwarded_prefix` (`X-Forwarded-Prefix`).
  - Startup lifespan runs `sync_rbac(db)`, `ensure_default_movement_types(db)`, startup column/table guards (`physical_scan_sessions`, `materials` attachments, `integration_inbound_logs`, `integration_outbound_logs`), and mounts `/sqladmin`.

## Active Module Matrix

| Module | Backend (`backend/modules/`) | Web Frontend (`frontend/src/`) | Mobile (`WMS/src/`) | Main Tables |
|---|---|---|---|---|
| **Users & Auth** | `platform/auth`, `platform/users`, `/login`, `/refresh`, `/me`, `/admin/users` | `pages/login.jsx`, `forgot-password.jsx`, `reset-password.jsx`, `features/admin/sections/users-section.jsx` | `screens/auth/LoginScreen.tsx`, `api/authService.ts` | `users`, `user_sessions`, `password_reset_tokens` |
| **MFA & Auth Policy** | `platform/mfa`, `platform/auth_policy`, `/auth/mfa/*`, `/admin/settings` | `pages/mfa.jsx`, `features/admin/sections/settings-section.jsx` | Supported via login flow | `user_mfa`, `mfa_challenges`, `mfa_setup_tokens`, `auth_policies`, `settings` |
| **RBAC & Scopes** | `core/permissions.py`, `rbac_sync.py`, `platform/roles`, `platform/permissions`, `platform/features` | `features/admin/sections/roles-section.jsx`, `permissions-section.jsx` | Permission snapshot from `/me` | `roles`, `permissions`, `features`, `role_permissions`, `user_roles`, `role_org_units`, `role_warehouses`, `rbac_audit_logs`, `rbac_company_permission_versions`, `rbac_user_permission_versions` |
| **Location Hierarchy** | `platform/org_units`, `warehouse`, `storage_location`, `rack`, `bin`, `imports` | `features/admin/sections/master-setup-section.jsx`, `features/warehouse-map/warehouse-map-view.jsx` | Lookup via warehouse APIs | `org_units`, `warehouses`, `storage_locations`, `racks`, `bins` |
| **Materials & Purchase Orders** | `warehouse/routers/materials_router.py`, `suppliers_router.py`, `platform/purchase_orders` | `features/materials/*` (`material-master-create-view.jsx`, `detail-view.jsx`, `doc-viewer-modal.jsx`), `material-serials-section.jsx`, `purchase-order-master-section.jsx` | Used across scan/issue/putaway flows | `materials`, `material_batches`, `material_serials`, `suppliers`, `purchase_orders`, `purchase_order_items` |
| **Goods Receipt & Labels** | `goods_receipts_router.py`, `labels_router.py`, `storage_units_router.py`, `utils_router.py` | `features/goods-receipts/*`, `features/inbound/label-print-inbound-view.jsx`, `label-reprint-inbound-view.jsx` | `PrintScreen.tsx`, `PrintDetailScreen.tsx`, `ReprintScreen.tsx`, `ReprintDetailScreen.tsx`, `LabelScreen.tsx` | `warehouse_documents`, `warehouse_document_items`, `warehouse_labels`, `warehouse_label_events`, `storage_units`, `warehouse_code_scan_history` |
| **Quality Inspection (QI)** | `quality_inspections_router.py` (one consolidated QI per GR; gated by `warehouses.is_quality_inspection_enabled`) | `features/quality/quality-inspection-section.jsx` | Handled server-side / status-gated | `quality_inspections` |
| **Putaway & Drafts** | `putaway_router.py`, `drafts_router.py`, `tasks_router.py` | `features/inbound/putaway-inbound-view.jsx`, `pages/workspace/draft-transactions-section.jsx` | `PutawayScreen.tsx`, `PutawayDetailScreen.tsx` | `warehouse_tasks`, `warehouse_task_scans`, `warehouse_drafts` |
| **Inventory & Bin Stock** | `inventory_router.py` (Redis-cached `quants` and `empty-bins`) | `pages/workspace/workspace-stock-section.jsx`, `features/inventory/bin-stock-detail-view.jsx`, `components/inventory/bin-inventory-info-modal.jsx` | `EmptyBinScreen.tsx`, `api/emptyBinService.ts` | `inventory_quants`, `inventory_transactions`, `movement_types` |
| **Transfers (Bin / SL / WH / Plant)** | `transfers_router.py` (`execute`, `batch-execute`, SL-to-SL, Plant-to-Plant) | `features/transfer/bin-transfer-view.jsx`, `storage-location-transfer-view.jsx`, `warehouse-transfer-view.jsx`, `plant-transfer-view.jsx`, `transfer-document-list.jsx`, `transfer-document-detail.jsx` | `TransferScreen.tsx`, `BinTransferScreen.tsx`, `StorageTransferScreen.tsx`, `WarehouseTransferScreen.tsx`, `PlantTransferScreen.tsx` | `warehouse_documents`, `warehouse_document_items`, `inventory_quants`, `inventory_transactions` |
| **Orders, Reservations, Issue & Returns** | `orders/router.py`, `reservations/router.py`, `issues_router.py`, `returns_router.py`, `supplier_returns_router.py` | `features/orders/*`, `features/reservations/*`, `features/issue/*`, `features/return/*`, `features/returns/*` | `IssueScreen.tsx`, `IssueMasterListScreen.tsx`, `IssueMasterDetailScreen.tsx`, `ReturnMasterListScreen.tsx`, `ReturnMasterDetailScreen.tsx` | `warehouse_orders`, `warehouse_order_items`, `stock_reservations`, `stock_reservation_audits`, `warehouse_reservations`, `warehouse_reservation_items` |
| **Physical Inventory** | `physical_scan_router.py`, `inventory_count_router.py` | `features/inventory/physical-inventory/physical-scan-section.jsx`, `physical-inventory-list.jsx`, `physical-inventory-detail.jsx` | `PhysicalInventoryScreen.tsx`, `PhysicalScanCountScreen.tsx` | `physical_scan_sessions`, `physical_scan_lines`, `physical_inventory_documents`, `physical_inventory_items` |
| **Reports & Dashboards** | `ops_reports_router.py`, `reports/router.py`, `platform/dashboard/*` | `features/reports/warehouse-reports-view.jsx`, `pages/workspace/workspace-overview-section.jsx`, `components/reports/pdf-preview-dialog.jsx` | `DashboardScreen.tsx` | Aggregates ledger, GR, orders, reservations, and physical scan data |
| **SAP / Integration & OAuth2** | `sap_router.py`, `integration/router.py`, `core/oauth2_m2m.py` | `features/admin/sections/integration-section.jsx` / `settings-section.jsx` | N/A | `integration_inbound_logs`, `integration_outbound_logs` |
| **Approvals, Tasks & Audit** | `platform/approvals`, `platform/tasks`, `platform/audit`, `platform/emails` | `components/common/audit-log-timeline.jsx`, admin timeline/settings views | N/A | `approval_workflows`, `approval_steps`, `approval_workflow_mappings`, `approval_requests`, `approval_tasks`, `approval_actions`, `task_comments`, `task_audit_logs`, `audit_logs`, `email_templates`, `email_template_mappings`, `email_logs` |

---

# 2. Database Architecture

## Live Schema Inventory (PostgreSQL + SQLAlchemy 2)

### Identity, Auth, RBAC & Platform Tables
- **Identity & Security**: `users`, `user_sessions`, `password_reset_tokens`, `auth_policies`, `user_mfa`, `mfa_challenges`, `mfa_setup_tokens`, `settings`.
- **RBAC & Org Scope**: `org_units`, `roles`, `permissions`, `features`, `user_roles`, `role_permissions`, `user_org_units`, `role_org_units`, `role_warehouses`, `rbac_audit_logs`, `rbac_company_permission_versions`, `rbac_user_permission_versions`.
- **Approvals, Tasks, Audit & Email**: `approval_workflows`, `approval_workflow_mappings`, `approval_steps`, `approval_requests`, `approval_tasks`, `approval_actions`, `task_comments`, `task_audit_logs`, `audit_logs`, `email_templates`, `email_template_mappings`, `email_logs`.

### Warehouse Location & Master Tables
- `warehouses`: linked to `org_units.id` (`PLANT`); carries `is_quality_inspection_enabled` and `is_rfid_enabled`.
- `storage_locations`: linked to `warehouses.id`; unique `(warehouse_id, storage_location_code)`.
- `racks`: linked to `storage_locations.id`; unique `(storage_location_id, rack_code)`.
- `bins`: linked to `storage_locations.id` (`RESTRICT`, NOT NULL) and optional `racks.id` (`SET NULL`).
- `purchase_orders` & `purchase_order_items`.
- `materials` (including `attachment_url`, `attachment_name`, `is_serial_managed`, `is_batch_managed`, packaging fields), `material_batches`, `material_serials`, `suppliers`, `storage_units`, `movement_types`.

### Warehouse Inventory, Execution & Integration Tables
- **Inventory State & Ledger**: `inventory_quants`, `inventory_transactions`.
- **Documents, Drafts & Tasks**: `warehouse_documents`, `warehouse_document_items`, `warehouse_drafts`, `warehouse_tasks`, `warehouse_task_scans`.
- **Labels & Scan Telemetry**: `warehouse_labels`, `warehouse_label_events`, `warehouse_code_scan_history`.
- **Quality Inspection**: `quality_inspections` (links `document_id`, `document_item_id`, `plant_id`, `warehouse_id`, `supplier_id`, `material_id`, `batch_id`, `rejection_bin_id`, `supplier_return_document_id`).
- **Demand & Stock Reservation**: `warehouse_orders`, `warehouse_order_items`, `stock_reservations`, `stock_reservation_audits`, `warehouse_reservations`, `warehouse_reservation_items`.
- **Physical Inventory**: `physical_scan_sessions` (`session_no`, `warehouse_code`, `plant_code`, `storage_location_code`, `assigned_bins`, `status`, `started_at`, `completed_at`), `physical_scan_lines` (`session_id`, `bin_code`, `material_code`, `uom`, `quantity`, `serial_number`, `scanned_at`), plus legacy `physical_inventory_documents` & `physical_inventory_items`.
- **External Integration**: `integration_inbound_logs`, `integration_outbound_logs`.

## Active Hierarchy Diagram

```text
org_units (type = PLANT)
  └── warehouses (plant_id, is_quality_inspection_enabled, is_rfid_enabled)
        ├── role_warehouses <--> roles
        └── storage_locations (warehouse_id)
              ├── racks (storage_location_id, optional)
              └── bins (storage_location_id, rack_id nullable)
                    └── inventory_quants / material_serials / inventory_transactions
```

---

# 3. RBAC & Security Architecture

- **Authoritative Catalog (`backend/modules/module_config.py`)**:
  - Platform: `users`, `org_units`, `roles`, `permissions`, `settings`, `features`, `approval`, `task`, `report`.
  - Warehouse Structure & PO Masters: `warehouse`, `storage_location`, `rack`, `storage_type`, `bin`, `purchase_order`.
  - Warehouse Operations (`warehouse_ops.*`):
    - `warehouse_ops.inventory` (`view`, `export`)
    - `warehouse_ops.materials` (`view`, `create`, `update`)
    - `warehouse_ops.orders` (`view`, `create`, `issue`, `return`)
    - `warehouse_ops.reservations` (`view`, `create`, `issue`, `return`)
    - `warehouse_ops.storage_units` (`view`)
    - `warehouse_ops.labels` (`view`, `print`, `reprint`)
    - `warehouse_ops.tasks` (`view`, `scan`, `confirm`)
    - `warehouse_ops.physical_inventory` (`view`, `count`, `verify`, `recount`, `approve`, `post`, `cancel`)
  - Mobile Gate: `mobile.access`.
- **Authorization Enforcement**:
  - `require_permission` / `require_any_permission` in `backend/core/permissions.py` with version-keyed cache (`rbac_company_permission_versions`, `rbac_user_permission_versions`) and `role_warehouses` scoping.
  - M2M SAP/Oracle routes authenticated via `core/oauth2_m2m.py` client credentials (`POST /oauth/token`).

---

# 4. Operational UX Decisions & Architecture Patterns

1. **Redis Read Caching & Fail-Open Invalidation (`backend/core/redis_cache.py`)**:
   - Caches hot inventory (`quants`, `empty-bins`), GR form options, warehouses, and storage locations; automatically invalidated on stock-mutating commits and master writes.
2. **Transfer Execution Flow (Origin-Location / Bin-First)**:
   - Bin-to-Bin, SL-to-SL, WH-to-WH, and Plant-to-Plant transfers start by selecting **Origin Storage Location / Origin Bin**, inspecting available stock & serials in that bin, and selecting/scanning the destination bin/location.
3. **Physical Inventory Scan Sessions (`physical-scan-section.jsx`)**:
   - Supports assigned SLoc & specific/all-bin session creation; **Operation** and **Report** tabs with `Date/Time`, clickable `Scope / Bin` popup (`Assigned Bins`), `Line Item`, and `AdminTablePagination`.
   - Counting view displays an **Assigned Bin** panel with selectable bin buttons and a counted-bin total and places **Step 1 (`Scan Location`)** and **Step 2 (`Count Materials`)** side by side (`lg:grid-cols-2`).
   - **Step 1** scopes the `Origin Bin` dropdown (`quants` + `empty-bins`) to the selected SLoc and auto-validates exact candidate bin entries or `|` QR payloads without a manual `Validate` button.
   - **Step 2** auto-validates exact material codes / active bin serials / `|` QR payloads without a manual `Validate` button and highlights material rows light blue (`data-state="selected"`) only once counting starts (`selectedMaterial` active or positive `operation.lines` qty in that bin).
4. **Unified Data Table & Pagination UI**:
   - Client- and server-paginated tables standardize on `AdminDataTable` + `AdminTablePagination` (`Rows per page`, `Showing X–Y of Z`, `Page P of N`, `« ‹ › »`).

## 5. Current Behavior and Boundaries

- **Source snapshot**: This analysis includes staged and unstaged local changes. It is not evidence that the same version is deployed or that all listed migrations have run.
- **API dependencies**: `app_api/routes.py` composes public routers; `app_api/deps.py` is empty. Warehouse dependency helpers are in `modules/warehouse/routers/common.py`.
- **Physical scan versus inventory posting**: Scan sessions store observations. Adding, editing, deleting, and completing scan counts do not update warehouse stock. The separate document-based inventory-count workflow owns its post action. Completion requires at least one scan line, not complete coverage of assigned bins.
- **Assigned-bin enforcement**: The physical scan service checks new line bin codes against the persisted assignment when nonempty. The web panel derives counted status from the existence of lines and disables bin buttons until an origin SLoc is selected, while resolving a bin, or when a loaded SLoc excludes that bin.
- **Assigned Bin UI mismatch**: Current source displays interactive bin buttons and a count badge. The earlier requested plain `Assigned Bin:` label and non-clickable bin names remain a mismatch in this snapshot.
- **Issue scan input**: Candidate-aware debounce handles exact codes, longer prefixes, QR payloads, and unknown input; already-scanned serials are skipped. Physical inventory automatic validation only proceeds for known exact candidates or QR payloads.
- **Transfer lifecycle**: Bin/SLoc execution includes destination rescanning. Warehouse/plant outbound views build and lock a manifest before dispatch; the plant view also handles inbound receipt. The removed `transfer-scan-section.jsx` is not part of the current implementation.

Review evidence: `backend/app_api/routes.py`, `backend/modules/warehouse/router.py`, `routers/physical_scan_router.py`, `services/physical_scan.py`, `frontend/src/features/inventory/physical-inventory/physical-scan-section.jsx`, `features/warehouse/master-issue-scan-panel.jsx`, `features/transfer/*view.jsx`, and `components/layout/list-page-ui.jsx`. Runtime behavior was not independently exercised during this documentation update.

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

The follow-up implementation batches queue scan reads, combines dashboard aggregate queries, uses count-only summaries outside Dashboard, and shares concurrent identical loading HTTP requests within the same login session. On the local snapshot the full dashboard requires 8 projection queries, count-only badges 6, material alerts 2, and a 24-line putaway page 6. Existing projection business data matched the previous implementation in a read-only comparison. See the loading document for validation, scope and reproduction commands.

The 20-request dashboard prefetch is replaced by `/dashboard/overview` grouped counts/chart buckets and `/dashboard/material-attention` server paging. Header choices use `/dashboard/catalog`. Putaway uses a read-only, document-paginated `/warehouse/putaway/queue` and loads per-task destination suggestions on opening a task. Receipt/printing task creation, legacy APIs, scan/confirmation rules, exports and draft resume remain supported. Overview caching lasts at most 15 seconds with operational-write invalidation. See [Loading implementation and verification](docs/DASHBOARD_PUTAWAY_LOADING.md).
