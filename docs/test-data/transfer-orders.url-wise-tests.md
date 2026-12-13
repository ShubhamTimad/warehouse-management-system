# Transfer-order API testing

Current copyable instructions for all 15 APIs are in [TRANSFER_ORDER_API_TEST_GUIDE.txt](TRANSFER_ORDER_API_TEST_GUIDE.txt).

Import [the localhost collection](transfer-orders.localhost.postman_collection.json) and [environment](transfer-orders.postman_environment.json). Select real stock in Setup, then run the chosen transfer folder. A separate cleanup folder exercises edit, scan deletion and cancellation.

```text
TRANSFER ORDER API TEST GUIDE - ALL 15 ENDPOINTS
Updated: 2026-12-11
Base URL: http://127.0.0.1:9006

1. PREPARE POSTMAN / SWAGGER

Import transfer-orders.localhost.postman_collection.json and transfer-orders.postman_environment.json.
Select the WMS Local Transfer Orders environment. Use the Postman desktop app, or a supported browser with Desktop Agent.
The Postman Cloud Agent cannot call 127.0.0.1. Safari does not support Desktop Agent; use the desktop app.
Alternatively use Swagger at http://127.0.0.1:9006/docs and click Authorize with the access token.
Headers: Authorization: Bearer <access_token>; Accept: application/json.
For JSON bodies only: Content-Type: application/json. In Postman select Body > raw > JSON.
GET, DELETE, release, and cancel requests have NO request body.
Use real test-user access tokens, not refresh tokens; do not include 'Bearer ' inside token variables.
web_token: tasks.view + tasks.confirm and source warehouse access.
mobile_token: tasks.view + tasks.scan + tasks.confirm and source warehouse access.
receiver_token: tasks.view + tasks.confirm and destination warehouse access; can equal mobile_token if that user has both.
Setup also reads /warehouse/inventory/quants and requires warehouse_ops.inventory.view.
Mobile login additionally needs mobile.access. Complete configured MFA/CAPTCHA before using its access_token.

Optional existing login (POST http://127.0.0.1:9006/login), using your actual configured test credentials:
{
  "username": "your-test-user",
  "password": "your-test-password",
  "client_type": "web",
  "login_portal": "workspace"
}
For a mobile login use client_type=mobile. The rest of the guide does not require an installed mobile app.

2. CONFIGURE REAL STOCK BEFORE WRITING

The supplied warehouse/bin/material codes are editable examples from the old local sample, NOT newly verified stock.
Run Setup first. Choose valid active destination bins from Options and change the environment values for your system.
Select source warehouse/location -> choose source bin -> choose a material actually available inside that bin.
Copy UOM exactly from the stock response. Default examples use one unit of a non-serial material.
Setup captures source_quant_id from the inventory response. Never copy a sample Swagger UUID.
Running one positive folder moves quantity units. Running all four positive folders moves 4 * quantity units.
Confirm/dispatch/receive change real stock when YOU execute them. This package was generated without live API calls.
Use quantity=1 for the first test, and make sure one selected quant has enough quantity for the chosen scenarios.

Default environment examples (replace any code that does not exist in your system):
{
  "source_warehouse_code": "P01-WH01",
  "source_storage_location_code": "ENP-SL02",
  "source_bin_code": "BIN_05",
  "material_code": "EP1011",
  "uom": "UNIT",
  "quantity": "1",
  "bin_destination_bin_code": "BIN_03",
  "sl_destination_storage_location_code": "ENP-SL01",
  "sl_destination_bin_code": "BIN_01",
  "warehouse_destination_warehouse_code": "P01-WH02",
  "warehouse_destination_storage_location_code": "ENP-SL03",
  "warehouse_destination_bin_code": "BIN_07",
  "plant_destination_plant_code": "P02",
  "plant_destination_warehouse_code": "P02-WH01",
  "plant_destination_storage_location_code": "ENP-SL05",
  "plant_destination_bin_code": "BIN_09"
}

3. ID AND REQUEST-ID RULES

order_id       = response.id from CREATE (used in the URL).
order_item_id  = response.items[0].id for THAT order/material (used inside /scan).
scan_id        = response.scans[0].id after a successful scan (used in /destination, DELETE and /receive).
source_quant_id = response.id of the matching inventory QUANT, not a bin ID and not an order/item ID.
Editing a draft regenerates item IDs. Always take order_item_id from the LAST edit response.
Do not send response fields such as id, status, order_no, executed_quantity or remaining_quantity in create/edit bodies.
request_id is a new UUID YOU generate for each new scan/confirm/dispatch/receive action.
Generate one before a new manual Swagger action: python3 -c 'import uuid; print(uuid.uuid4())'
For a retry, reuse the SAME request_id AND identical body. Never use a new UUID merely to retry an uncertain result.
Successful scan/confirm/dispatch/receive responses now echo that SAME request_id at the top level, including exact retries.
Keep the echoed request_id with the original request body. Generate a DIFFERENT UUID for the next new action.
request_id is not order_id, order_item_id, scan_id or quant_id; never copy those resource IDs into this field.
GET/list/create/edit/release/destination/delete/cancel responses keep their existing order format; they do not return an action request_id.
Example valid UUID for a first manual action: 8b852595-18f3-487a-b382-188d0405869d
Generate another UUID for the next distinct action. Collection scripts create and save them automatically.
Manual JSON below contains {{placeholders}}: substitute actual response IDs/UUIDs before clicking Send in Swagger.

4. TEST PROCESSES

BIN / STORAGE_LOCATION:
Options -> Source Stock -> Source Bins -> Create -> optional Edit -> Release -> Get -> Scan -> Destination -> Confirm -> Get.
WAREHOUSE / PLANT:
Options -> Source Stock -> Source Bins -> Create -> Release -> Get -> Scan -> optional Destination -> Dispatch -> Receive -> Get.
The collection always records a destination before dispatch for a simple, repeatable example.
WAREHOUSE/PLANT receipt still requires destination_bin_code in its own body.
EDIT / DELETE / CANCEL:
Use the separate cleanup folder: Create -> Edit -> Release -> Scan -> Delete pending scan -> Cancel.
Do not try confirm then dispatch then receive then cancel on the same order. Those are different branches.
Run folders in displayed order; cleanup runs before positive scenarios so it can use the same stock without consuming it.
Create/Release do not reserve stock. Scan saves progress but does not post stock; availability is checked again at execution.

5. ALL 15 ENDPOINTS - URL, JSON BODY, RESULT

01. GET http://127.0.0.1:9006/warehouse/transfer-orders?limit=20&offset=0
API name: List Orders
Explanation: Shows transfer orders accessible to the signed-in operator, including their type, status, materials and quantities.
When to use: Use when opening the order list or finding orders to execute.
Inputs / IDs: Optional query filters: status and transfer_type. limit controls how many orders are returned; offset skips that many orders.
Stock effect: Read only. Does not reserve or move stock.
Next step: Copy an existing order's id to GET its details, or POST a new order. For the next 20 orders use limit=20&offset=20.

Body: NONE
Expected: 200. Optional filters: status=DRAFT/RELEASED/IN_PROGRESS/IN_TRANSIT/COMPLETED/CANCELLED and transfer_type=BIN/STORAGE_LOCATION/WAREHOUSE/PLANT. limit 1-500; offset >=0.

02. POST http://127.0.0.1:9006/warehouse/transfer-orders
API name: Create Order
Explanation: Saves a transfer plan as DRAFT. The plan identifies the transfer type, source/destination and material quantities.
When to use: Use after choosing valid warehouses/locations and a material actually stocked in the chosen source bin.
Inputs / IDs: Send the create JSON below using real codes and the material's exact UOM. Do not send generated IDs or response quantity fields.
Stock effect: Does not reserve or move stock. Availability can change before execution.
Next step: Save response.id as order_id and the matching items[].id as order_item_id. Edit the draft if needed, then release it.

Body (raw JSON):
{
  "transfer_type": "BIN",
  "source_warehouse_code": "P01-WH01",
  "destination_warehouse_code": "P01-WH01",
  "source_storage_location_code": "ENP-SL02",
  "destination_storage_location_code": "ENP-SL02",
  "remarks": "API test - BIN",
  "items": [
    {
      "source_bin_code": "BIN_05",
      "material_code": "EP1011",
      "quantity": "1",
      "uom": "UNIT"
    }
  ]
}
Expected: 201 DRAFT. Save response.id as order_id and response.items[0].id as order_item_id.

03. GET http://127.0.0.1:9006/warehouse/transfer-orders/options
API name: Options
Explanation: Provides active plants, warehouses, storage locations and bins for choosing a valid transfer route.
When to use: Use before creating or editing an order.
Inputs / IDs: No order ID or request body. can_source=true indicates source access; use the warehouse/location relationships to select compatible bins.
Stock effect: Read only. The options do not prove that a bin contains the selected material.
Next step: Choose the source warehouse/location codes, then call Source Stock to select a stocked source bin and material.

Body: NONE
Expected: 200. Match bins.storage_location_id -> storage_locations.id -> warehouse_id -> warehouses.id. Choose a source warehouse with can_source=true.

04. GET http://127.0.0.1:9006/warehouse/transfer-orders/source-stock?warehouse_code=P01-WH01&storage_location_code=ENP-SL02
API name: Source Stock
Explanation: Lists stocked source bins with the materials inside them, available_quantity and UOM. This supports the bin-first selection process.
When to use: Use after selecting the source warehouse and, optionally, its storage location.
Inputs / IDs: warehouse_code is required; storage_location_code is optional. These are codes, not UUIDs.
Stock effect: Read only. The available quantity is a current snapshot, not a reservation.
Next step: Select a bin first, then a material from that bin's rows. Copy its real material_code and uom; use the inventory helper for a matching quant UUID.

Body: NONE
Expected: 200 array. Choose a bin FIRST, then a material in that bin. Copy its real UOM and check available_quantity.

05. GET http://127.0.0.1:9006/warehouse/transfer-orders/source-bins?warehouse_code=P01-WH01&storage_location_code=ENP-SL02&material_code=EP1011
API name: Source Bins
Explanation: Lists source bins containing a particular material and shows the available quantity in each bin.
When to use: Use to verify the selected material/bin combination, or to find another source bin for that material.
Inputs / IDs: warehouse_code and material_code are required; storage_location_code is optional.
Stock effect: Read only. Does not select or reserve stock for the order.
Next step: Use a returned bin_code as the order line's source_bin_code, then create or edit the draft.

Body: NONE
Expected: 200 array. Confirm the chosen bin is listed for the selected material.

06. GET http://127.0.0.1:9006/warehouse/transfer-orders/{{order_id}}
API name: Get Order
Explanation: Returns one order's complete plan, item IDs, saved scans, statuses and quantity progress.
When to use: Use after creating an order, when opening it for execution, or when resuming/testing saved progress.
Inputs / IDs: Put the actual order UUID in the URL. Use response.id, not order_no, item ID, bin code or a Swagger sample UUID.
Stock effect: Read only. Does not move stock or change order progress.
Next step: Inspect status to choose the next action. Use item IDs from this order for scanning and scan IDs from this order for destination/receipt requests.

Body: NONE
Expected: 200. Read items and scans to resume progress. Does not change stock.

07. PATCH http://127.0.0.1:9006/warehouse/transfer-orders/{{order_id}}
API name: Edit Order
Explanation: Replaces the full plan of a DRAFT order. This endpoint does not support editing a released or completed order.
When to use: Use before release when correcting warehouses, bins, material lines, quantities, UOM or remarks.
Inputs / IDs: Use order_id in the URL and send the FULL create-style JSON body, including all lines you want to keep.
Stock effect: Does not reserve or move stock. Existing line IDs are replaced when the edited plan is saved.
Next step: Refresh order_item_id from the edit response's items[].id, then release. Using the old item ID later causes a scan mismatch.

Body (raw JSON):
{
  "transfer_type": "BIN",
  "source_warehouse_code": "P01-WH01",
  "destination_warehouse_code": "P01-WH01",
  "source_storage_location_code": "ENP-SL02",
  "destination_storage_location_code": "ENP-SL02",
  "remarks": "API test - edited draft",
  "items": [
    {
      "source_bin_code": "BIN_05",
      "material_code": "EP1011",
      "quantity": "1",
      "uom": "UNIT"
    }
  ]
}
Expected: 200 DRAFT. Send the FULL plan, not only remarks. Editing replaces line IDs: refresh order_item_id from this response before scanning.

08. POST http://127.0.0.1:9006/warehouse/transfer-orders/{{order_id}}/release
API name: Release Order
Explanation: Changes the reviewed draft to RELEASED so the execution operator can start scanning.
When to use: Use after the final create/edit response has the correct plan and quantities.
Inputs / IDs: Use order_id in the URL. Send no JSON body and no request_id.
Stock effect: Does not reserve or move stock.
Next step: GET the released order if needed, then POST a material/source-bin scan.

Body: NONE
Expected: 200 RELEASED. Send no body. Planning/release do not move or reserve stock.

09. POST http://127.0.0.1:9006/warehouse/transfer-orders/{{order_id}}/scan
API name: Scan
Explanation: Validates and saves the material, source stock, scanned quantity and serials as a PENDING scan. Destination can be supplied now or separately.
When to use: Use on a RELEASED or ongoing order before stock execution.
Inputs / IDs: Use order_id in the URL and that order's current order_item_id in the body. Generate a new request_id; material/bin must match the planned line. quant_id is optional, but the example uses a real source quant UUID.
Stock effect: Saves progress only. No stock movement or reservation occurs until confirm/dispatch.
Next step: Save the returned scan_id. Scan the destination, then confirm for Bin/SLoc or dispatch for Warehouse/Plant. More source scans can be added for remaining quantity.

Body (raw JSON):
{
  "request_id": "{{scan_request_id}}",
  "order_item_id": "{{order_item_id}}",
  "material_code": "EP1011",
  "quantity": "1",
  "source_bin_code": "BIN_05",
  "quant_id": "{{source_quant_id}}",
  "serial_numbers": []
}
Expected: 200 IN_PROGRESS for this fresh one-line example. Save scans[0].id as scan_id. Stock remains unchanged until confirm/dispatch.
Response excerpt (all existing order/item/scan fields are also returned):
{
  "id": "{{order_id}}",
  "request_id": "{{scan_request_id}}",
  "status": "IN_PROGRESS"
}
The request_id above is echoed from THIS request. Keep it for an identical retry; do not reuse it for the next action.

10. DELETE http://127.0.0.1:9006/warehouse/transfer-orders/{{order_id}}/scans/{{scan_id}}
API name: Delete Scan
Explanation: Removes a saved PENDING scan that has not been posted. It cannot delete a COMPLETED or IN_TRANSIT scan.
When to use: Use to correct an unposted scan or when exercising the separate cleanup test folder.
Inputs / IDs: Use order_id and the matching scan_id in the URL. Send no body. The order must not be closed.
Stock effect: Does not move stock or reverse an already-posted transfer.
Next step: To scan again, generate a NEW request_id; the deleted scan's request ID remains in retry history. Alternatively cancel the unused remainder.

Body: NONE
Expected: 200. Only a PENDING scan can be removed. Run this in the separate cleanup scenario, not before posting the same scan.

11. PATCH http://127.0.0.1:9006/warehouse/transfer-orders/{{order_id}}/scans/{{scan_id}}/destination
API name: Scan Destination
Explanation: Saves or corrects the destination bin on an existing PENDING scan.
When to use: Use after a source scan and before confirm/dispatch when the destination was not included, or needs correction.
Inputs / IDs: Use order_id and scan_id in the URL. Send destination_bin_code. It must be active, differ from the source and satisfy the destination scope; a planned destination must match.
Stock effect: Updates saved scan progress only. Does not move stock.
Next step: For BIN/STORAGE_LOCATION call confirm once all pending scans have destinations. For WAREHOUSE/PLANT call dispatch.

Body (raw JSON):
{
  "destination_bin_code": "BIN_03"
}
Expected: 200. Bin must be active and satisfy the destination warehouse/location. If a destination was planned, the scan must match it.

12. POST http://127.0.0.1:9006/warehouse/transfer-orders/{{order_id}}/confirm
API name: Confirm
Explanation: Posts all PENDING scans for a BIN or STORAGE_LOCATION order together. Every pending scan needs a valid destination bin.
When to use: Use after source/destination scanning for a local transfer. Do not use for Warehouse/Plant orders.
Inputs / IDs: Use order_id and a new request_id. No scan_id or quantity is needed because the pending scans supply those values.
Stock effect: Deducts the scanned quantities from source stock and credits their destination bins. Posting is atomic: all pending scans succeed or roll back together.
Next step: GET the order to verify quantities. A fully executed order is COMPLETED; if only part was scanned, continue scanning the remainder. Retry uncertain results with the same request_id and body.

Body (raw JSON):
{
  "request_id": "{{confirm_request_id}}"
}
Expected: 200 COMPLETED for a fully scanned BIN or STORAGE_LOCATION order. All pending scans need destination bins. Do not call on WAREHOUSE/PLANT.
Response excerpt (all existing order/item/scan fields are also returned):
{
  "id": "{{order_id}}",
  "request_id": "{{confirm_request_id}}",
  "status": "COMPLETED"
}
The request_id above is echoed from THIS request. Keep it for an identical retry; do not reuse it for the next action.

13. POST http://127.0.0.1:9006/warehouse/transfer-orders/{{order_id}}/dispatch
API name: Dispatch
Explanation: Posts all PENDING scans for a WAREHOUSE or PLANT order and marks the dispatched scans IN_TRANSIT.
When to use: Use when sending scanned stock out of the source warehouse. Do not use for Bin/Storage Location orders.
Inputs / IDs: Use order_id and a new request_id. Source stock and serial availability are checked again.
Stock effect: Deducts source stock and creates the linked transfer documents. Destination stock is not credited until receipt.
Next step: Use the destination operator's token to receive each IN_TRANSIT scan with its scan_id and destination bin.

Body (raw JSON):
{
  "request_id": "{{dispatch_request_id}}"
}
Expected: 200 IN_TRANSIT for a fully scanned WAREHOUSE or PLANT order. Source stock is deducted. Do not call on BIN/STORAGE_LOCATION.
Response excerpt (all existing order/item/scan fields are also returned):
{
  "id": "{{order_id}}",
  "request_id": "{{dispatch_request_id}}",
  "status": "IN_TRANSIT"
}
The request_id above is echoed from THIS request. Keep it for an identical retry; do not reuse it for the next action.

14. POST http://127.0.0.1:9006/warehouse/transfer-orders/{{order_id}}/receive
API name: Receive
Explanation: Receives one entire IN_TRANSIT scan for a WAREHOUSE or PLANT order into its destination bin.
When to use: Use after successful dispatch, with an operator who has destination warehouse access.
Inputs / IDs: Use order_id in the URL. Send a new request_id, the dispatched scan_id and destination_bin_code. Do not send order_item_id as scan_id or add a quantity field.
Stock effect: Credits the destination stock once and changes that scan to COMPLETED.
Next step: Receive any other in-transit scans with separate request IDs, then GET the order. The order is COMPLETED once all planned quantity has been executed and received.

Body (raw JSON):
{
  "request_id": "{{receive_request_id}}",
  "scan_id": "{{scan_id}}",
  "destination_bin_code": "{{destination_bin_code}}"
}
Expected: 200 COMPLETED when this is the only scan and the order is fully scanned. Credits destination once. Requires destination warehouse access; send the whole scan quantity, no quantity field.
Response excerpt (all existing order/item/scan fields are also returned):
{
  "id": "{{order_id}}",
  "request_id": "{{receive_request_id}}",
  "status": "COMPLETED"
}
The request_id above is echoed from THIS request. Keep it for an identical retry; do not reuse it for the next action.

15. POST http://127.0.0.1:9006/warehouse/transfer-orders/{{order_id}}/cancel
API name: Cancel
Explanation: Closes the unexecuted remainder as CANCELLED and removes any PENDING scans. Posted transfer history is preserved.
When to use: Use for an unused order or a remainder that will not be executed. Receive all in-transit scans first; a completed order cannot be cancelled.
Inputs / IDs: Use order_id in the URL. Send no body and no request_id.
Stock effect: Does not reverse completed movements or return dispatched stock to the source. Only the unexecuted remainder is cancelled.
Next step: GET the order to check cancelled_quantity and retained posted scans, or create a separate new order if another transfer is needed.

Body: NONE
Expected: 200 CANCELLED for a separate unused order or unexecuted remainder. No body. Completed orders or orders with IN_TRANSIT scans cannot be cancelled. Pending scans are removed.

6. FOUR CREATE-PAYLOAD VARIANTS

Use the shared scan body and the actual IDs returned by each order. Do not reuse another order's item/scan ID.
BIN: same warehouse and SAME storage location; destination bin differs.
STORAGE_LOCATION: same warehouse and DIFFERENT storage locations.
WAREHOUSE: DIFFERENT warehouses in the SAME plant.
PLANT: warehouses in DIFFERENT plants. The example selects an explicit destination warehouse.
For PLANT, destination_plant_code can alternatively be supplied without destination_warehouse_code; receipt then selects a bin in that plant.
For BIN/STORAGE_LOCATION both storage locations are required. Warehouse/Plant locations are optional but constrain bins when supplied.

BIN - POST http://127.0.0.1:9006/warehouse/transfer-orders
{
  "transfer_type": "BIN",
  "source_warehouse_code": "P01-WH01",
  "destination_warehouse_code": "P01-WH01",
  "source_storage_location_code": "ENP-SL02",
  "destination_storage_location_code": "ENP-SL02",
  "remarks": "API test - BIN",
  "items": [
    {
      "source_bin_code": "BIN_05",
      "material_code": "EP1011",
      "quantity": "1",
      "uom": "UNIT"
    }
  ]
}

SL - POST http://127.0.0.1:9006/warehouse/transfer-orders
{
  "transfer_type": "STORAGE_LOCATION",
  "source_warehouse_code": "P01-WH01",
  "destination_warehouse_code": "P01-WH01",
  "source_storage_location_code": "ENP-SL02",
  "destination_storage_location_code": "ENP-SL01",
  "remarks": "API test - STORAGE_LOCATION",
  "items": [
    {
      "source_bin_code": "BIN_05",
      "material_code": "EP1011",
      "quantity": "1",
      "uom": "UNIT"
    }
  ]
}

WAREHOUSE - POST http://127.0.0.1:9006/warehouse/transfer-orders
{
  "transfer_type": "WAREHOUSE",
  "source_warehouse_code": "P01-WH01",
  "destination_warehouse_code": "P01-WH02",
  "source_storage_location_code": "ENP-SL02",
  "destination_storage_location_code": "ENP-SL03",
  "remarks": "API test - WAREHOUSE",
  "items": [
    {
      "source_bin_code": "BIN_05",
      "material_code": "EP1011",
      "quantity": "1",
      "uom": "UNIT"
    }
  ]
}

PLANT - POST http://127.0.0.1:9006/warehouse/transfer-orders
{
  "transfer_type": "PLANT",
  "source_warehouse_code": "P01-WH01",
  "destination_warehouse_code": "P02-WH01",
  "source_storage_location_code": "ENP-SL02",
  "destination_storage_location_code": "ENP-SL05",
  "remarks": "API test - PLANT",
  "items": [
    {
      "source_bin_code": "BIN_05",
      "material_code": "EP1011",
      "quantity": "1",
      "uom": "UNIT"
    }
  ],
  "destination_plant_code": "P02"
}

7. SERIAL / BATCH / STORAGE-UNIT STOCK

For serial-managed material: quantity must be a whole number and serial_numbers must contain one real, unique source serial per unit.
Get available serials from GET http://127.0.0.1:9006/warehouse/serials?material_code=YOUR_MATERIAL&bin_code=YOUR_SOURCE_BIN&limit=100&offset=0.
For non-serial material use serial_numbers: []. Do not send ["string"].
quant_id is optional in the API; this collection uses a real quant UUID to identify the stock row precisely.
If supplying batch_code or su_no, copy actual values from that same source quant. Otherwise omit them; do not send literal "string".
Quantities are positive decimals: at most 14 digits total and 3 decimal places. Use simple values such as "1" or "1.500".

8. EXPECTED QUANTITIES FOR A ONE-UNIT TEST

After create/release: quantity=1; scanned=0; executed=0; received=0; remaining=1.
After scan: scanned=1; executed=0; received=0; remaining=1.
After confirm: scanned=0; executed=1; received=1; remaining=0; scan state COMPLETED.
After dispatch: scanned=0; executed=1; received=0; remaining=0; scan state IN_TRANSIT.
After receive: scanned=0; executed=1; received=1; remaining=0; scan state COMPLETED.
remaining_quantity includes pending scans. Quantity left to SCAN = remaining_quantity - scanned_quantity.
Receive handles one entire dispatched scan. Multiple scans require one receive call per scan, with separate request IDs.

9. COMMON ERRORS

401: use a valid completed-login access token.
403: user lacks the required task permission or source/destination warehouse access.
404: order/scan/bin/material does not exist. Copy real IDs from responses, not Swagger example IDs.
409 Scanned material does not match the order line: order_item_id belongs to another/old order line or material_code differs.
409 Scanned source/destination bin does not match order line: use the bin planned on that exact line.
409 Only draft orders may be edited: edit BEFORE release.
409 No eligible scans to execute: no pending scan to confirm/dispatch, or no matching in-transit scan to receive.
409 Action is not valid for this transfer type: confirm only BIN/SLoc; dispatch/receive only Warehouse/Plant.
409 request_id already used with different data: use a NEW UUID for a new operation; unchanged retries reuse the original.
422: invalid JSON/UUID, extra response-only fields, quantity <=0, too many decimal places or a missing required field.
Some legacy stock checks return 400; recheck actual quantity, serials, batch and destination.
A genuine 500 is a backend exception: capture the failing URL and server traceback; do not change IDs randomly.

10. PACKAGE VALIDATION

The collection contains 52 requests covering all 15 transfer operations and an optional inventory helper.
31 request-body templates were validated against the current input models.
The focused OpenAPI contract is postman/specs/transfer-orders.openapi.yaml; local references are checked.
Postman CLI is not installed in this environment: zsh: command not found: postman.
Therefore the Postman collection has NOT been executed against your server. No real stock was moved to prepare it.
Regenerate locally with: python3 scripts/export_transfer_order_test_guide.py
Existing isolated application tests: python3 -m pytest -q tests/test_transfer_orders.py
```
