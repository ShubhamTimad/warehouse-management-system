# Transfer API test data

Prepared from existing local database records on **7 December 2026**. Preparing this package did not create orders or move stock.

## Files

- `transfer-orders.postman_collection.json`: 58 requests covering all four transfer types, draft edit/release, source/destination scans, scan removal, execution, retry checks and negative validation.
- `transfer-orders.postman_environment.json`: local base URL and empty token fields.
- `transfer-orders.test-data.json`: copyable create/scan/execute/receive payloads for all four scenarios. Replace ID placeholders with values returned by the API; the Postman collection captures them automatically.

## Import and run in Postman

1. Import the collection and environment JSON files. Select **WMS Local Transfer Orders**.
2. Set `web_token` and `mobile_token` to bearer access tokens, without the `Bearer ` prefix. No credentials are included. The web user needs task view/confirm and source warehouse access. The mobile user needs task view/scan/confirm, `mobile.access` for mobile login, and access to the source and receiving warehouses for this end-to-end collection. Separate receiving users can use their token for the receipt requests instead.
3. Use `base_url = http://127.0.0.1:9006` for the backend directly. If using the frontend proxy, use `http://127.0.0.1:3111/api`. Do not append `/warehouse` to the base URL.
4. Run **00 Setup — read only** to check stock and refresh `source_quant_id`.
5. Run any transfer folder in its displayed order. Every folder starts with **Create draft**; it saves order/item IDs and fresh UUID request IDs. Later requests save the scan ID. Retry requests intentionally reuse the successful request ID and body.
6. The negative validation folder creates/releases/cancels a separate order and saves/deletes an unposted scan; it never confirms or dispatches stock.

Posting the four positive scenarios transfers **four units total** from the real source stock. Running a scenario again creates a new order and transfers another unit. Stock was **40 units** at preparation time; availability may change. Setup needs inventory-view permission in addition to task permissions. Authentication/MFA follows the existing login flow; paste completed-login tokens into the environment.

## Real records used

Common source: material **EP1011**, UOM **UNIT**, warehouse **P01-WH01**, SLoc **ENP-SL02**, bin **BIN_05**. Quantity **1** per order. This material is not serial-managed, so `serial_numbers` is an empty list. The selected quant has no batch or storage unit; its `quant_id` disambiguates the stock row.

| Scenario | Destination warehouse | Destination SLoc | Destination bin | Posting |
|---|---|---|---|---|
| BIN | P01-WH01 | ENP-SL02 | BIN_03 | Confirm |
| STORAGE_LOCATION | P01-WH01 | ENP-SL01 | BIN_01 | Confirm |
| WAREHOUSE | P01-WH02 | ENP-SL03 | BIN_07 | Dispatch, then receive |
| PLANT | P02-WH01 | ENP-SL05 | BIN_09 | Dispatch, then receive |

The WAREHOUSE source/destination are both in plant 1. The PLANT destination is in plant 2. Bin transfers remain in the same SLoc; Storage Location transfers stay within one warehouse.

## Expected results

- Create: `201`, status `DRAFT`.
- Release: `200`, status `RELEASED`.
- Scan: `200`, status `IN_PROGRESS`; no stock movement.
- Confirm (Bin/SLoc): `200`, status `COMPLETED`.
- Dispatch (Warehouse/Plant): `200`, status `IN_TRANSIT`.
- Receive: `200`, status `COMPLETED`.
- Repeating the same successful scan/execution/receipt ID: `200`, no duplicate scan or movement.
- Quantity 2 against planned 1, material not on order, or source bin from another warehouse: `409`.
- Quantity 0: `422`.
- Cancel unused order: `200`, status `CANCELLED`.

No serial-managed test stock was seeded. For a serial-managed material, replace the material/quant with available serial stock and send exactly one unique serial per unit in `serial_numbers`. See [Transfer Order API](../TRANSFER_ORDER_API.md) for the complete contract.

Validation of this package covers JSON parsing, request payloads against the local Pydantic schemas, and Postman script syntax. The collection has not been executed against live stock.

## Full localhost URLs

- [URL-wise test document](transfer-orders.url-wise-tests.md): full request URLs, headers, JSON bodies, and expected HTTP results.
- `transfer-orders.localhost.postman_collection.json`: same 58 tests with `http://127.0.0.1:9006` filled in. Set only tokens; order/item/scan IDs are captured automatically.
