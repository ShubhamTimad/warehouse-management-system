# Transfer orders: web planning and mobile execution

Implemented 7 December 2026. Migration: `073_transfer_orders`.

Web creates and releases orders for **BIN**, **STORAGE_LOCATION**, **WAREHOUSE**, and **PLANT** transfers. Mobile consumes the APIs below; no mobile screens or mobile client changes are included. Existing direct-transfer APIs remain available for compatibility. New web transfer pages use the order workflow.

API base: `/warehouse/transfer-orders` (through the web proxy: `/api/warehouse/transfer-orders`). Authenticate with the existing bearer token. Mobile login uses the existing `client_type: "mobile"` gate.

## Endpoints and permissions

| Method | Path relative to base | Permission | Behavior |
|---|---|---|---|
| GET | `/options` | `warehouse_ops.tasks.view` | Active warehouse and storage location choices; `can_source` indicates source warehouse access |
| GET | `/source-stock` | `warehouse_ops.tasks.view` | Stocked bins and the materials inside them for a source warehouse/SLoc |
| GET | `/source-bins` | `warehouse_ops.tasks.view` | Stocked source bins for a selected material/warehouse/SLoc |
| POST | `` | `warehouse_ops.tasks.confirm` | Create stock-neutral draft |
| PATCH | `/{id}` | `warehouse_ops.tasks.confirm` | Replace draft plan; send the full create payload |
| POST | `/{id}/release` | `warehouse_ops.tasks.confirm` | Release draft for mobile execution; no stock reservation or movement |
| GET | `` | `warehouse_ops.tasks.view` | List accessible orders; filters `status`, `transfer_type`; `limit` 1–500 (default 20), `offset` ≥ 0 |
| GET | `/{id}` | `warehouse_ops.tasks.view` | Full plan, saved scans and quantities |
| POST | `/{id}/scan` | `warehouse_ops.tasks.scan` | Persist a validated source scan, material/serials and quantity |
| PATCH | `/{id}/scans/{scan_id}/destination` | `warehouse_ops.tasks.scan` | Save scanned destination bin on an unposted scan |
| DELETE | `/{id}/scans/{scan_id}` | `warehouse_ops.tasks.scan` | Remove an unposted scan; posted scans cannot be removed |
| POST | `/{id}/confirm` | `warehouse_ops.tasks.confirm` | Atomically execute all pending Bin/SLoc scans |
| POST | `/{id}/dispatch` | `warehouse_ops.tasks.confirm` | Atomically dispatch all pending Warehouse/Plant scans to in transit |
| POST | `/{id}/receive` | `warehouse_ops.tasks.confirm` | Receive one dispatched scan into its scanned destination bin |
| POST | `/{id}/cancel` | `warehouse_ops.tasks.confirm` | Cancel unexecuted remainder; receive in-transit scans first |

Viewing requires access to either endpoint warehouse. Planning, source scanning, confirmation, dispatch and cancellation require source warehouse access. Receipt requires destination warehouse access. Order execution reuses existing transfer service plant/warehouse checks. Destination operators do not need source warehouse access to receive.

## 1. Web creates and releases

`POST /warehouse/transfer-orders`

```json
{
  "transfer_type": "BIN",
  "source_warehouse_code": "WH01",
  "destination_warehouse_code": "WH01",
  "source_storage_location_code": "SL01",
  "destination_storage_location_code": "SL01",
  "remarks": "Replenishment",
  "items": [{"material_code": "MAT001", "quantity": "10", "uom": "EA", "source_bin_code": "BIN01"}]
}
```

The response contains generated `id`, `order_no`, status `DRAFT`, and an `id` for every item. Release using `POST /{id}/release` with no body. Editing is allowed only before release. The web form selects a stocked source bin per material line. Mobile scans must match that planned bin; destination bins and serials are captured during execution.

Type constraints:

| Type | Scope |
|---|---|
| BIN | Same warehouse and same storage location |
| STORAGE_LOCATION | Same warehouse, different storage locations |
| WAREHOUSE | Different warehouses in the same plant |
| PLANT | Different plants |

Source and destination storage locations are required for Bin/SLoc; optional for Warehouse/Plant. When supplied they constrain scanned bins. Materials must be active and quantities must use the material base UOM. Quantities are positive decimals with at most three decimal places. Serial-managed planned quantities must be whole numbers.

## 2. Mobile lists orders and scans

Load released and ongoing orders using list filters and fetch the selected order by ID. Resume from `scans` in that response.

`POST /{id}/scan`

```json
{
  "request_id": "00000000-0000-4000-8000-000000000001",
  "order_item_id": "11111111-1111-4111-8111-111111111111",
  "material_code": "MAT001",
  "quantity": "5",
  "source_bin_code": "BIN01",
  "destination_bin_code": "BIN02",
  "serial_numbers": []
}
```

`destination_bin_code` can be omitted and added later. Optional `quant_id`, `batch_code` and `su_no` identify stock precisely when a material spans multiple quants/batches/storage units. The existing `/warehouse/inventory/quants` and `/warehouse/serials` APIs provide stock and serial choices. Send decoded bin/material/serial codes; existing client QR parsing can decode printed QR payloads before calling these endpoints.

Serial-managed scans require `serial_numbers` with one unique serial per unit. Each serial must belong to the selected material, source bin and batch and be available. A serial cannot appear twice in the same order. Non-serial materials reject serial numbers. Scan quantities cannot exceed remaining order quantity or current stock; already-pending scans on that quant count against available quantity within the order.

No stock is reserved by planning or scanning. Another operation may consume it, so execution checks availability again. Orders for the same stock may both have pending scans; only executable quantities can post.

To scan the destination separately:

`PATCH /{id}/scans/{scan_id}/destination`

```json
{"destination_bin_code": "BIN02"}
```

## 3. Bin / Storage Location execution

`POST /{id}/confirm`

```json
{"request_id": "00000000-0000-4000-8000-000000000002"}
```

Every pending scan must have a valid destination bin. All pending scans post together or all roll back. Successfully executed scan rows become `COMPLETED`. Scan a smaller quantity to execute partially, then add further scans for the remaining quantity.

## 4. Warehouse / Plant dispatch and receipt

`POST /{id}/dispatch` with a new `request_id` moves pending scanned quantities out of the source and creates linked transfer documents. Scans become `IN_TRANSIT`. The receiving operator then scans a destination bin:

`POST /{id}/receive`

```json
{
  "request_id": "00000000-0000-4000-8000-000000000003",
  "scan_id": "22222222-2222-4222-8222-222222222222",
  "destination_bin_code": "DEST-BIN01"
}
```

Receipt credits the destination once and marks that scan `COMPLETED`. A receipt handles the whole dispatched scan quantity. Split dispatch into multiple scans when separate receipts are needed. Receipt works even when dispatch emptied the source quant. The actual receipt bin is authoritative and must satisfy the planned destination warehouse/SLoc.

## State and response quantities

`DRAFT → RELEASED → IN_PROGRESS → COMPLETED` for Bin/SLoc. Warehouse/Plant execution also uses `IN_TRANSIT` until dispatched quantities have been received. Partial completion returns to `IN_PROGRESS` when further quantity remains. Cancellation produces `CANCELLED` and preserves already-posted scans and their ledger/document links.

Each order line reports:

- `quantity`: planned quantity.
- `scanned_quantity`: pending, unposted scan quantity.
- `executed_quantity`: posted quantity, including in-transit quantities.
- `received_quantity`: completed quantity, including local Bin/SLoc movements.
- `remaining_quantity`: unexecuted quantity, including pending scans; excludes cancelled remainder.
- `cancelled_quantity`: unexecuted remainder cancelled on a cancelled order.

To calculate how much more can be scanned: `remaining_quantity - scanned_quantity`.

## Retries, locking and errors

Use a new UUID `request_id` for each scan/confirm/dispatch/receipt operation. Retry the exact same request ID and body after a network failure. Successful retries return current order state without posting twice. Reusing an ID with a different action/body returns `409`. Deleted scans retain their request ID history so a delayed retry cannot recreate them; use a new ID to scan again.

Successful `POST /{id}/scan`, `/confirm`, `/dispatch` and `/receive` responses contain all existing order fields plus the client-supplied `request_id` at the top level. Exact retries echo the original action UUID even if the order has since progressed. GET/list and planning responses keep the existing `OrderPublic` format without an action request ID. Clients generate and save the UUID with the original body before sending; a new action gets a new UUID, while a retry keeps both unchanged. Swagger has a different example UUID for each action; generate fresh UUIDs for new actions rather than copying resource IDs. No database migration is needed.

Order rows, affected warehouse rows, source stock and serial rows are locked during posting. Legacy service commits are flushed inside the outer transaction so stock and order progress commit together. A failure rolls the whole request back. Stock cache invalidation runs after successful posting. Stock-changing endpoints still validate current availability; scans do not guarantee later stock availability.

Typical errors: `401` unauthenticated, `403` permission/warehouse access denied, `404` missing entity, `409` order state/quantity/serial/bin/retry conflict, `422` malformed request. Legacy stock validation may return `400`.

## Verification

Run `python3 -m pytest tests/test_transfer_orders.py tests/test_transfer_request_ids.py tests/test_permissions.py -q` from the repository root. Tests use an isolated SQLite database and cover all four transfer types with normal and serial-managed stock, complete source depletion, partial quantities, duplicate requests, mismatched bins/quantities, warehouse access, atomic rollback, and the HTTP draft/release/scan/destination/confirm contract. PostgreSQL concurrency and live mobile-device behavior require deployment testing. Build web using `npm run build` from `frontend/`.

## Ready-to-use local test data

See the [TXT test guide for all 15 APIs](test-data/TRANSFER_ORDER_API_TEST_GUIDE.txt) and [Postman instructions](test-data/README.md). The package includes JSON bodies, all four transfer workflows, automatic order/item/scan ID capture, and an empty-token environment. Example material/bin codes must be checked against current stock in Setup. Preparing the package did not move stock; executing its positive scenarios does.

## Source bin selection while creating an order

Each web row starts with **Source Bin**, followed by **Material**, **Planned Quantity**, and read-only **UOM**. Choose a stocked bin in the selected source warehouse/SLoc, then select only from materials available inside that bin. Material options display available quantity and UOM. Changing the bin clears material and quantity; changing the source scope clears both bin and material.

The bin-first form loads `GET /warehouse/transfer-orders/source-stock?warehouse_code=P01-WH01&storage_location_code=ENP-SL02`. Each result contains `bin_code`, `storage_location_code`, `material_code`, `material_name`, `available_quantity`, and `uom`. Only positive stock for active bins/locations/materials is included, and source warehouse permission is required. The material-filtered `/source-bins` endpoint below remains available for API compatibility.

```text
GET http://127.0.0.1:9006/warehouse/transfer-orders/source-bins?warehouse_code=P01-WH01&storage_location_code=ENP-SL02&material_code=EP1011
```

Requires `warehouse_ops.tasks.view` and source warehouse access. The result is an array of `{ "bin_code": "BIN_05", "storage_location_code": "ENP-SL02", "available_quantity": "40.000", "uom": "UNIT" }` objects; quantities are live values, not this example. Bins without available stock are excluded.

Create/edit items now accept and return `source_bin_code`. Saving and releasing validate available stock for the planned material/bin, including the sum of duplicate material/bin lines. Mobile source scans must match a planned bin. Existing API orders and payloads without `source_bin_code` remain compatible and may select their source bin at execution. The web form requires the selection for new/edited orders. Availability is checked again on execution because planning does not reserve stock. No database migration is required: the field is stored in existing order JSON.


## Multiple source locations, bins, and materials

Only Warehouse-to-Warehouse and Plant-to-Plant transfers support multi-selection. These create and edit requests accept `source_storage_location_codes`, an optional array of source location codes in the source warehouse. Existing clients may keep using the singular `source_storage_location_code`. When both are supplied, the singular code must be included in the array. For multiple source locations, omit the singular field or send null.

Bin-to-Bin and Storage Location transfers retain single location/bin/material selectors and their existing route validation. They reject the new source location array.

For WH and Plant transfers, material entries are grouped into one line card per source bin. Use **Add Material in This Bin** for more materials inside the same card and **Add Bin** for a separate bin card. Each material retains its own quantity, UOM, stock limit, and delete action. The API continues receiving separate items; grouping changes only presentation. Orders support at most 200 material items and retain a single destination warehouse or plant.

The Bin-to-Bin create/edit UI uses one source-bin card with multiple material rows. Each row selects its destination bin within the chosen storage location and has an editable quantity and UOM. **Add Material in This Bin** adds a material; no Add Bin action is shown for this transfer type.
