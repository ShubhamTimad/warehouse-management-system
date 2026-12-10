# SAP & Normal Transfer API Test Documentation

Comprehensive API test guide covering **SAP OAuth2 Transfer Order Integration**, **Normal Transfer Orders (`/warehouse/transfer-orders`)**, and **Legacy Direct Transfer Documents (`/warehouse/transfers`)**.

- **Direct API Base URL:** `http://127.0.0.1:9006`
- **Frontend Proxy Base URL:** `http://127.0.0.1:9006/api`
- **Default List Pagination:** All paginated `GET` list endpoints default to `limit=20` and expose `X-Total-Count`, `X-Page`, `X-Page-Size` headers (`skip`, `offset`, `limit`, `page`, `page_size` query params supported where enabled).

---

## 1. Prerequisites & Authentication

### 1.1 SAP M2M OAuth 2.0 Bearer Token
Registered M2M clients (`core/oauth2_m2m.py`):
- `client_id`: `sap_client_s4h` | `client_secret`: `sap_secret_998877` (overridable via `SAP_CLIENT_SECRET`)
- `client_id`: `sap_cpi_middleware` | `client_secret`: `sap_cpi_secret_12345` (overridable via `SAP_CPI_CLIENT_SECRET`)

Available transfer/stock scopes on both clients:
- `warehouse.transfers.create`, `warehouse.transfers.read`
- `warehouse.orders.create`, `warehouse.orders.read`
- `warehouse.goods_receipt.create`, `warehouse.inventory.read`, `warehouse.stock.read`, `warehouse.stock.sync`

**Request Token:**
`POST /warehouse/oauth/token` (alias: `POST /oauth/token`)

```bash
curl -s -X POST http://127.0.0.1:9006/warehouse/oauth/token \
  -H "Content-Type: application/json" \
  -d '{
    "grant_type": "client_credentials",
    "client_id": "sap_client_s4h",
    "client_secret": "sap_secret_998877",
    "scope": "warehouse.transfers.create warehouse.inventory.read warehouse.stock.read"
  }'
```

Expected `200 OK`:
```json
{
  "access_token": "<JWT>",
  "token_type": "Bearer",
  "expires_in": 3600,
  "scope": "warehouse.transfers.create warehouse.inventory.read warehouse.stock.read"
}
```

### 1.2 Normal WMS User Bearer Token
Used by UI/Mobile `/warehouse/transfer-orders/*` and `/warehouse/transfers/*` APIs:
```bash
curl -s -X POST http://127.0.0.1:9006/login \
  -H "Content-Type: application/json" \
  -d '{"username": "<USER>", "password": "<PASSWORD>"}'
```
Required permissions:
- `warehouse_ops.tasks.view` — read options, source stock, transfer orders, direct transfer lists
- `warehouse_ops.tasks.scan` — create/edit/delete scans and destination scans on transfer orders
- `warehouse_ops.tasks.confirm` — create/edit/release/confirm/dispatch/receive/cancel transfer orders & direct transfers

---

## 2. Part A — SAP Transfer Order Integration API

### 2.1 Create Transfer Order from SAP
- **Primary Route:** `POST /warehouse/integration/sap/transfer-order`
- **Aliases:** `POST /integration/sap/transfer-order`, `POST /warehouse/integration/sap/transfer-orders`, `POST /integration/sap/transfer-orders`
- **Auth:** Bearer token with `warehouse.transfers.create` OR `warehouse.orders.create` scope
- **Success Status:** `201 Created` (`OrderPublic` JSON with `transaction_id` and `transaction_code`)

#### Field Mapping (`SAPTransferOrderPayload`)

| SAP Field | English Aliases | Required | Notes / Supported Values |
|---|---|---|---|
| `TANUM` | `external_reference_no`, `sap_order_no`, `order_no`, `EBELN`, `reference_no` | No | Stored as `external_reference_no` & inbound `business_reference` |
| `TRANSFER_TYPE` | `transfer_type`, `BWART`, `movement_type` | No (default `BIN`) | `BIN` (`BIN_TO_BIN`, `321`, `999`), `STORAGE_LOCATION` (`SLOC`, `SLOC_TO_SLOC`, `SL_TO_SL`, `311`), `WAREHOUSE` (`WH`, `WH_TO_WH`, `WAREHOUSE_TO_WAREHOUSE`, `313`), `PLANT` (`PLANT_TO_PLANT`, `PL_TO_PL`, `301`, `303`, `351`) |
| `LGNUM` | `source_warehouse_code`, `from_warehouse`, `warehouse_code`, `warehouse` | Conditional | Required unless `WERKS` is provided |
| `WERKS` | `source_plant_code`, `plant_code`, `plant` | Conditional | Fallback if `LGNUM` is omitted (picks first active warehouse in plant) |
| `DEST_LGNUM` | `NLGNUM`, `destination_warehouse_code`, `to_warehouse_code`, `destination_warehouse` | Conditional | Required for `WAREHOUSE`; optional/ignored for `PLANT` when `UMWRK` is set; auto-matched for `BIN`/`STORAGE_LOCATION` |
| `UMWRK` | `RESWK`, `destination_plant_code`, `to_plant_code`, `destination_plant` | Conditional | Required for `PLANT` transfers when `DEST_LGNUM` is omitted |
| `LGORT` | `VLORT`, `source_storage_location_code`, `from_sloc`, `source_sloc`, `storage_location_code` | Conditional | Required for `BIN` and `STORAGE_LOCATION`; optional filter for `WAREHOUSE` and `PLANT` |
| `UMLGO` | `NLORT`, `destination_storage_location_code`, `to_sloc`, `destination_sloc` | Conditional | Required for `STORAGE_LOCATION` (must differ from `LGORT`); optional for `WAREHOUSE`; omitted for `PLANT` |
| `AUTO_RELEASE` | `auto_release`, `release` | No (default `true`) | `true` → created in `RELEASED` status; `false` → created in `DRAFT` status |
| `BKTXT` | `KTEXT`, `remarks`, `header_text`, `note` | No | Free-text remarks |
| `ITEMS` | `items`, `line_items` | Yes (1–200 items) | Line items array |

#### Line Item Mapping (`SAPTransferOrderItem`)

| SAP Field | English Aliases | Required | Notes |
|---|---|---|---|
| `MATNR` | `material_code`, `material_sku`, `sku` | Yes | Active material code |
| `MENGE` | `VERME`, `VEMNG`, `quantity`, `qty` | Yes (`> 0`) | Decimal up to 3 decimal places; whole number for serial-managed |
| `MEINS` | `ALTME`, `uom`, `unit`, `base_uom` | No | Must match material `base_uom`; defaults to material `base_uom` if omitted |
| `VLPLA` | `LGPLA`, `source_bin_code`, `from_bin_code`, `bin_code`, `source_bin` | No | Source bin code in source warehouse/SLoc (stock validated on plan) |
| `NLPLA` | `DEST_LGPLA`, `destination_bin_code`, `to_bin_code`, `destination_bin` | No | Planned destination bin code (optional; validated against destination WH/SLoc) |

#### SAP Test Cases

**Test SAP-01: Plant-to-Plant Transfer (Destination Plant only, no Destination WH/SLoc)**
```bash
curl -i -X POST http://127.0.0.1:9006/warehouse/integration/sap/transfer-order \
  -H "Authorization: Bearer $SAP_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "TANUM": "4000001234",
    "TRANSFER_TYPE": "PLANT",
    "LGNUM": "P01-WH01",
    "UMWRK": "ENP-P02",
    "LGORT": "ENP-SL01",
    "AUTO_RELEASE": true,
    "BKTXT": "Inter-plant STO transfer",
    "ITEMS": [
      {
        "MATNR": "EP1011",
        "MENGE": 5,
        "MEINS": "NOS",
        "VLPLA": "BIN_01"
      }
    ]
  }'
```
Expected checks:
- Status `201 Created`
- `status == "RELEASED"`, `transfer_type == "PLANT"`
- `destination_plant_code == "ENP-P02"`, `destination_warehouse_code == null`, `destination_storage_location_code == null`
- `external_reference_no == "4000001234"`, non-null `order_no` (`TRO-...`) and `transaction_code` (`INB-...`)

**Test SAP-02: Bin-to-Bin Transfer using SAP movement `321` (`AUTO_RELEASE: false` Draft)**
```bash
curl -i -X POST http://127.0.0.1:9006/warehouse/integration/sap/transfer-order \
  -H "Authorization: Bearer $SAP_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "TANUM": "TO-BIN-0001",
    "BWART": "321",
    "LGNUM": "P01-WH01",
    "LGORT": "ENP-SL01",
    "AUTO_RELEASE": false,
    "ITEMS": [
      {
        "MATNR": "EP1011",
        "MENGE": 2,
        "VLPLA": "BIN_01"
      }
    ]
  }'
```
Expected checks: `201 Created`, `status == "DRAFT"`, `transfer_type == "BIN"`, `destination_warehouse_code == "P01-WH01"`, `destination_storage_location_code == "ENP-SL01"`, `MEINS` auto-resolved to material `base_uom`.

**Test SAP-03: SL-to-SL Transfer (`BWART: "311"`)**
```json
{
  "TANUM": "TO-SLOC-0001",
  "BWART": "311",
  "LGNUM": "P01-WH01",
  "LGORT": "ENP-SL01",
  "UMLGO": "ENP-SL02",
  "ITEMS": [{ "MATNR": "EP1011", "MENGE": 3, "VLPLA": "BIN_01" }]
}
```
Expected checks: `201 Created`, `transfer_type == "STORAGE_LOCATION"`, `status == "RELEASED"`.

**Test SAP-04: WH-to-WH Transfer (English Keys)**
```json
{
  "external_reference_no": "TO-WH-0001",
  "transfer_type": "WH_TO_WH",
  "source_warehouse_code": "P01-WH01",
  "destination_warehouse_code": "P01-WH02",
  "source_storage_location_code": "ENP-SL01",
  "destination_storage_location_code": "ENP-SL02",
  "remarks": "Same-plant WH transfer",
  "items": [
    { "material_code": "EP1011", "quantity": 4, "uom": "NOS", "source_bin_code": "BIN_01" }
  ]
}
```
Expected checks: `201 Created`, `transfer_type == "WAREHOUSE"`, `status == "RELEASED"`.

**Test SAP-05: Negative / Security Cases**
| Case | Setup | Expected Response |
|---|---|---|
| Missing Bearer header | Call without `Authorization` | `401 Unauthorized` |
| Wrong scope token | Token with only `warehouse.stock.read` | `403 Forbidden` (`insufficient_scope`) |
| Missing/invalid plant or warehouse | Unknown `UMWRK` or `LGNUM` | `400 Bad Request` + inbound log `FAILED` + `X-Transaction-ID` header |
| Same source and dest plant for `PLANT` | `WERKS` / `LGNUM` plant == `UMWRK` | `400 Bad Request` (`Plant transfer requires different plants`) |
| Unsupported `transfer_type` | `TRANSFER_TYPE: "INVALID"` | `400 Bad Request` |
| Insufficient stock in `VLPLA` | `MENGE` > available bin quant | `400 Bad Request` |
| Empty `ITEMS` or `MENGE <= 0` | `ITEMS: []` | `422 Unprocessable Entity` + `X-Transaction-ID` |

### 2.2 Verify SAP Logs & ERP Reconciliation
- `GET /warehouse/integration/inbound?limit=20` → verify `event_type="TRANSFER_ORDER"`, `status="PROCESSED"` / `"FAILED"`, `transaction_code`
- `GET /warehouse/integration/outbound?limit=20` → verify `event_type="TRANSFER_ORDER_CREATED"`
- `GET /warehouse/integration/sap/stock-movements?limit=20` → delta stock movement stream after transfer execution/dispatch
- `GET /warehouse/integration/sap/bin-stock?warehouse_code=P01-WH01&limit=20` → active quant balances

---

## 3. Part B — Normal Transfer Orders API (`/warehouse/transfer-orders`)

All endpoints below require user JWT (`Authorization: Bearer $USER_TOKEN`).

### 3.1 Reference Options & Stock Lookup
1. **Options (`GET /warehouse/transfer-orders/options`)**
   - Returns `{ "plants": [...], "warehouses": [...], "storage_locations": [...], "bins": [...] }`.
   - `plants`: `{ id, code, name }`; `warehouses`: `{ id, warehouse_code, warehouse_name, plant_id, can_source }`; `bins`: `{ bin_code, bin_name, storage_location_id, storage_location_code, warehouse_id }`.
2. **Stocked Bins & Materials (`GET /warehouse/transfer-orders/source-stock?warehouse_code=P01-WH01&storage_location_code=ENP-SL01`)**
   - Returns positive available stock grouped by bin/material/uom.
3. **Bins by Material (`GET /warehouse/transfer-orders/source-bins?warehouse_code=P01-WH01&material_code=EP1011`)**

### 3.2 End-to-End Lifecycle Test Cases

**Test TO-01: Create & Execute Bin-to-Bin Order**
1. Create Draft (`POST /warehouse/transfer-orders` → `200 OK`):
```json
{
  "transfer_type": "BIN",
  "source_warehouse_code": "P01-WH01",
  "destination_warehouse_code": "P01-WH01",
  "source_storage_location_code": "ENP-SL01",
  "destination_storage_location_code": "ENP-SL01",
  "remarks": "Bin replenishment",
  "items": [
    { "material_code": "EP1011", "quantity": "2", "uom": "NOS", "source_bin_code": "BIN_01", "destination_bin_code": "BIN_02" }
  ]
}
```
2. Optional Draft Edit (`PATCH /warehouse/transfer-orders/{order_id}` with full `OrderCreate` body).
3. Release (`POST /warehouse/transfer-orders/{order_id}/release` with empty body `{}`) → status becomes `RELEASED`.
4. Handheld / Mobile Scan (`POST /warehouse/transfer-orders/{order_id}/scan`):
   - `source_bin_code` and `destination_bin_code` can either be scanned by the handheld (validated against the order line's planned bins) **or omitted** when already selected during order creation (auto-resolved from the order line).
```json
{
  "request_id": "11111111-1111-4111-8111-111111111101",
  "order_item_id": "<ITEM_UUID>",
  "material_code": "EP1011",
  "quantity": "2",
  "source_bin_code": "BIN_01",
  "destination_bin_code": "BIN_02",
  "serial_numbers": []
}
```
   - Optional destination update before confirm: `PATCH /warehouse/transfer-orders/{order_id}/scans/{scan_id}/destination` with `{"destination_bin_code": "BIN_02"}`.
   - Optional scan removal before confirm: `DELETE /warehouse/transfer-orders/{order_id}/scans/{scan_id}`.
5. Handheld / Mobile Confirm (`POST /warehouse/transfer-orders/{order_id}/confirm`):
```json
{ "request_id": "11111111-1111-4111-8111-111111111102" }
```
   - Status becomes `COMPLETED`; `received_quantity == 2`, `remaining_quantity == 0`.

**Test TO-02: Create & Execute Plant-to-Plant Order (Destination Plant Only)**
1. Create (`POST /warehouse/transfer-orders`):
```json
{
  "transfer_type": "PLANT",
  "source_warehouse_code": "P01-WH01",
  "destination_plant_code": "ENP-P02",
  "destination_warehouse_code": null,
  "source_storage_location_code": "ENP-SL01",
  "destination_storage_location_code": null,
  "remarks": "Send to Plant 02",
  "items": [
    { "material_code": "EP1011", "quantity": "3", "uom": "NOS", "source_bin_code": "BIN_01" }
  ]
}
```
2. Release (`POST /warehouse/transfer-orders/{order_id}/release`).
3. Source Scan (`POST /warehouse/transfer-orders/{order_id}/scan` — `destination_bin_code` omitted or `null`):
```json
{
  "request_id": "22222222-2222-4222-8222-222222222201",
  "order_item_id": "<ITEM_UUID>",
  "material_code": "EP1011",
  "quantity": "3",
  "source_bin_code": "BIN_01",
  "serial_numbers": []
}
```
4. Dispatch at Source (`POST /warehouse/transfer-orders/{order_id}/dispatch`):
```json
{ "request_id": "22222222-2222-4222-8222-222222222202" }
```
   - Order status becomes `IN_TRANSIT`; scan `state == "IN_TRANSIT"`; source quant decreases by `3`.
5. Receive at Destination Plant (`POST /warehouse/transfer-orders/{order_id}/receive` as destination-plant operator):
```json
{
  "request_id": "22222222-2222-4222-8222-222222222203",
  "scan_id": "<SCAN_UUID>",
  "destination_bin_code": "<ANY_ACTIVE_BIN_IN_ENP_P02>"
}
```
   - Any active bin in **any** active warehouse of `ENP-P02` succeeds; bin in a different plant fails with `409 Conflict`.
   - Status becomes `COMPLETED`; destination quant increases by `3`.

**Test TO-03: List, Get Detail & Cancel Remaining**
- `GET /warehouse/transfer-orders?transfer_type=PLANT&status=RELEASED&limit=20&offset=0`
- `GET /warehouse/transfer-orders/{order_id}`
- `POST /warehouse/transfer-orders/{order_id}/cancel` (must fail with `409` if any scan is `IN_TRANSIT`)

---

## 4. Part C — Direct Transfer Document APIs (`/warehouse/transfers`)

Legacy / immediate transfer endpoints alongside Transfer Orders:

### 4.1 Bin-to-Bin Direct Transfers
| Method | Endpoint | Body / Notes |
|---|---|---|
| `GET` | `/warehouse/transfers/bin-to-bin?limit=20` | Paginated list (supports `skip`, `offset`, `limit`, `page`, `page_size`, filters) |
| `GET` | `/warehouse/transfers/bin-to-bin/{document_id}` | Document detail |
| `GET` | `/warehouse/transfers/bin-to-bin/{document_id}/items` | Document line items |
| `POST` | `/warehouse/transfers/bin-to-bin/execute` | Immediate single-item move (`BinTransferExecuteRequest`) |
| `POST` | `/warehouse/transfers/bin-to-bin/batch-execute` | Immediate multi-item move (`BinTransferBatchExecuteRequest`) |
| `POST` | `/warehouse/transfers/bin-to-bin` | Create 2-step bin transfer doc (`201 Created`, `BinTransferCreateRequest`) |
| `POST` | `/warehouse/transfers/bin-to-bin/{document_id}/confirm` | Confirm 2-step bin transfer doc (`BinTransferConfirmRequest`) |

**Sample Execute (`POST /warehouse/transfers/bin-to-bin/execute`):**
```json
{
  "from_bin_code": "BIN_01",
  "to_bin_code": "BIN_02",
  "material_code": "EP1011",
  "quantity": "1",
  "uom": "NOS",
  "movement_code": "WMSD-311",
  "remarks": "Direct bin move"
}
```

### 4.2 Storage Location-to-Storage Location Direct Transfers
| Method | Endpoint | Notes |
|---|---|---|
| `GET` | `/warehouse/transfers/storage-location-to-storage-location?limit=20` | Paginated list |
| `GET` | `/warehouse/transfers/storage-location-to-storage-location/{document_id}` | Document detail |
| `GET` | `/warehouse/transfers/storage-location-to-storage-location/{document_id}/items` | Line items |
| `POST` | `/warehouse/transfers/storage-location-to-storage-location` | `201 Created` (`StorageLocationTransferCreateRequest`) |
| `POST` | `/warehouse/transfers/storage-location-to-storage-location/{document_id}/confirm` | `StorageLocationTransferConfirmRequest` |

### 4.3 Plant-to-Plant / WH-to-WH Direct Transfers
| Method | Endpoint | Notes |
|---|---|---|
| `GET` | `/warehouse/transfers/plant-to-plant?limit=20` | Paginated list |
| `GET` | `/warehouse/transfers/plant-to-plant/{document_id}` | Document detail |
| `GET` | `/warehouse/transfers/plant-to-plant/{document_id}/items` | Line items |
| `POST` | `/warehouse/transfers/plant-to-plant` | `201 Created` (`PlantTransferCreateRequest`: supports `destination_plant_code` or `destination_warehouse_code`; dispatches stock to in-transit) |
| `POST` | `/warehouse/transfers/plant-to-plant/{document_id}/confirm` | Receive in destination bin (`{"to_bin_code": "<DEST_BIN>"}`) |

---

## 5. Automated Test Verification

Run offline unit & API contract tests from `backend/tests/`:
```bash
cd warehouse-management-system/backend/tests
PYTHONPATH=.. ../../engin/bin/python -m pytest test_sap_integration.py test_transfer_orders_plant.py test_api_pagination.py -v
```
