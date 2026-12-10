# Transfer API tests — full localhost URLs

Base URL: **http://127.0.0.1:9006**. The implemented route is `/warehouse/transfer-orders`.

Import `transfer-orders.localhost.postman_collection.json` in Postman and set `web_token` and `mobile_token` in the supplied environment. This collection uses full URLs; `base_url` is not required. Run Setup, then each scenario in order. It captures order, item, and scan IDs automatically.

For manual tests, replace `{{..._order_id}}` with the create response `id`, `{{..._item_id}}` with `items[0].id`, and `{{..._scan_id}}` with the scan response `scans[0].id`. Replace request ID placeholders with a new UUID for each operation; retry the same operation using the same UUID and body. In Postman these are handled automatically.

Body type: **raw JSON**. Set `Content-Type: application/json` for requests with a body. Use `Authorization: Bearer <web_token>` for web requests and `Authorization: Bearer <mobile_token>` for mobile requests.

The four positive scenarios each move one unit of `EP1011` from `BIN_05`. These requests have not been run against live stock.

## 00 Setup — read only

### 01 Available warehouses and storage locations

**GET** `http://127.0.0.1:9006/warehouse/transfer-orders/options`

Authorization: `Bearer <web_token>`

Body: none.

Expected: **HTTP 200**.

### 02 Check EP1011 source stock and refresh quant ID

**GET** `http://127.0.0.1:9006/warehouse/inventory/quants?warehouse_code=P01-WH01&bin_code=BIN_05&material_code=EP1011&limit=500`

Authorization: `Bearer <web_token>`

Body: none.

Expected: **HTTP 200**.

## 01 BIN — BIN_03

### 01 Web — Create draft

**POST** `http://127.0.0.1:9006/warehouse/transfer-orders`

Authorization: `Bearer <web_token>`

```json
{
  "transfer_type": "BIN",
  "source_warehouse_code": "P01-WH01",
  "destination_warehouse_code": "P01-WH01",
  "source_storage_location_code": "ENP-SL02",
  "destination_storage_location_code": "ENP-SL02",
  "remarks": "API test \u2014 BIN \u2014 one unit",
  "items": [
    {
      "material_code": "EP1011",
      "quantity": "1",
      "uom": "UNIT"
    }
  ]
}
```

Expected: **HTTP 201** · `DRAFT`.

### 02 Web — Release to mobile

**POST** `http://127.0.0.1:9006/warehouse/transfer-orders/{{bin_order_id}}/release`

Authorization: `Bearer <web_token>`

Body: none.

Expected: **HTTP 200** · `RELEASED`.

### 03 Mobile — Load order

**GET** `http://127.0.0.1:9006/warehouse/transfer-orders/{{bin_order_id}}`

Authorization: `Bearer <mobile_token>`

Body: none.

Expected: **HTTP 200**.

### 04 Mobile — Scan material, quantity and source bin

**POST** `http://127.0.0.1:9006/warehouse/transfer-orders/{{bin_order_id}}/scan`

Authorization: `Bearer <mobile_token>`

```json
{
  "request_id": "{{bin_scan_request_id}}",
  "order_item_id": "{{bin_item_id}}",
  "material_code": "EP1011",
  "quantity": "1",
  "source_bin_code": "BIN_05",
  "quant_id": "{{source_quant_id}}",
  "serial_numbers": []
}
```

Expected: **HTTP 200** · `IN_PROGRESS`.

### 05 Retry source scan — no duplicate

**POST** `http://127.0.0.1:9006/warehouse/transfer-orders/{{bin_order_id}}/scan`

Authorization: `Bearer <mobile_token>`

```json
{
  "request_id": "{{bin_scan_request_id}}",
  "order_item_id": "{{bin_item_id}}",
  "material_code": "EP1011",
  "quantity": "1",
  "source_bin_code": "BIN_05",
  "quant_id": "{{source_quant_id}}",
  "serial_numbers": []
}
```

Expected: **HTTP 200**.

### 06 Mobile — Scan destination bin

**PATCH** `http://127.0.0.1:9006/warehouse/transfer-orders/{{bin_order_id}}/scans/{{bin_scan_id}}/destination`

Authorization: `Bearer <mobile_token>`

```json
{
  "destination_bin_code": "BIN_03"
}
```

Expected: **HTTP 200**.

### 07 Mobile — Resume saved progress

**GET** `http://127.0.0.1:9006/warehouse/transfer-orders/{{bin_order_id}}`

Authorization: `Bearer <mobile_token>`

Body: none.

Expected: **HTTP 200**.

### 08 Mobile — Confirm

**POST** `http://127.0.0.1:9006/warehouse/transfer-orders/{{bin_order_id}}/confirm`

Authorization: `Bearer <mobile_token>`

```json
{
  "request_id": "{{bin_execute_request_id}}"
}
```

Expected: **HTTP 200** · `COMPLETED`.

### 09 Retry execution — no duplicate movement

**POST** `http://127.0.0.1:9006/warehouse/transfer-orders/{{bin_order_id}}/confirm`

Authorization: `Bearer <mobile_token>`

```json
{
  "request_id": "{{bin_execute_request_id}}"
}
```

Expected: **HTTP 200** · `COMPLETED`.

### Final — Verify completed quantities

**GET** `http://127.0.0.1:9006/warehouse/transfer-orders/{{bin_order_id}}`

Authorization: `Bearer <mobile_token>`

Body: none.

Expected: **HTTP 200** · `COMPLETED`.

## 02 STORAGE_LOCATION — BIN_01

### 01 Web — Create draft

**POST** `http://127.0.0.1:9006/warehouse/transfer-orders`

Authorization: `Bearer <web_token>`

```json
{
  "transfer_type": "STORAGE_LOCATION",
  "source_warehouse_code": "P01-WH01",
  "destination_warehouse_code": "P01-WH01",
  "source_storage_location_code": "ENP-SL02",
  "destination_storage_location_code": "ENP-SL01",
  "remarks": "API test \u2014 STORAGE_LOCATION \u2014 one unit",
  "items": [
    {
      "material_code": "EP1011",
      "quantity": "1",
      "uom": "UNIT"
    }
  ]
}
```

Expected: **HTTP 201** · `DRAFT`.

### 02 Web — Release to mobile

**POST** `http://127.0.0.1:9006/warehouse/transfer-orders/{{storage_location_order_id}}/release`

Authorization: `Bearer <web_token>`

Body: none.

Expected: **HTTP 200** · `RELEASED`.

### 03 Mobile — Load order

**GET** `http://127.0.0.1:9006/warehouse/transfer-orders/{{storage_location_order_id}}`

Authorization: `Bearer <mobile_token>`

Body: none.

Expected: **HTTP 200**.

### 04 Mobile — Scan material, quantity and source bin

**POST** `http://127.0.0.1:9006/warehouse/transfer-orders/{{storage_location_order_id}}/scan`

Authorization: `Bearer <mobile_token>`

```json
{
  "request_id": "{{storage_location_scan_request_id}}",
  "order_item_id": "{{storage_location_item_id}}",
  "material_code": "EP1011",
  "quantity": "1",
  "source_bin_code": "BIN_05",
  "quant_id": "{{source_quant_id}}",
  "serial_numbers": []
}
```

Expected: **HTTP 200** · `IN_PROGRESS`.

### 05 Retry source scan — no duplicate

**POST** `http://127.0.0.1:9006/warehouse/transfer-orders/{{storage_location_order_id}}/scan`

Authorization: `Bearer <mobile_token>`

```json
{
  "request_id": "{{storage_location_scan_request_id}}",
  "order_item_id": "{{storage_location_item_id}}",
  "material_code": "EP1011",
  "quantity": "1",
  "source_bin_code": "BIN_05",
  "quant_id": "{{source_quant_id}}",
  "serial_numbers": []
}
```

Expected: **HTTP 200**.

### 06 Mobile — Scan destination bin

**PATCH** `http://127.0.0.1:9006/warehouse/transfer-orders/{{storage_location_order_id}}/scans/{{storage_location_scan_id}}/destination`

Authorization: `Bearer <mobile_token>`

```json
{
  "destination_bin_code": "BIN_01"
}
```

Expected: **HTTP 200**.

### 07 Mobile — Resume saved progress

**GET** `http://127.0.0.1:9006/warehouse/transfer-orders/{{storage_location_order_id}}`

Authorization: `Bearer <mobile_token>`

Body: none.

Expected: **HTTP 200**.

### 08 Mobile — Confirm

**POST** `http://127.0.0.1:9006/warehouse/transfer-orders/{{storage_location_order_id}}/confirm`

Authorization: `Bearer <mobile_token>`

```json
{
  "request_id": "{{storage_location_execute_request_id}}"
}
```

Expected: **HTTP 200** · `COMPLETED`.

### 09 Retry execution — no duplicate movement

**POST** `http://127.0.0.1:9006/warehouse/transfer-orders/{{storage_location_order_id}}/confirm`

Authorization: `Bearer <mobile_token>`

```json
{
  "request_id": "{{storage_location_execute_request_id}}"
}
```

Expected: **HTTP 200** · `COMPLETED`.

### Final — Verify completed quantities

**GET** `http://127.0.0.1:9006/warehouse/transfer-orders/{{storage_location_order_id}}`

Authorization: `Bearer <mobile_token>`

Body: none.

Expected: **HTTP 200** · `COMPLETED`.

## 03 WAREHOUSE — BIN_07

### 01 Web — Create draft

**POST** `http://127.0.0.1:9006/warehouse/transfer-orders`

Authorization: `Bearer <web_token>`

```json
{
  "transfer_type": "WAREHOUSE",
  "source_warehouse_code": "P01-WH01",
  "destination_warehouse_code": "P01-WH02",
  "source_storage_location_code": "ENP-SL02",
  "destination_storage_location_code": "ENP-SL03",
  "remarks": "API test \u2014 WAREHOUSE \u2014 one unit",
  "items": [
    {
      "material_code": "EP1011",
      "quantity": "1",
      "uom": "UNIT"
    }
  ]
}
```

Expected: **HTTP 201** · `DRAFT`.

### 02 Web — Release to mobile

**POST** `http://127.0.0.1:9006/warehouse/transfer-orders/{{warehouse_order_id}}/release`

Authorization: `Bearer <web_token>`

Body: none.

Expected: **HTTP 200** · `RELEASED`.

### 03 Mobile — Load order

**GET** `http://127.0.0.1:9006/warehouse/transfer-orders/{{warehouse_order_id}}`

Authorization: `Bearer <mobile_token>`

Body: none.

Expected: **HTTP 200**.

### 04 Mobile — Scan material, quantity and source bin

**POST** `http://127.0.0.1:9006/warehouse/transfer-orders/{{warehouse_order_id}}/scan`

Authorization: `Bearer <mobile_token>`

```json
{
  "request_id": "{{warehouse_scan_request_id}}",
  "order_item_id": "{{warehouse_item_id}}",
  "material_code": "EP1011",
  "quantity": "1",
  "source_bin_code": "BIN_05",
  "quant_id": "{{source_quant_id}}",
  "serial_numbers": []
}
```

Expected: **HTTP 200** · `IN_PROGRESS`.

### 05 Retry source scan — no duplicate

**POST** `http://127.0.0.1:9006/warehouse/transfer-orders/{{warehouse_order_id}}/scan`

Authorization: `Bearer <mobile_token>`

```json
{
  "request_id": "{{warehouse_scan_request_id}}",
  "order_item_id": "{{warehouse_item_id}}",
  "material_code": "EP1011",
  "quantity": "1",
  "source_bin_code": "BIN_05",
  "quant_id": "{{source_quant_id}}",
  "serial_numbers": []
}
```

Expected: **HTTP 200**.

### 06 Mobile — Scan destination bin

**PATCH** `http://127.0.0.1:9006/warehouse/transfer-orders/{{warehouse_order_id}}/scans/{{warehouse_scan_id}}/destination`

Authorization: `Bearer <mobile_token>`

```json
{
  "destination_bin_code": "BIN_07"
}
```

Expected: **HTTP 200**.

### 07 Mobile — Resume saved progress

**GET** `http://127.0.0.1:9006/warehouse/transfer-orders/{{warehouse_order_id}}`

Authorization: `Bearer <mobile_token>`

Body: none.

Expected: **HTTP 200**.

### 08 Mobile — Dispatch

**POST** `http://127.0.0.1:9006/warehouse/transfer-orders/{{warehouse_order_id}}/dispatch`

Authorization: `Bearer <mobile_token>`

```json
{
  "request_id": "{{warehouse_execute_request_id}}"
}
```

Expected: **HTTP 200** · `IN_TRANSIT`.

### 09 Retry execution — no duplicate movement

**POST** `http://127.0.0.1:9006/warehouse/transfer-orders/{{warehouse_order_id}}/dispatch`

Authorization: `Bearer <mobile_token>`

```json
{
  "request_id": "{{warehouse_execute_request_id}}"
}
```

Expected: **HTTP 200** · `IN_TRANSIT`.

### 10 Destination mobile — Receive

**POST** `http://127.0.0.1:9006/warehouse/transfer-orders/{{warehouse_order_id}}/receive`

Authorization: `Bearer <mobile_token>`

```json
{
  "request_id": "{{warehouse_receive_request_id}}",
  "scan_id": "{{warehouse_scan_id}}",
  "destination_bin_code": "BIN_07"
}
```

Expected: **HTTP 200** · `COMPLETED`.

### 11 Retry receipt — no duplicate credit

**POST** `http://127.0.0.1:9006/warehouse/transfer-orders/{{warehouse_order_id}}/receive`

Authorization: `Bearer <mobile_token>`

```json
{
  "request_id": "{{warehouse_receive_request_id}}",
  "scan_id": "{{warehouse_scan_id}}",
  "destination_bin_code": "BIN_07"
}
```

Expected: **HTTP 200** · `COMPLETED`.

### Final — Verify completed quantities

**GET** `http://127.0.0.1:9006/warehouse/transfer-orders/{{warehouse_order_id}}`

Authorization: `Bearer <mobile_token>`

Body: none.

Expected: **HTTP 200** · `COMPLETED`.

## 04 PLANT — BIN_09

### 01 Web — Create draft

**POST** `http://127.0.0.1:9006/warehouse/transfer-orders`

Authorization: `Bearer <web_token>`

```json
{
  "transfer_type": "PLANT",
  "source_warehouse_code": "P01-WH01",
  "destination_warehouse_code": "P02-WH01",
  "source_storage_location_code": "ENP-SL02",
  "destination_storage_location_code": "ENP-SL05",
  "remarks": "API test \u2014 PLANT \u2014 one unit",
  "items": [
    {
      "material_code": "EP1011",
      "quantity": "1",
      "uom": "UNIT"
    }
  ]
}
```

Expected: **HTTP 201** · `DRAFT`.

### 02 Web — Release to mobile

**POST** `http://127.0.0.1:9006/warehouse/transfer-orders/{{plant_order_id}}/release`

Authorization: `Bearer <web_token>`

Body: none.

Expected: **HTTP 200** · `RELEASED`.

### 03 Mobile — Load order

**GET** `http://127.0.0.1:9006/warehouse/transfer-orders/{{plant_order_id}}`

Authorization: `Bearer <mobile_token>`

Body: none.

Expected: **HTTP 200**.

### 04 Mobile — Scan material, quantity and source bin

**POST** `http://127.0.0.1:9006/warehouse/transfer-orders/{{plant_order_id}}/scan`

Authorization: `Bearer <mobile_token>`

```json
{
  "request_id": "{{plant_scan_request_id}}",
  "order_item_id": "{{plant_item_id}}",
  "material_code": "EP1011",
  "quantity": "1",
  "source_bin_code": "BIN_05",
  "quant_id": "{{source_quant_id}}",
  "serial_numbers": []
}
```

Expected: **HTTP 200** · `IN_PROGRESS`.

### 05 Retry source scan — no duplicate

**POST** `http://127.0.0.1:9006/warehouse/transfer-orders/{{plant_order_id}}/scan`

Authorization: `Bearer <mobile_token>`

```json
{
  "request_id": "{{plant_scan_request_id}}",
  "order_item_id": "{{plant_item_id}}",
  "material_code": "EP1011",
  "quantity": "1",
  "source_bin_code": "BIN_05",
  "quant_id": "{{source_quant_id}}",
  "serial_numbers": []
}
```

Expected: **HTTP 200**.

### 06 Mobile — Scan destination bin

**PATCH** `http://127.0.0.1:9006/warehouse/transfer-orders/{{plant_order_id}}/scans/{{plant_scan_id}}/destination`

Authorization: `Bearer <mobile_token>`

```json
{
  "destination_bin_code": "BIN_09"
}
```

Expected: **HTTP 200**.

### 07 Mobile — Resume saved progress

**GET** `http://127.0.0.1:9006/warehouse/transfer-orders/{{plant_order_id}}`

Authorization: `Bearer <mobile_token>`

Body: none.

Expected: **HTTP 200**.

### 08 Mobile — Dispatch

**POST** `http://127.0.0.1:9006/warehouse/transfer-orders/{{plant_order_id}}/dispatch`

Authorization: `Bearer <mobile_token>`

```json
{
  "request_id": "{{plant_execute_request_id}}"
}
```

Expected: **HTTP 200** · `IN_TRANSIT`.

### 09 Retry execution — no duplicate movement

**POST** `http://127.0.0.1:9006/warehouse/transfer-orders/{{plant_order_id}}/dispatch`

Authorization: `Bearer <mobile_token>`

```json
{
  "request_id": "{{plant_execute_request_id}}"
}
```

Expected: **HTTP 200** · `IN_TRANSIT`.

### 10 Destination mobile — Receive

**POST** `http://127.0.0.1:9006/warehouse/transfer-orders/{{plant_order_id}}/receive`

Authorization: `Bearer <mobile_token>`

```json
{
  "request_id": "{{plant_receive_request_id}}",
  "scan_id": "{{plant_scan_id}}",
  "destination_bin_code": "BIN_09"
}
```

Expected: **HTTP 200** · `COMPLETED`.

### 11 Retry receipt — no duplicate credit

**POST** `http://127.0.0.1:9006/warehouse/transfer-orders/{{plant_order_id}}/receive`

Authorization: `Bearer <mobile_token>`

```json
{
  "request_id": "{{plant_receive_request_id}}",
  "scan_id": "{{plant_scan_id}}",
  "destination_bin_code": "BIN_09"
}
```

Expected: **HTTP 200** · `COMPLETED`.

### Final — Verify completed quantities

**GET** `http://127.0.0.1:9006/warehouse/transfer-orders/{{plant_order_id}}`

Authorization: `Bearer <mobile_token>`

Body: none.

Expected: **HTTP 200** · `COMPLETED`.

## 05 Negative validation — no stock movement

### 01 Create draft for negative tests

**POST** `http://127.0.0.1:9006/warehouse/transfer-orders`

Authorization: `Bearer <web_token>`

```json
{
  "transfer_type": "BIN",
  "source_warehouse_code": "P01-WH01",
  "destination_warehouse_code": "P01-WH01",
  "source_storage_location_code": "ENP-SL02",
  "destination_storage_location_code": "ENP-SL02",
  "remarks": "API test \u2014 BIN \u2014 one unit",
  "items": [
    {
      "material_code": "EP1011",
      "quantity": "1",
      "uom": "UNIT"
    }
  ]
}
```

Expected: **HTTP 201**.

### 02 Edit draft — keep planned quantity 1

**PATCH** `http://127.0.0.1:9006/warehouse/transfer-orders/{{negative_order_id}}`

Authorization: `Bearer <web_token>`

```json
{
  "transfer_type": "BIN",
  "source_warehouse_code": "P01-WH01",
  "destination_warehouse_code": "P01-WH01",
  "source_storage_location_code": "ENP-SL02",
  "destination_storage_location_code": "ENP-SL02",
  "remarks": "API test \u2014 BIN \u2014 one unit",
  "items": [
    {
      "material_code": "EP1011",
      "quantity": "1",
      "uom": "UNIT"
    }
  ]
}
```

Expected: **HTTP 200**.

### 02 Release

**POST** `http://127.0.0.1:9006/warehouse/transfer-orders/{{negative_order_id}}/release`

Authorization: `Bearer <web_token>`

Body: none.

Expected: **HTTP 200**.

### 03 Reject quantity 2 against planned 1

**POST** `http://127.0.0.1:9006/warehouse/transfer-orders/{{negative_order_id}}/scan`

Authorization: `Bearer <mobile_token>`

```json
{
  "request_id": "{{$guid}}",
  "order_item_id": "{{negative_item_id}}",
  "material_code": "EP1011",
  "quantity": "2",
  "source_bin_code": "BIN_05",
  "destination_bin_code": "BIN_03",
  "quant_id": "{{source_quant_id}}",
  "serial_numbers": []
}
```

Expected: **HTTP 409**.

### 04 Reject material not on order

**POST** `http://127.0.0.1:9006/warehouse/transfer-orders/{{negative_order_id}}/scan`

Authorization: `Bearer <mobile_token>`

```json
{
  "request_id": "{{$guid}}",
  "order_item_id": "{{negative_item_id}}",
  "material_code": "NOT_ON_ORDER",
  "quantity": "1",
  "source_bin_code": "BIN_05",
  "destination_bin_code": "BIN_03",
  "quant_id": "{{source_quant_id}}",
  "serial_numbers": []
}
```

Expected: **HTTP 409**.

### 05 Reject wrong source warehouse bin

**POST** `http://127.0.0.1:9006/warehouse/transfer-orders/{{negative_order_id}}/scan`

Authorization: `Bearer <mobile_token>`

```json
{
  "request_id": "{{$guid}}",
  "order_item_id": "{{negative_item_id}}",
  "material_code": "EP1011",
  "quantity": "1",
  "source_bin_code": "BIN_07",
  "destination_bin_code": "BIN_03",
  "quant_id": "{{source_quant_id}}",
  "serial_numbers": []
}
```

Expected: **HTTP 409**.

### 06 Reject zero quantity

**POST** `http://127.0.0.1:9006/warehouse/transfer-orders/{{negative_order_id}}/scan`

Authorization: `Bearer <mobile_token>`

```json
{
  "request_id": "{{$guid}}",
  "order_item_id": "{{negative_item_id}}",
  "material_code": "EP1011",
  "quantity": "0",
  "source_bin_code": "BIN_05",
  "destination_bin_code": "BIN_03",
  "quant_id": "{{source_quant_id}}",
  "serial_numbers": []
}
```

Expected: **HTTP 422**.

### 08 Save a valid scan — stock unchanged

**POST** `http://127.0.0.1:9006/warehouse/transfer-orders/{{negative_order_id}}/scan`

Authorization: `Bearer <mobile_token>`

```json
{
  "request_id": "{{$guid}}",
  "order_item_id": "{{negative_item_id}}",
  "material_code": "EP1011",
  "quantity": "1",
  "source_bin_code": "BIN_05",
  "destination_bin_code": "BIN_03",
  "quant_id": "{{source_quant_id}}",
  "serial_numbers": []
}
```

Expected: **HTTP 200**.

### 09 Delete unposted scan — stock unchanged

**DELETE** `http://127.0.0.1:9006/warehouse/transfer-orders/{{negative_order_id}}/scans/{{negative_scan_id}}`

Authorization: `Bearer <mobile_token>`

Body: none.

Expected: **HTTP 200**.

### 07 Cancel unused order — no stock movement

**POST** `http://127.0.0.1:9006/warehouse/transfer-orders/{{negative_order_id}}/cancel`

Authorization: `Bearer <web_token>`

Body: none.

Expected: **HTTP 200** · `CANCELLED`.

## 06 Reference — list orders

### List released orders

**GET** `http://127.0.0.1:9006/warehouse/transfer-orders?status=RELEASED&limit=20&offset=0`

Authorization: `Bearer <web_token>`

Body: none.

Expected: **HTTP 200**.

### List Plant orders

**GET** `http://127.0.0.1:9006/warehouse/transfer-orders?transfer_type=PLANT&limit=20&offset=0`

Authorization: `Bearer <web_token>`

Body: none.

Expected: **HTTP 200**.
