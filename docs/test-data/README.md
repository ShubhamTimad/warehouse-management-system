# Transfer-order API test package

Updated **11 December 2026** from the current transfer-order router and request models. The examples are templates; warehouse/bin/material codes must be checked in your system. Preparing this package did not call the live server or move stock.

## Files

- [Full TXT guide: all 15 endpoints, JSON bodies and process](TRANSFER_ORDER_API_TEST_GUIDE.txt).
- [Postman collection with full localhost URLs](transfer-orders.localhost.postman_collection.json).
- [Postman collection with configurable base_url](transfer-orders.postman_collection.json).
- [Postman environment](transfer-orders.postman_environment.json): tokens are empty.
- [Four transfer payload templates](transfer-orders.test-data.json).
- [URL-wise Markdown guide](transfer-orders.url-wise-tests.md).
- Focused OpenAPI contract: postman/specs/transfer-orders.openapi.yaml.
- Git-native collection: postman/collections/WMS Transfer Orders/.

## Run in Postman

1. Import either collection and the environment; select **WMS Local Transfer Orders**.
2. Set web_token and mobile_token. For Warehouse/Plant receipt also set receiver_token; it can be the same token if that operator has both warehouse scopes.
3. Configure real source/destination codes in the environment. The shipped codes are examples, not verified current stock.
4. Run **00 Setup**: choose source bin, choose a material in that bin, and capture its current quant UUID and UOM.
5. Run the cleanup folder to test edit/delete/cancel without moving stock.
6. Run the chosen transfer folder in order. Bin/SLoc uses confirm; Warehouse/Plant uses dispatch then receive.

Use the Postman desktop app for localhost. The Cloud Agent cannot reach 127.0.0.1.

The collection stores each order's own order/item/scan IDs. Editing refreshes item IDs. Successful scan/confirm/dispatch/receive responses echo their client-supplied request_id. Successful retry requests reuse the same UUID and body. Do not run confirm and dispatch on the same order.

The collection contains **52 requests** and covers all **15 transfer endpoints**. Each positive folder transfers the configured quantity; all four together transfer four times that quantity. Start with quantity=1 and use available non-serial stock for the default empty serial_numbers list.

Validation checks the generated contract, all request-body models, and endpoint coverage. The Postman CLI is unavailable here, so collection execution against your server was not performed. Regenerate with python3 scripts/export_transfer_order_test_guide.py.
