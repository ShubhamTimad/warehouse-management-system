# Warehouse Management Database & API Design (Implemented Architecture)

Last reviewed: **7 December 2026**. Describes the current repository working tree, including uncommitted changes; deployed behavior and the connected database were not independently verified.

## Purpose

This document describes the **implemented Warehouse Management database schema and FastAPI contract** under `backend/modules/warehouse/` and `backend/modules/platform/`, reflecting migrations through `073` (plus `fdf435dd6a73` and `6bb43c656833`) and active web (`frontend/src/`) + mobile (`WMS/src/`) clients.

---

## 1. Domain Scope & Hierarchy

### Implemented Location Hierarchy

```text
Plant (org_units, type = "PLANT")
  └── Warehouse (warehouses: is_quality_inspection_enabled, is_rfid_enabled)
        └── Storage Location (storage_locations)
              ├── Rack (racks, optional via bins.rack_id)
              └── Bin (bins: storage_location_id NOT NULL)
```

- `storage_types` was dropped in Alembic revision `fdf435dd6a73` and replaced by `racks` (`059_rack_master`, `064_bins_rack_fk`) with direct `bins.storage_location_id` links (`058_bin_storage_location_direct`).
- Roles bind to both plants (`role_org_units`) and warehouses (`role_warehouses`, `063_role_warehouses`).

### Implemented Warehouse Business Flows

1. **Goods Receipt (GRN)** — manual entry, XLSX import/export, PO-linked receipt, conditional Quality Inspection gating.
2. **Quality Inspection (QI)** — one consolidated inspection per GR (`072_quality_inspection_one_per_gr`), accepted/rejected splits, rejection bin assignment, auto-linked supplier returns.
3. **Label Print / Reprint & Serial Generation** — QR & Barcode SVG generation, label print/reprint/cancel audit trail (`warehouse_labels`, `warehouse_label_events`), serial tracking (`material_serials`).
4. **Putaway** — pending GR items synced to executable `warehouse_tasks` (`PUTAWAY`), bin/serial/SU confirmation, cross-screen drafts (`warehouse_drafts`).
5. **Stock & Bin Inquiry + Warehouse Map** — live quant balances, empty bins, bin movement audit history, visual rack/bin layout.
6. **Transfers** — Bin-to-Bin (single & batch execute), Storage Location-to-Storage Location, Warehouse-to-Warehouse, and Plant-to-Plant (origin-bin/location-first workflow).
7. **Material Orders & Reservations + Issue / Return** — `warehouse_orders` with `stock_reservations`, `warehouse_reservations`, pick/scan confirmation, Return Against Order/Reservation, and Supplier Return (+ PDF export).
8. **Physical Inventory** — assigned-bin/SLoc `physical_scan_sessions` + `physical_scan_lines` (and legacy `physical_inventory_documents`), XLSX/PDF/CSV reporting, and date comparison.
9. **SAP / OAuth2 M2M Integration** — inbound GR/LPN/Order sync, outbound stock movement delta & bin-stock snapshots, integration logs & retries.

---

## 2. Implemented Database Schema (`backend/modules/`)

### 2.1 Warehouse Hierarchy & PO Masters (`backend/modules/platform/`)

| Table | Purpose | Key Columns & Relationships |
|---|---|---|
| `warehouses` | Physical warehouse under a Plant | `id` (UUID PK), `warehouse_code` (unique), `warehouse_name`, `plant_id -> org_units.id`, `is_active`, `is_quality_inspection_enabled`, `is_rfid_enabled` |
| `storage_locations` | Sub-area within a warehouse | `id` (UUID PK), `warehouse_id -> warehouses.id`, `storage_location_code` (unique per warehouse), `storage_location_name`, `is_active` |
| `racks` | Optional rack grouping under a storage location | `id` (UUID PK), `storage_location_id -> storage_locations.id`, `rack_code` (unique per SLoc), `rack_name`, `is_active` |
| `bins` | Storage bin (stock holding unit location) | `id` (UUID PK), `storage_location_id -> storage_locations.id`, `rack_id -> racks.id` (nullable `SET NULL`), `bin_code`, `bin_name`, `is_active` |
| `purchase_orders`, `purchase_order_items` | Inbound PO reference headers and line items | `po_number`, vendor/plant/warehouse refs, line `material_code`, ordered qty, UOM |

### 2.2 Core Warehouse Masters (`backend/modules/warehouse/model.py`)

| Table | Purpose | Key Columns & Relationships |
|---|---|---|
| `materials` | Material master catalog | `material_code` (unique), `material_name`, `base_uom`, `is_batch_managed`, `is_serial_managed`, packaging hierarchy fields, `attachment_url`, `attachment_name`, `is_active` |
| `material_batches` | Lot / batch master | `material_id -> materials.id`, `batch_code`, expiry/mfg dates |
| `material_serials` | Individual serial unit registry | `serial_number`, `material_id`, `batch_id`, `warehouse_id`, `storage_location_id`, `bin_id`, `status` (`AVAILABLE`, `ISSUED`, `CONSUMED`, etc.) |
| `suppliers` | Vendor / supplier master | `supplier_code`, `supplier_name`, contact metadata |
| `storage_units` | Handling / LPN unit (`SU`) | `su_no` (unique), `warehouse_id`, `bin_id`, `status` |
| `movement_types` | SAP-style movement codes | Seeded at startup via `ensure_default_movement_types(db)` |

### 2.3 Inventory Ledger & State (`backend/modules/warehouse/model.py`)

- **`inventory_quants`**: live stock balances per `(plant_id, warehouse_id, storage_location_id, bin_id, material_id, batch_id, storage_unit_id)` with `available_qty`, `reserved_qty`, `status`.
- **`inventory_transactions`**: immutable ledger recording every stock-changing movement (`movement_type_id`, `material_id`, `batch_id`, `storage_unit_id`, `from_bin_id`, `to_bin_id`, `quantity`, `reference_document_id`, `performed_by_user_id`, `created_at`, `meta_json`).

### 2.4 Documents, Drafts, Tasks, Labels & Quality (`backend/modules/warehouse/model.py`)

| Table | Purpose |
|---|---|
| `warehouse_documents` | Unified operational headers (`GOODS_RECEIPT`, `BIN_TRANSFER`, `SL_TRANSFER`, `PLANT_TRANSFER`, `ISSUE_ORDER`, `ISSUE_RESERVATION`, `RETURN_ORDER`, `RETURN_RESERVATION`, `SUPPLIER_RETURN`) with `document_no`, `plant_id`, `warehouse_id`, `status`, `meta_json`. |
| `warehouse_document_items` | Line items for each document (`material_id`, `batch_id`, `storage_unit_id`, `from_bin_id`, `to_bin_id`, `quantity`, `open_quantity`, `uom`, `meta_json`). |
| `warehouse_tasks` & `warehouse_task_scans` | Executable putaway and pick tasks with barcode/serial scan verification history. |
| `warehouse_labels` & `warehouse_label_events` | Printed / reprinted / cancelled label records (`label_no`, `print_count`, `status`) and audit events. |
| `warehouse_code_scan_history` | Scan validation audit history (`/utils/scan`, `/utils/validate`). |
| `warehouse_drafts` | Persisted cross-screen resume drafts (`transaction_type`, `gr_number`, `material_code`, `source_bin_code`, `destination_bin_code`, `current_step`, `user_id`). |
| `quality_inspections` | GR quality inspection records (`inspection_no`, `document_id`, `document_item_id`, `received_qty`, `accepted_qty`, `rejected_qty`, `status`, `rejection_reason`, `rejection_bin_id`, `supplier_return_document_id`). |

### 2.5 Orders & Reservations (`orders/`, `reservations/`)

- `warehouse_orders` & `warehouse_order_items` (`orders/model.py`): Issue Against Order demand lifecycle.
- `stock_reservations` & `stock_reservation_audits` (`orders/stock_reservation_model.py`): Quant/order stock reservations and release/adjustment audit logs.
- `warehouse_reservations` & `warehouse_reservation_items` (`reservations/model.py`): Issue Against Reservation demand lifecycle.

### 2.6 Physical Inventory (`backend/modules/warehouse/model.py`)

- `physical_scan_sessions`: Active scan-based Physical Inventory workflow (`session_no`, `warehouse_code`, `plant_code`, `storage_location_code`, `assigned_bins` JSON/text, `status` `DRAFT`/`COMPLETED`, `started_at`, `completed_at`, `created_by_user_id`).
- `physical_scan_lines`: Scanned material / serial counts (`session_id`, `bin_code`, `material_code`, `material_name`, `uom`, `quantity`, `serial_number`, `scanned_at`, `scanned_by_user_id`).
- `physical_inventory_documents` & `physical_inventory_items`: Legacy document-based count/recount/verify/approve/post model (`inventory_count_router.py`).

### 2.7 External Integration Logs (`warehouse/integration/model.py`)

- `integration_inbound_logs` & `integration_outbound_logs`: Payload, status, error, and retry tracking for SAP/Oracle integration traffic.

---

## 3. Implemented API Surface

### 3.1 Admin APIs (`/admin/*`, `backend/admin_api/routes.py`)

- **Hierarchy & Masters**: `/admin/org-units`, `/admin/warehouses`, `/admin/storage-locations`, `/admin/racks`, `/admin/bins`, `/admin/purchase-orders` (each supporting list, CRUD, activate/deactivate, XLSX template/import/export where configured).
- **Platform Admin**: `/admin/dashboard/*`, `/admin/users/*`, `/admin/roles/*`, `/admin/permissions/*`, `/admin/features/*`, `/admin/settings/*`, `/admin/approval-workflows/*`, `/admin/workflow-mappings/*`, `/admin/email-templates/*`.

### 3.2 Warehouse Operations APIs (`/warehouse/*`, `backend/modules/warehouse/router.py`)

| Router File | Prefix / Endpoints | Key Operations |
|---|---|---|
| `inventory_router.py` | `/warehouse/inventory/*` | `GET /quants` (Redis-cached), `GET /empty-bins` (Redis-cached), `GET /bins/{bin_code}/movements` |
| `materials_router.py` | `/warehouse/materials*` | List, CRUD, `/bulk`, `/import-template`, `/import`, `/export`, material attachments |
| `suppliers_router.py` | `/warehouse/suppliers*` | Supplier CRUD |
| `storage_units_router.py` | `/warehouse/storage-units/by-su/{su_no}` | LPN / Storage Unit lookup |
| `goods_receipts_router.py` | `/warehouse/goods-receipts*` | List, `/form-options` (Redis-cached), create/update GRN, `/import-template`, `/import`, `/export`, item details |
| `quality_inspections_router.py` | `/warehouse/quality-inspections*` | List, detail, `POST /{id}/submit`, `POST /submit-batch` |
| `labels_router.py` | `/warehouse/labels*`, `/warehouse/serials` | `/serials`, `/labels/pending-print`, `/labels/print`, `/reprint`, `/cancel`, `/barcode.svg`, `/qrcode.svg`, `/events` |
| `putaway_router.py` | `/warehouse/putaway/*` | `GET /pending`, `POST /tasks/sync`, `POST /tasks/{task_id}/confirm` |
| `drafts_router.py` | `/warehouse/drafts*` | Create, list, delete persisted operator drafts |
| `orders/router.py` | `/warehouse/orders*` | `/form-options`, order CRUD, issues, returns, close-remaining, stock reservation candidates/create/release/qty adjust/audits |
| `reservations/router.py` | `/warehouse/reservations*` | `/form-options`, reservation CRUD, issues, returns, close-remaining |
| `issues_router.py` | `/warehouse/issues/*` | Demand documents (`/orders`, `/reservations`), `/candidates`, `POST /{id}/tasks` |
| `tasks_router.py` | `/warehouse/tasks*` | List, detail, `POST /{id}/scan`, `/unscan`, `/confirm-pick` |
| `returns_router.py` | `/warehouse/returns/*` | Return Against Order / Reservation create & `POST /{id}/confirm` |
| `supplier_returns_router.py` | `/warehouse/supplier-returns*` | List, create, `POST /{id}/dispatch`, PDF exports (`/export-pdf`, `/by-number/{document_no}/pdf`) |
| `transfers_router.py` | `/warehouse/transfers/*` | Bin-to-bin (`execute`, `batch-execute`, doc list/create/confirm), SL-to-SL, Plant-to-Plant |
| `physical_scan_router.py` | `/warehouse/physical-scan/sessions*` | Create/list/delete sessions, add/patch/delete lines, `/complete`, `/report` (JSON/PDF/CSV), `/compare`, `/compare-by-date` (JSON/PDF/CSV) |
| `inventory_count_router.py` | `/warehouse/inventory-count/*` | Document-based PI create, start-counting, save-counts, recount, verify, approve, post, cancel |
| `ops_reports_router.py` | `/warehouse/reports/*` | Goods receipts, issued reservations, and physical inventory reports in JSON and `.pdf` |
| `utils_router.py` | `/warehouse/utils/*` | Barcode/QR generation & SVGs, entity/bin/SLoc QR endpoints, `/bins/{bin_code}` lookup, `/scan`, `/validate`, `/scan-history` |
| `sap_router.py` | `/integration/sap/*`, `/lpn/oracle/*`, `/oauth/*` | OAuth2 M2M token issue, inbound GR/LPN/Order, outbound stock-movements & bin-stock snapshots |
| `integration/router.py` | `/warehouse/integration/*` | Inbound/outbound log inspection, settings, client secret rotation, log retry |

---

## 4. Key Architectural Decisions

1. **Quant Ledger + Document + Task Separation**: Real-time stock lives in `inventory_quants` and `material_serials`, backed by immutable `inventory_transactions` ledger rows rather than storing mutable stock blobs inside documents.
2. **Conditional Quality Inspection & Auto Supplier Return**: Controlled per warehouse (`warehouses.is_quality_inspection_enabled`); consolidating QI per GR reduces operator clutter while cleanly routing rejected quantities back to suppliers.
3. **Redis Caching on Hot Lookups (`backend/core/redis_cache.py`)**: Accelerates high-frequency reads (`quants`, `empty-bins`, `goods-receipts/form-options`, `warehouses`, `storage-locations`) while failing open to PostgreSQL and invalidating on mutations.
4. **Origin-Location / Bin-First Transfers**: Bin, Storage Location, Warehouse, and Plant transfers consistently start with source location/bin selection so operators validate exact available stock and serials before selecting destinations.
5. **Physical Scan Session UX**: Assigned-bin scope (`assigned_bins`) paired with an interactive Assigned Bin panel, SLoc-filtered candidate bins (stocked + empty), side-by-side Step 1 & Step 2 cards, silent non-error prefix filtering before auto-validation, and light-blue highlighting on started/counted material rows.

## 5. Contract Clarifications from Current Source

- `backend/app_api/routes.py` mounts the warehouse router alongside platform APIs; warehouse routes receive their `/warehouse` prefix from `backend/modules/warehouse/router.py`. Warehouse service dependencies are defined in `routers/common.py`; `app_api/deps.py` is currently empty.
- `assigned_bins` is persisted as a serialized JSON list and exposed to clients as a list. New physical scan lines outside a nonempty persisted assignment are rejected by `services/physical_scan.py`.
- `POST /warehouse/physical-scan/sessions/{session_id}/complete` requires at least one count line, marks the session completed, and stores completion timestamps. It does not require one line per assigned bin and does not post stock movements. Repeating completion for a completed session returns the existing session.
- Count-line edits and deletion affect scan observations, not `inventory_quants` or `material_serials`. Stock posting belongs to the separate `/warehouse/inventory-count/*` document lifecycle.
- The web Assigned Bin panel currently uses selectable buttons and a counted total derived from scan-line bin codes. The requested plain, non-clickable `Assigned Bin:` presentation is not implemented in this working-tree snapshot; this is a frontend presentation mismatch, not a schema change.
- Documentation review was source-based; no live schema introspection, migration execution, or endpoint integration test was performed.

## Web Transfer Orders and Mobile Execution (7 December 2026)

- New web Bin, Storage Location, Warehouse, Plant and combined Transfer Order pages use `frontend/src/features/transfer/transfer-orders-view.jsx`. Operators create/edit a draft and release it; mobile executes through APIs. Existing direct-transfer APIs and legacy components remain available for compatibility.
- `backend/modules/warehouse/transfer_order_model.py` adds `transfer_orders` (migration `073_transfer_orders`) with source/destination warehouse FKs, creator, status, plan lines, persisted scans, linked stock documents/transactions and retry history. Planning and scanning do not reserve or move stock.
- `routers/transfer_orders_router.py`, `transfer_order_schema.py`, and `services/transfer_orders.py` provide `/warehouse/transfer-orders` create/list/detail/edit, options, release, source scan, destination scan, delete scan, confirm, dispatch, receive and cancel. Bin/SLoc confirmation moves stock; Warehouse/Plant dispatch and receipt are separate.
- Existing task view/scan/confirm permissions protect the APIs. Warehouse scope is checked for source execution and destination receipt. Posting locks order/warehouse/stock/serial rows, validates current stock, reuses legacy transfer services within one transaction, and persists successful request IDs to prevent duplicate posting.
- Legacy receipt now allows an empty source quant, so dispatching all source stock does not prevent receipt. Legacy source-quant resolution takes a row lock for stock-changing transfer operations.
- See [Transfer Order API](docs/TRANSFER_ORDER_API.md) for payloads, statuses, partial execution, cancellation rules and the mobile integration sequence. No mobile UI or React Native client changes are included.
- The older origin-bin-first descriptions above describe the retained direct execution components. The new web order forms plan materials and quantities; physical scanning and bin selection happen through the execution APIs.
