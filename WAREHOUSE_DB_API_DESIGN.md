# Warehouse Management Backend Design from `www/controller` + `www/model`

## Purpose

This document translates the legacy SAPUI5 warehouse reference app into a normalized backend design for the active FastAPI/SQLAlchemy platform.

It is based on:

- `warehouse-management-system/www/controller`
- `warehouse-management-system/www/model/*.json`
- `warehouse-management-system/CURRENT_SYSTEM_ANALYSIS.md`

This is a **target design** for database models and APIs. It is intentionally normalized for the current platform rather than mirroring SAPUI5 JSON 1:1.

---

## 1. What the legacy JSON/controllers represent

### 1.1 Identified warehouse flows

From `www/controller/*.js`, the active warehouse business flows are:

1. Goods Receipt label print
2. Goods Receipt label reprint
3. Put Away
4. Bin-to-bin transfer
5. Plant-to-plant transfer
6. Issue against order
7. Issue against reservation
8. Return against order
9. Return against reservation
10. Supplier return
11. Physical inventory document/count flow
12. Empty bin inquiry
13. QR / barcode scan driven execution

### 1.2 Main JSON datasets mapped to flows

| JSON file | Business meaning |
|---|---|
| `Print.json` | GR items awaiting label printing + generated storage unit / transfer order details |
| `Reprint.json` | Same GR/label data with reprint state |
| `PutAway.json` | Goods receipt / storage unit data waiting for bin placement |
| `IssueOrder.json` | Issue against production/work order demand with stock/SU/bin candidates |
| `IAR.json` | Issue against reservation demand with stock/SU candidates |
| `ReturnOrder.json` | Return against order |
| `RAR.json` | Return against reservation |
| `supplierReturn.json` | Return-to-vendor / supplier return workflow |
| `plantToPlant.json` | Inter-plant stock movement workflow |
| `physicalInvData.json` | Physical inventory document, count, verification |
| `dataBin.json` | Bin-oriented lookup/transfer support data |
| `EmptyBins.json` | Empty bin inquiry |
| `data.json` | General lookup/master/transaction support data |
| `mainMenus.json` | Menu capability list |
| `Mock.json` | Example GR/label payload |

### 1.3 Repeating business concepts inside the JSON

Across the JSON files, the same concepts recur:

- Plant
- Warehouse (`WhsNo`)
- Storage location
- Storage type
- Bin / storage bin
- Material and material description
- Batch
- Storage unit (`SUNo`)
- Goods receipt / material document
- Purchase order / order / reservation reference
- Transfer request / transfer order (`TRNo`, `TONo`, `ToNum`)
- Open quantity vs available quantity
- Supplier / vendor / customer / cost center context
- Print / reprint / label count state
- Counted stock / counted quantity / verification state

These repeating fields strongly indicate the backend should use **normalized warehouse masters + inventory ledger + document headers/items + executable warehouse tasks**.

---

## 2. Recommended domain model

## 2.1 Master data already present or partially present

The active backend already has migrations for:

- `warehouses`
- `storage_locations`
- `storage_types`
- `bins`

These should remain the physical location hierarchy foundation.

### Existing hierarchy

```text
Plant (org_units.type = PLANT)
  -> Warehouse
    -> Storage Location
      -> Storage Type
        -> Bin
```

### Required master extensions

Add or confirm these additional master tables:

1. `materials`
2. `material_batches`
3. `storage_units`
4. `movement_types`
5. `suppliers`
6. `customers` (optional if needed later)
7. `cost_centers` (can integrate with legacy masters if already available)

---

## 3. Proposed database model

## 3.1 Core master tables

### `materials`
Canonical material master used by all flows.

Fields:

- `id` UUID PK
- `material_code` VARCHAR(64) UNIQUE NOT NULL
- `material_name` VARCHAR(255) NOT NULL
- `material_description` TEXT NULL
- `base_uom` VARCHAR(32) NOT NULL
- `material_group` VARCHAR(64) NULL
- `is_batch_managed` BOOLEAN NOT NULL DEFAULT false
- `is_serial_managed` BOOLEAN NOT NULL DEFAULT false
- `is_active` BOOLEAN NOT NULL DEFAULT true
- `created_at`, `updated_at`

### `material_batches`
Batch identity per material.

Fields:

- `id` UUID PK
- `material_id` UUID FK -> `materials.id`
- `batch_code` VARCHAR(64) NOT NULL
- `vendor_batch_code` VARCHAR(64) NULL
- `manufacturing_date` DATE NULL
- `expiry_date` DATE NULL
- `is_active` BOOLEAN NOT NULL DEFAULT true
- unique(`material_id`, `batch_code`)

### `suppliers`

Fields:

- `id` UUID PK
- `supplier_code` VARCHAR(64) UNIQUE NOT NULL
- `supplier_name` VARCHAR(255) NOT NULL
- `supplier_display` VARCHAR(320) NULL
- `is_active` BOOLEAN NOT NULL DEFAULT true
- `created_at`, `updated_at`

### `storage_units`
Represents `SUNo` from the SAPUI5 JSON.

Fields:

- `id` UUID PK
- `su_no` VARCHAR(64) UNIQUE NOT NULL
- `storage_unit_type` VARCHAR(32) NULL
- `warehouse_id` UUID FK -> `warehouses.id`
- `current_bin_id` UUID FK -> `bins.id` NULL
- `status` VARCHAR(32) NOT NULL
- `is_locked` BOOLEAN NOT NULL DEFAULT false
- `last_inventory_date` DATE NULL
- `created_at`, `updated_at`

Recommended `status` values:

- `CREATED`
- `IN_STAGING`
- `PUTAWAY_PENDING`
- `STORED`
- `PICKED`
- `ISSUED`
- `IN_TRANSFER`
- `RETURN_PENDING`
- `CLOSED`

### `movement_types`
Canonical transaction types mapped from values like `101`, `201`, `161`, etc.

Fields:

- `id` UUID PK
- `movement_code` VARCHAR(16) UNIQUE NOT NULL
- `movement_name` VARCHAR(255) NOT NULL
- `direction` VARCHAR(16) NOT NULL
- `reference_type` VARCHAR(32) NULL
- `is_active` BOOLEAN NOT NULL DEFAULT true

Examples:

- `101` Goods receipt
- `201` Issue to cost center / reservation context
- `311` Bin / location transfer
- `301` Plant-to-plant transfer
- `161` Return to vendor

---

## 3.2 Inventory state tables

### `inventory_quant`
Current on-hand state by location/SU/batch.
This is the most important operational table.

Fields:

- `id` UUID PK
- `plant_id` INTEGER FK -> `org_units.id`
- `warehouse_id` UUID FK -> `warehouses.id`
- `storage_location_id` UUID FK -> `storage_locations.id`
- `storage_type_id` UUID FK -> `storage_types.id` NULL
- `bin_id` UUID FK -> `bins.id` NULL
- `material_id` UUID FK -> `materials.id`
- `batch_id` UUID FK -> `material_batches.id` NULL
- `storage_unit_id` UUID FK -> `storage_units.id` NULL
- `supplier_id` UUID FK -> `suppliers.id` NULL
- `stock_category` VARCHAR(32) NULL
- `special_stock_indicator` VARCHAR(16) NULL
- `available_qty` NUMERIC(18,3) NOT NULL DEFAULT 0
- `allocated_qty` NUMERIC(18,3) NOT NULL DEFAULT 0
- `blocked_qty` NUMERIC(18,3) NOT NULL DEFAULT 0
- `uom` VARCHAR(32) NOT NULL
- `last_inventory_date` DATE NULL
- `created_at`, `updated_at`

Recommended unique grain:

- (`bin_id`, `material_id`, `batch_id`, `storage_unit_id`, `stock_category`, `special_stock_indicator`)

### `inventory_transactions`
Immutable ledger for all stock changes.

Fields:

- `id` UUID PK
- `transaction_no` VARCHAR(64) UNIQUE NOT NULL
- `movement_type_id` UUID FK -> `movement_types.id`
- `transaction_type` VARCHAR(32) NOT NULL
- `reference_document_type` VARCHAR(32) NULL
- `reference_document_no` VARCHAR(64) NULL
- `reference_item_no` VARCHAR(32) NULL
- `plant_id` INTEGER FK -> `org_units.id`
- `warehouse_id` UUID FK -> `warehouses.id`
- `from_bin_id` UUID FK -> `bins.id` NULL
- `to_bin_id` UUID FK -> `bins.id` NULL
- `from_storage_unit_id` UUID FK -> `storage_units.id` NULL
- `to_storage_unit_id` UUID FK -> `storage_units.id` NULL
- `material_id` UUID FK -> `materials.id`
- `batch_id` UUID FK -> `material_batches.id` NULL
- `quantity` NUMERIC(18,3) NOT NULL
- `uom` VARCHAR(32) NOT NULL
- `posting_date` TIMESTAMP WITH TIME ZONE NOT NULL
- `performed_by` UUID FK -> `users.id`
- `status` VARCHAR(32) NOT NULL DEFAULT 'POSTED'
- `remarks` TEXT NULL
- `created_at`

This table lets the backend support audit, reversals, reconciliation, and reports.

---

## 3.3 Operational document tables

The JSON shows multiple document/reference types: GR items, reservation items, order items, returns, transfers, physical inventory documents.

Instead of hardcoding a separate physical table for every frontend JSON file, use a common pattern.

### `warehouse_documents`
Header table for warehouse business documents.

Fields:

- `id` UUID PK
- `document_no` VARCHAR(64) UNIQUE NOT NULL
- `document_type` VARCHAR(32) NOT NULL
- `status` VARCHAR(32) NOT NULL
- `plant_id` INTEGER FK -> `org_units.id`
- `warehouse_id` UUID FK -> `warehouses.id` NULL
- `source_system` VARCHAR(32) NOT NULL DEFAULT 'INTERNAL'
- `external_reference_no` VARCHAR(64) NULL
- `posting_date` DATE NULL
- `document_date` DATE NULL
- `supplier_id` UUID FK -> `suppliers.id` NULL
- `requested_by_user_id` UUID FK -> `users.id` NULL
- `approved_by_user_id` UUID FK -> `users.id` NULL
- `remarks` TEXT NULL
- `created_at`, `updated_at`

Recommended `document_type` values:

- `GOODS_RECEIPT`
- `PUTAWAY`
- `ISSUE_ORDER`
- `ISSUE_RESERVATION`
- `RETURN_ORDER`
- `RETURN_RESERVATION`
- `SUPPLIER_RETURN`
- `PLANT_TRANSFER`
- `BIN_TRANSFER`
- `PHYSICAL_INVENTORY`
- `LABEL_REPRINT`

### `warehouse_document_items`
Item lines per business document.

Fields:

- `id` UUID PK
- `document_id` UUID FK -> `warehouse_documents.id`
- `line_no` INTEGER NOT NULL
- `material_id` UUID FK -> `materials.id`
- `batch_id` UUID FK -> `material_batches.id` NULL
- `storage_unit_id` UUID FK -> `storage_units.id` NULL
- `from_bin_id` UUID FK -> `bins.id` NULL
- `to_bin_id` UUID FK -> `bins.id` NULL
- `from_plant_id` INTEGER FK -> `org_units.id` NULL
- `to_plant_id` INTEGER FK -> `org_units.id` NULL
- `quantity` NUMERIC(18,3) NOT NULL
- `open_quantity` NUMERIC(18,3) NULL
- `processed_quantity` NUMERIC(18,3) NOT NULL DEFAULT 0
- `uom` VARCHAR(32) NOT NULL
- `movement_type_id` UUID FK -> `movement_types.id` NULL
- `external_item_ref` VARCHAR(64) NULL
- `item_text` TEXT NULL
- `status` VARCHAR(32) NOT NULL
- `meta_json` JSONB NULL
- `created_at`, `updated_at`

`meta_json` can safely store legacy fields that are useful but not core, such as:

- `Reservation`
- `ReservationItem`
- `OrderID`
- `CostCenter`
- `SalesOrder`
- `GRNo`
- `GRItem`
- `TRNo`
- `TONo`
- `RequirementNo`

This prevents over-modeling every SAP-specific attribute while preserving traceability.

---

## 3.4 Task / execution tables

The controller logic is scan-driven and task-oriented. That indicates a dedicated execution layer.

### `warehouse_tasks`
Represents executable warehouse work.

Fields:

- `id` UUID PK
- `task_no` VARCHAR(64) UNIQUE NOT NULL
- `task_type` VARCHAR(32) NOT NULL
- `status` VARCHAR(32) NOT NULL
- `document_id` UUID FK -> `warehouse_documents.id` NULL
- `document_item_id` UUID FK -> `warehouse_document_items.id` NULL
- `warehouse_id` UUID FK -> `warehouses.id`
- `from_bin_id` UUID FK -> `bins.id` NULL
- `to_bin_id` UUID FK -> `bins.id` NULL
- `material_id` UUID FK -> `materials.id`
- `batch_id` UUID FK -> `material_batches.id` NULL
- `storage_unit_id` UUID FK -> `storage_units.id` NULL
- `planned_qty` NUMERIC(18,3) NOT NULL
- `confirmed_qty` NUMERIC(18,3) NOT NULL DEFAULT 0
- `uom` VARCHAR(32) NOT NULL
- `assigned_to_user_id` UUID FK -> `users.id` NULL
- `priority` VARCHAR(16) NOT NULL DEFAULT 'MEDIUM'
- `due_at` TIMESTAMP WITH TIME ZONE NULL
- `confirmed_at` TIMESTAMP WITH TIME ZONE NULL
- `confirmed_by_user_id` UUID FK -> `users.id` NULL
- `exception_code` VARCHAR(32) NULL
- `exception_note` TEXT NULL
- `created_at`, `updated_at`

Recommended `task_type` values:

- `PRINT_LABEL`
- `REPRINT_LABEL`
- `PUTAWAY`
- `PICK`
- `BIN_TRANSFER`
- `PLANT_TRANSFER`
- `RETURN_PICK`
- `RETURN_PUTAWAY`
- `PHYSICAL_COUNT`
- `PHYSICAL_VERIFY`

### `warehouse_task_scans`
Audit each scan event.

Fields:

- `id` UUID PK
- `task_id` UUID FK -> `warehouse_tasks.id`
- `scan_type` VARCHAR(32) NOT NULL
- `scan_value` VARCHAR(255) NOT NULL
- `is_valid` BOOLEAN NOT NULL
- `message` TEXT NULL
- `scanned_at` TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
- `scanned_by_user_id` UUID FK -> `users.id`

Examples of `scan_type`:

- `SU`
- `BIN`
- `MATERIAL`
- `QR`
- `DOCUMENT`

---

## 3.5 Print / label tables

Print and reprint are distinct enough to justify dedicated metadata.

### `warehouse_labels`

Fields:

- `id` UUID PK
- `label_no` VARCHAR(64) UNIQUE NOT NULL
- `document_id` UUID FK -> `warehouse_documents.id`
- `document_item_id` UUID FK -> `warehouse_document_items.id`
- `storage_unit_id` UUID FK -> `storage_units.id` NULL
- `material_id` UUID FK -> `materials.id`
- `batch_id` UUID FK -> `material_batches.id` NULL
- `quantity` NUMERIC(18,3) NOT NULL
- `uom` VARCHAR(32) NOT NULL
- `print_count` INTEGER NOT NULL DEFAULT 0
- `last_printed_at` TIMESTAMP WITH TIME ZONE NULL
- `last_printed_by_user_id` UUID FK -> `users.id` NULL
- `last_reprint_reason` TEXT NULL
- `status` VARCHAR(32) NOT NULL DEFAULT 'ACTIVE'
- `qr_payload` JSONB NULL
- `created_at`, `updated_at`

This directly supports fields like `LabelCount`, `PrintDone`, `ReprintDone`, `ReprintReason`, `PrintSUNo`.

---

## 3.6 Physical inventory tables

### `physical_inventory_documents`

Fields:

- `id` UUID PK
- `pi_no` VARCHAR(64) UNIQUE NOT NULL
- `plant_id` INTEGER FK -> `org_units.id`
- `warehouse_id` UUID FK -> `warehouses.id`
- `status` VARCHAR(32) NOT NULL
- `freeze_book_qty` BOOLEAN NOT NULL DEFAULT true
- `count_due_date` DATE NULL
- `created_by_user_id` UUID FK -> `users.id`
- `verified_by_user_id` UUID FK -> `users.id` NULL
- `created_at`, `updated_at`

### `physical_inventory_items`

Fields:

- `id` UUID PK
- `document_id` UUID FK -> `physical_inventory_documents.id`
- `bin_id` UUID FK -> `bins.id`
- `material_id` UUID FK -> `materials.id`
- `batch_id` UUID FK -> `material_batches.id` NULL
- `storage_unit_id` UUID FK -> `storage_units.id` NULL
- `book_qty` NUMERIC(18,3) NOT NULL
- `counted_qty` NUMERIC(18,3) NULL
- `variance_qty` NUMERIC(18,3) NULL
- `uom` VARCHAR(32) NOT NULL
- `count_status` VARCHAR(32) NOT NULL
- `counted_by_user_id` UUID FK -> `users.id` NULL
- `counted_at` TIMESTAMP WITH TIME ZONE NULL
- `verified_by_user_id` UUID FK -> `users.id` NULL
- `verified_at` TIMESTAMP WITH TIME ZONE NULL
- `remarks` TEXT NULL

This matches the physical inventory workflow implied by the reference project.

---

## 4. API design

All APIs should sit under a warehouse namespace, e.g.:

- `/api/v1/warehouse/*`

## 4.1 Master data APIs

### Warehouses / locations / types / bins

These align with the already-created master tables.

- `GET /api/v1/warehouse/warehouses`
- `POST /api/v1/warehouse/warehouses`
- `GET /api/v1/warehouse/warehouses/{warehouse_id}`
- `PATCH /api/v1/warehouse/warehouses/{warehouse_id}`
- `POST /api/v1/warehouse/warehouses/{warehouse_id}/activate`
- `POST /api/v1/warehouse/warehouses/{warehouse_id}/deactivate`

- `GET /api/v1/warehouse/storage-locations`
- `POST /api/v1/warehouse/storage-locations`
- `PATCH /api/v1/warehouse/storage-locations/{id}`

- `GET /api/v1/warehouse/storage-types`
- `POST /api/v1/warehouse/storage-types`
- `PATCH /api/v1/warehouse/storage-types/{id}`

- `GET /api/v1/warehouse/bins`
- `POST /api/v1/warehouse/bins`
- `PATCH /api/v1/warehouse/bins/{id}`
- `GET /api/v1/warehouse/bins/empty`

Suggested filters:

- `plant_id`
- `warehouse_id`
- `storage_location_id`
- `storage_type_id`
- `is_active`
- `q`

### Materials / batches / storage units

- `GET /api/v1/warehouse/materials`
- `POST /api/v1/warehouse/materials`
- `GET /api/v1/warehouse/materials/{id}`
- `PATCH /api/v1/warehouse/materials/{id}`

- `GET /api/v1/warehouse/material-batches`
- `POST /api/v1/warehouse/material-batches`

- `GET /api/v1/warehouse/storage-units`
- `POST /api/v1/warehouse/storage-units`
- `GET /api/v1/warehouse/storage-units/{id}`
- `GET /api/v1/warehouse/storage-units/by-su/{su_no}`
- `PATCH /api/v1/warehouse/storage-units/{id}`

---

## 4.2 Inventory inquiry APIs

### Stock inquiry

The JSON repeatedly exposes nested `items` with available stock by material/batch/SU/bin.

- `GET /api/v1/warehouse/inventory/quants`
- `GET /api/v1/warehouse/inventory/quants/{id}`
- `GET /api/v1/warehouse/inventory/stock-summary`

Key filters:

- `plant_id`
- `warehouse_id`
- `storage_location_id`
- `storage_type_id`
- `bin_id`
- `material_code`
- `batch_code`
- `su_no`
- `supplier_code`

### Empty bins

- `GET /api/v1/warehouse/inventory/empty-bins`

This should return bins with no active positive `inventory_quant` rows.

---

## 4.3 Goods receipt / label print APIs

### Goods receipt document APIs

- `GET /api/v1/warehouse/goods-receipts`
- `POST /api/v1/warehouse/goods-receipts`
- `GET /api/v1/warehouse/goods-receipts/{id}`
- `GET /api/v1/warehouse/goods-receipts/{id}/items`

### Print / reprint APIs

- `GET /api/v1/warehouse/labels/pending-print`
- `POST /api/v1/warehouse/labels/print`
- `POST /api/v1/warehouse/labels/reprint`
- `GET /api/v1/warehouse/labels/{label_no}`
- `GET /api/v1/warehouse/labels`

#### `POST /labels/print` request

```json
{
  "document_id": "uuid",
  "item_ids": ["uuid"],
  "copies": 1,
  "printer_name": "ZEBRA-01"
}
```

#### Response

```json
{
  "printed": [
    {
      "label_no": "LBL-20260616-0001",
      "su_no": "410000000101",
      "print_count": 1
    }
  ]
}
```

#### `POST /labels/reprint` request

```json
{
  "label_no": "LBL-20260616-0001",
  "reason": "Damaged label",
  "copies": 1
}
```

---

## 4.4 Put away APIs

### Pending put-away work

- `GET /api/v1/warehouse/putaway/pending`
- `POST /api/v1/warehouse/putaway/tasks`
- `POST /api/v1/warehouse/putaway/tasks/{task_id}/scan-su`
- `POST /api/v1/warehouse/putaway/tasks/{task_id}/scan-bin`
- `POST /api/v1/warehouse/putaway/tasks/{task_id}/confirm`

#### `POST /confirm` request

```json
{
  "destination_bin_id": "uuid",
  "storage_unit_id": "uuid",
  "confirmed_qty": 4.0
}
```

Effect:

- create `inventory_transactions`
- update `inventory_quant`
- update `storage_units.current_bin_id`
- close the put-away task/item if fully processed

---

## 4.5 Issue APIs

The legacy app has both `IssueOrder` and `IAR`.
The target backend should support both with a common issue engine and different reference types.

### Demand documents

- `GET /api/v1/warehouse/issues/orders`
- `POST /api/v1/warehouse/issues/orders`
- `GET /api/v1/warehouse/issues/reservations`
- `POST /api/v1/warehouse/issues/reservations`

### Pick candidate APIs

- `GET /api/v1/warehouse/issues/{document_id}/candidates`

This should return candidate quants by:

- material
- batch
- bin
- SU
- available quantity
- inventory date

### Task execution APIs

- `POST /api/v1/warehouse/issues/{document_id}/tasks`
- `POST /api/v1/warehouse/tasks/{task_id}/scan-su`
- `POST /api/v1/warehouse/tasks/{task_id}/scan-bin`
- `POST /api/v1/warehouse/tasks/{task_id}/confirm-pick`

#### Confirm pick request

```json
{
  "lines": [
    {
      "document_item_id": "uuid",
      "storage_unit_id": "uuid",
      "bin_id": "uuid",
      "confirmed_qty": 2.0
    }
  ]
}
```

This covers both issue-against-order and issue-against-reservation.

---

## 4.6 Return APIs

### Return against order / reservation

- `GET /api/v1/warehouse/returns/orders`
- `POST /api/v1/warehouse/returns/orders`
- `GET /api/v1/warehouse/returns/reservations`
- `POST /api/v1/warehouse/returns/reservations`
- `POST /api/v1/warehouse/returns/{document_id}/confirm`

### Supplier return

- `GET /api/v1/warehouse/supplier-returns`
- `POST /api/v1/warehouse/supplier-returns`
- `GET /api/v1/warehouse/supplier-returns/{id}`
- `POST /api/v1/warehouse/supplier-returns/{id}/pick`
- `POST /api/v1/warehouse/supplier-returns/{id}/dispatch`

This aligns to `supplierReturn.json` and movement type `161` style flows.

---

## 4.7 Transfer APIs

### Bin-to-bin transfer

- `POST /api/v1/warehouse/transfers/bin-to-bin`
- `GET /api/v1/warehouse/transfers/bin-to-bin/{id}`
- `POST /api/v1/warehouse/transfers/bin-to-bin/{id}/confirm`

Request:

```json
{
  "warehouse_id": "uuid",
  "material_id": "uuid",
  "batch_id": "uuid",
  "storage_unit_id": "uuid",
  "from_bin_id": "uuid",
  "to_bin_id": "uuid",
  "quantity": 1.0
}
```

### Plant-to-plant transfer

- `POST /api/v1/warehouse/transfers/plant-to-plant`
- `GET /api/v1/warehouse/transfers/plant-to-plant/{id}`
- `POST /api/v1/warehouse/transfers/plant-to-plant/{id}/dispatch`
- `POST /api/v1/warehouse/transfers/plant-to-plant/{id}/receive`

This maps to `plantToPlant.json` and the `Menu.controller.js` route.

---

## 4.8 Physical inventory APIs

- `GET /api/v1/warehouse/physical-inventory/documents`
- `POST /api/v1/warehouse/physical-inventory/documents`
- `GET /api/v1/warehouse/physical-inventory/documents/{id}`
- `GET /api/v1/warehouse/physical-inventory/documents/{id}/items`
- `POST /api/v1/warehouse/physical-inventory/documents/{id}/generate-items`
- `POST /api/v1/warehouse/physical-inventory/items/{item_id}/count`
- `POST /api/v1/warehouse/physical-inventory/items/{item_id}/verify`
- `POST /api/v1/warehouse/physical-inventory/documents/{id}/post-differences`

Count request:

```json
{
  "counted_qty": 98.0,
  "remarks": "2 damaged units"
}
```

---

## 4.9 Generic task and scan APIs

Because the UI is heavily scan-oriented, expose generic scan endpoints too.

- `GET /api/v1/warehouse/tasks`
- `GET /api/v1/warehouse/tasks/{task_id}`
- `POST /api/v1/warehouse/tasks/{task_id}/scan`
- `POST /api/v1/warehouse/tasks/{task_id}/confirm`
- `POST /api/v1/warehouse/tasks/{task_id}/cancel`

Generic scan request:

```json
{
  "scan_type": "SU",
  "scan_value": "410000000101"
}
```

Response:

```json
{
  "valid": true,
  "matched_entity": {
    "type": "storage_unit",
    "id": "uuid",
    "su_no": "410000000101"
  },
  "message": "Storage unit validated"
}
```

---

## 5. How the legacy JSON maps into the target schema

## 5.1 `Print.json` / `Reprint.json`

### Legacy meaning

- `GRItemsSet` = goods receipt lines
- `SUTOSet` = related storage unit / transfer execution details

### Target mapping

- header -> `warehouse_documents(document_type='GOODS_RECEIPT')`
- GR line -> `warehouse_document_items`
- printed label -> `warehouse_labels`
- SU state -> `storage_units`
- stock -> `inventory_quant`
- execution history -> `warehouse_tasks` + `inventory_transactions`

---

## 5.2 `PutAway.json`

### Legacy meaning

Goods receipt items and storage units waiting to be placed into actual storage bins.

### Target mapping

- source GR -> `warehouse_documents`
- pending putaway line -> `warehouse_document_items`
- execution -> `warehouse_tasks(task_type='PUTAWAY')`
- confirmation -> `inventory_transactions` + `inventory_quant`

---

## 5.3 `IssueOrder.json` and `IAR.json`

### Legacy meaning

Demand lines with nested candidate stock records.

### Target mapping

- issue document header -> `warehouse_documents`
- issue line -> `warehouse_document_items`
- candidate stock -> query from `inventory_quant`
- execution -> `warehouse_tasks(task_type='PICK')`
- posting -> `inventory_transactions`

---

## 5.4 `ReturnOrder.json`, `RAR.json`, `supplierReturn.json`

### Target mapping

- return header -> `warehouse_documents`
- return line -> `warehouse_document_items`
- pick/dispatch task -> `warehouse_tasks`
- stock changes -> `inventory_transactions` and `inventory_quant`

---

## 5.5 `plantToPlant.json`

### Target mapping

- transfer header -> `warehouse_documents(document_type='PLANT_TRANSFER')`
- transfer line -> `warehouse_document_items`
- dispatch/receipt tasks -> `warehouse_tasks`
- in-transit stock can be represented by:
  - a dedicated `stock_category='IN_TRANSIT'`, or
  - a transit warehouse/bin pattern

Recommendation: use `stock_category='IN_TRANSIT'` to avoid fake location masters.

---

## 5.6 `EmptyBins.json`

### Target mapping

This should not be stored as a standalone transactional entity.
It is a query/view over:

- `bins`
- left join `inventory_quant`
- optional exclusion of blocked/inactive bins

---

## 6. FastAPI module recommendation

Create a dedicated backend module tree:

```text
backend/modules/warehouse/
  __init__.py
  models.py
  schema.py
  service.py
  router.py
  enums.py
  queries.py
```

Optional split for maintainability:

```text
backend/modules/warehouse/
  masters/
  inventory/
  documents/
  tasks/
  physical_inventory/
```

Recommended first version:

- keep one `warehouse` module
- group code internally by section
- split later if file size becomes large

---

## 7. Recommended Pydantic / schema objects

## 7.1 Common response DTOs

### `WarehouseStockCandidate`

```json
{
  "quant_id": "uuid",
  "material_code": "1000000001",
  "material_name": "Raw Material Normal",
  "batch_code": "IND-SPARE",
  "su_no": "410000000001",
  "bin_code": "001-01-01",
  "storage_type_code": "GRO",
  "storage_location_code": "FE07",
  "available_qty": 2.0,
  "uom": "EA",
  "inventory_date": "2025-04-25"
}
```

### `WarehouseTaskConfirmLine`

```json
{
  "document_item_id": "uuid",
  "storage_unit_id": "uuid",
  "bin_id": "uuid",
  "confirmed_qty": 1.0
}
```

---

## 8. RBAC permissions recommendation

The backend already uses `MODULE_CONFIG`.
Add operational warehouse permissions distinct from master maintenance.

Recommended new modules/tabs:

### `warehouse_ops`

Tabs:

- `goods_receipt`: `view`, `create`, `print`, `reprint`
- `putaway`: `view`, `create`, `assign`, `confirm`
- `issue`: `view`, `create`, `assign`, `confirm`
- `returns`: `view`, `create`, `assign`, `confirm`
- `transfers`: `view`, `create`, `assign`, `confirm`
- `physical_inventory`: `view`, `create`, `count`, `verify`, `post`
- `inventory`: `view`, `adjust`, `export`

This avoids overloading warehouse master permissions with execution permissions.

---

## 9. Implementation priority

## Phase 1: foundation

1. Add SQLAlchemy models for:
   - `materials`
   - `material_batches`
   - `suppliers`
   - `storage_units`
   - `movement_types`
   - `inventory_quant`
   - `inventory_transactions`
   - `warehouse_documents`
   - `warehouse_document_items`
   - `warehouse_tasks`
   - `warehouse_task_scans`
   - `warehouse_labels`
   - `physical_inventory_documents`
   - `physical_inventory_items`
2. Register them in `backend/db/models/__init__.py`
3. Add Alembic migration

## Phase 2: master and inquiry APIs

1. Materials API
2. Storage units API
3. Inventory inquiry API
4. Empty bin API

## Phase 3: execution APIs

1. Print / reprint
2. Put away
3. Issue
4. Returns
5. Bin-to-bin / plant-to-plant

## Phase 4: physical inventory

1. PI document creation
2. Count capture
3. Verification
4. Variance posting

---

## 10. Important design decisions

### Do not mirror nested JSON as database tables

The SAPUI5 JSON embeds arrays like `items`, `bins`, `SUTOSet`, `GRItemsSet` for screen convenience.
That is a UI transport shape, not a clean backend relational model.

### Use normalized stock + document + task architecture

This is the cleanest mapping because it supports:

- all identified warehouse flows
- auditability
- future mobile execution
- reporting
- approval integration if needed later

### Preserve SAP/reference fields in `meta_json` where needed

Some legacy fields are business-useful but not worth first-class columns in v1.
Store them in `warehouse_document_items.meta_json` or `warehouse_documents.remarks/meta_json`.

---

## 11. Final recommended entity list

### Core master

- `warehouses` (already present)
- `storage_locations` (already present)
- `storage_types` (already present)
- `bins` (already present)
- `materials`
- `material_batches`
- `suppliers`
- `storage_units`
- `movement_types`

### Operational

- `inventory_quant`
- `inventory_transactions`
- `warehouse_documents`
- `warehouse_document_items`
- `warehouse_tasks`
- `warehouse_task_scans`
- `warehouse_labels`
- `physical_inventory_documents`
- `physical_inventory_items`

This model is sufficient to support the business intent represented in the legacy JSON/controller reference.

---

## 12. Next implementation recommendation

The best next practical step is:

1. create `backend/modules/warehouse/`
2. add SQLAlchemy models for the above tables
3. create one Alembic migration
4. expose these first APIs:
   - `GET /api/v1/warehouse/inventory/quants`
   - `GET /api/v1/warehouse/inventory/empty-bins`
   - `GET /api/v1/warehouse/storage-units/by-su/{su_no}`
   - `POST /api/v1/warehouse/putaway/tasks/{task_id}/confirm`
   - `POST /api/v1/warehouse/labels/print`

That gives the fastest path from legacy reference JSON to usable backend execution.
