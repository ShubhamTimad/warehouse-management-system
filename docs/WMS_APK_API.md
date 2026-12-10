# WMS APK API

Postman collection for the mobile app in `WMS/`. It follows the calls in `WMS/src/api` and the request bodies those screens send. Schemas come from the FastAPI app, so response fields stay aligned with the backend.

Import these two files into Postman:

- `docs/postman/WMS-APK.postman_collection.json`
- `docs/postman/WMS-APK.postman_environment.json`

Set **password** on the environment, select the environment, then run folders from the top. **01 Auth** stores the bearer token. **02 Lookups** stores warehouse, stock, and bin ids. Later folders reuse those variables. A test script on the collection updates them after every response.

The default host is `http://185.209.229.33:9001`, which is `BASE_URL` in `WMS/src/api/config.ts`. Change `baseUrl` if you are pointed at another server. Do not put a trailing slash on it, and do not add `/api` — the collection adds that.

Requests that post stock (bin transfer, storage-location transfer, plant transfer, confirm pick, confirm return, post adjustment) change inventory. Use a test warehouse.

## Keep it current

From the `wms` folder:

```
py -3 scripts/export_wms_apk_postman.py
```

That reloads `/openapi` from the FastAPI app, rewrites this guide, and rewrites both Postman files. Re-import the JSON into Postman after you run it (Import, then replace the existing collection).

When the APK calls a new path, add it to `FLOWS` in `scripts/export_wms_apk_postman.py` and run the script again. Schema changes on an existing route are picked up without editing the catalog.

`postman/specs/wms-apk.openapi.yaml` is the same contract. `postman/collections/WMS APK` is the git-native collection used by the Postman CLI.

## Auth

| Call | Auth |
|------|------|
| Policy, session policy, login, refresh, MFA | Public |
| Everything else | `Authorization: Bearer {{access_token}}` |

Login in this collection sends `client_type: mobile`. The account needs `mobile.access` (a superuser skips that check). The APK login screen currently sends only username and password, so the server treats it as a web login and does not check `mobile.access`.

A 401 with `session_idle` means the idle timeout from `GET /auth/session-policy` elapsed. A 403 names a missing warehouse permission.

## Differences from the current APK

| APK call | Live API | What the collection does |
|----------|----------|--------------------------|
| `POST /login` without `client_type` | Defaults to `web` | Sends `client_type: mobile` |
| `POST .../inventory-count/documents/{id}/submit-for-approval` | Not mounted | Calls `.../submit-approval` |
| Recount body field `recounted_serials` | Field is `counted_serials` | Sends `counted_serials` |
| Reject body field `reason` | Field is `rejection_reason` | Sends `rejection_reason` |
| `GET /org-units` | Not mounted | Calls `GET /admin/org-units?type=PLANT` |
| Some screens call `/warehouse/...` with no `/api` prefix | Same routers are mounted at `/` and `/api` | Uses `/api`, matching `endpoints.ts` |

## Flows

## 01 Auth

Sign in the way the APK should, then keep the access token for every later request. Run this folder first.

| Step | Method | Path | What to send |
|------|--------|------|----------------|
| 1 | `GET` | `/api/auth/policy` | Optional. Read MFA and captcha policy before showing login. |
| 2 | `GET` | `/api/auth/session-policy` | Optional. Read the idle timeout that produces 401 session_idle. |
| 3 | `POST` | `/api/login` | APK login. Sends client_type mobile, which requires the mobile.access permission. The current APK omits client_type, so the server treats that sign-in as web. |
| 4 | `POST` | `/api/auth/mfa/verify` | Run only when login returns mfa_required and setup_required is false. Use the same client_type as login. |
| 5 | `POST` | `/api/auth/mfa/setup/init` | Run only when login returns setup_required true. |
| 6 | `POST` | `/api/auth/mfa/setup/verify` | Finish first-time MFA enrollment, then call login again. |
| 7 | `POST` | `/api/refresh` | Exchange the refresh token after the access token expires. |
| 8 | `GET` | `/api/me` | Profile, permissions, and the plant or warehouse scope used by later calls. |

## 02 Lookups

Reference data shared by the warehouse screens. Run after Auth so later folders receive ids and codes from these responses.

| Step | Method | Path | What to send |
|------|--------|------|----------------|
| 1 | `GET` | `/api/admin/warehouses` | Warehouse list used by physical scan and warehouse transfer. |
| 2 | `GET` | `/api/admin/storage-locations` | Storage locations used by storage-location transfer. |
| 3 | `GET` | `/api/admin/org-units` | Plants. The warehouse-transfer screen also tries GET /org-units, which is not mounted. |
| 4 | `GET` | `/api/warehouse/goods-receipts/form-options` | Plants and warehouses for physical inventory and transfer screens. |
| 5 | `GET` | `/api/warehouse/orders/form-options` | Order form options used while preparing a warehouse transfer. |
| 6 | `GET` | `/api/warehouse/reservations/form-options` | Reservation form options used while preparing a warehouse transfer. |
| 7 | `GET` | `/api/warehouse/inventory/quants` | On-hand stock. Leave bin_code empty to fill material and source bin from the first row, then set bin_code to narrow a transfer. |
| 8 | `GET` | `/api/warehouse/inventory/empty-bins` | Destination bins for putaway and bin transfer. |
| 9 | `GET` | `/api/warehouse/utils/bins/{{bin_code}}` | Resolve a scanned bin code to its id. |
| 10 | `GET` | `/api/warehouse/serials` | Serial lookup. Add search={{serial_number}} or bin_code={{from_bin_code}} to match a scan. |
| 11 | `GET` | `/api/warehouse/materials` | Material search. Add search={{material_code}} to match a scan. |
| 12 | `GET` | `/api/warehouse/drafts` | Drafts saved from the bin-transfer screen. |

## 03 Labels

Print queue, then print, then reprint. Run pending-print before print so document_id and item_id are stored.

| Step | Method | Path | What to send |
|------|--------|------|----------------|
| 1 | `GET` | `/api/warehouse/labels/pending-print` | Lines waiting to print. Stores document_id and item_id. |
| 2 | `POST` | `/api/warehouse/labels/print` | Print one pending line. Same body the print screen sends. |
| 3 | `GET` | `/api/warehouse/labels` | Printed labels. Stores label_no for reprint. |
| 4 | `POST` | `/api/warehouse/labels/reprint` | Reprint one label. reason is required. |

## 04 Putaway

The putaway screen syncs printed goods-receipt lines into tasks, scans a serial, then confirms the destination bin. Run Lookups empty-bins first so destination_bin_id is set.

| Step | Method | Path | What to send |
|------|--------|------|----------------|
| 1 | `POST` | `/api/warehouse/putaway/tasks/sync` | Create or refresh putaway tasks. The APK sends printed_only true. Stores task_id from the first task. |
| 2 | `GET` | `/api/warehouse/tasks/{{task_id}}` | Open one putaway task. |
| 3 | `POST` | `/api/warehouse/tasks/{{task_id}}/scan` | Scan a serial or barcode onto the task. |
| 4 | `POST` | `/api/warehouse/putaway/tasks/{{task_id}}/confirm` | Confirm putaway into the destination bin. |
| 5 | `POST` | `/api/warehouse/tasks/{{task_id}}/unscan` | Remove a serial scanned onto the task. Skip this on the happy path. |

## 05 Issue

Issue against an order or a reservation, create pick tasks, then confirm the pick. Run list orders or list reservations first. Create only one of the two issue documents unless you mean to test both.

| Step | Method | Path | What to send |
|------|--------|------|----------------|
| 1 | `GET` | `/api/warehouse/orders` | Orders available to issue. Stores order_id. |
| 2 | `GET` | `/api/warehouse/orders/{{order_id}}` | Order detail, including line ids. |
| 3 | `GET` | `/api/warehouse/reservations` | Reservations available to issue. Stores reservation_id. |
| 4 | `GET` | `/api/warehouse/reservations/{{reservation_id}}` | Reservation detail, including line ids. |
| 5 | `GET` | `/api/warehouse/issues/orders` | Open issue documents created from orders. |
| 6 | `GET` | `/api/warehouse/issues/reservations` | Open issue documents created from reservations. |
| 7 | `POST` | `/api/warehouse/orders/{{order_id}}/issues` | Create an issue document from an order when none is open. |
| 8 | `POST` | `/api/warehouse/reservations/{{reservation_id}}/issues` | Create an issue document from a reservation when none is open. |
| 9 | `POST` | `/api/warehouse/issues/{{issue_document_id}}/tasks` | Create pick tasks for the issue document. |
| 10 | `GET` | `/api/warehouse/tasks` | Pick tasks. Stores task_id and source_bin_id. |
| 11 | `GET` | `/api/warehouse/issues/{{issue_document_id}}/candidates` | Stock the picker can take for this issue. |
| 12 | `POST` | `/api/warehouse/tasks/{{task_id}}/confirm-pick` | Confirm the pick. Add serial_numbers when the material is serial managed. |

## 06 Return

Return issued stock to a bin, then confirm the return document. Run the order trio or the reservation trio, not both, unless you intend to post two returns.

| Step | Method | Path | What to send |
|------|--------|------|----------------|
| 1 | `POST` | `/api/warehouse/orders/{{order_id}}/returns` | Create a return against an order line. |
| 2 | `GET` | `/api/warehouse/returns/orders/{{return_document_id}}/items` | Open lines on the order return document. |
| 3 | `POST` | `/api/warehouse/orders/{{order_id}}/returns/{{return_document_id}}/confirm` | Confirm the order return. item_ids empty confirms every open line. |
| 4 | `POST` | `/api/warehouse/reservations/{{reservation_id}}/returns` | Create a return against a reservation line. |
| 5 | `GET` | `/api/warehouse/returns/reservations/{{return_document_id}}/items` | Open lines on the reservation return document. |
| 6 | `POST` | `/api/warehouse/reservations/{{reservation_id}}/returns/{{return_document_id}}/confirm` | Confirm the reservation return. |

## 07 Bin transfer

Move stock from one bin to another. Run Lookups first so from_bin_code, to_bin_code, material_code, and quant_id are filled. These calls post inventory.

| Step | Method | Path | What to send |
|------|--------|------|----------------|
| 1 | `POST` | `/api/warehouse/transfers/bin-to-bin/execute` | Transfer one quant. Same body the bin-transfer screen sends. |
| 2 | `POST` | `/api/warehouse/transfers/bin-to-bin/batch-execute` | Transfer several lines in one posting. |
| 3 | `POST` | `/api/warehouse/drafts` | Save an in-progress bin transfer. Does not move stock. |

## 08 Storage location transfer

Create a storage-location transfer, then confirm it. The APK always does both.

| Step | Method | Path | What to send |
|------|--------|------|----------------|
| 1 | `POST` | `/api/warehouse/utils/validate` | Validate a scan before the transfer is posted. |
| 2 | `POST` | `/api/warehouse/transfers/storage-location-to-storage-location` | Create the transfer document. Stores storage_transfer_document_id. |
| 3 | `POST` | `/api/warehouse/transfers/storage-location-to-storage-location/{{storage_transfer_document_id}}/confirm` | Confirm the transfer. The APK also sends serial_numbers; this model keeps item_ids and remarks. |

## 09 Plant and warehouse transfer

Dispatch stock to another plant or warehouse. The APK posts the document and does not call confirm. Confirm is here for a document that stays open.

| Step | Method | Path | What to send |
|------|--------|------|----------------|
| 1 | `POST` | `/api/warehouse/transfers/plant-to-plant` | Dispatch the transfer. Stores plant_transfer_document_id. |
| 2 | `POST` | `/api/warehouse/transfers/plant-to-plant/{{plant_transfer_document_id}}/confirm` | Confirm only when the create response is still open. The APK does not call this. |

## 10 Physical scan

Open a scan session, add a line, update it, then complete it. Delete line and delete session discard work; skip them on the happy path.

| Step | Method | Path | What to send |
|------|--------|------|----------------|
| 1 | `GET` | `/api/warehouse/physical-scan/sessions` | Existing scan sessions. |
| 2 | `POST` | `/api/warehouse/physical-scan/sessions` | Start a session. Stores session_id. |
| 3 | `GET` | `/api/warehouse/physical-scan/sessions/{{session_id}}` | Session with its lines. |
| 4 | `POST` | `/api/warehouse/physical-scan/sessions/{{session_id}}/lines` | Add a counted line. Stores line_id. |
| 5 | `PATCH` | `/api/warehouse/physical-scan/sessions/{{session_id}}/lines/{{line_id}}` | Replace the counted quantity on a line. |
| 6 | `POST` | `/api/warehouse/physical-scan/sessions/{{session_id}}/complete` | Close the session. |
| 7 | `GET` | `/api/warehouse/physical-scan/sessions/{{session_id}}/report` | Session report. |
| 8 | `DELETE` | `/api/warehouse/physical-scan/sessions/{{session_id}}/lines/{{line_id}}` | Remove one line. Skip this if you already completed the session. |
| 9 | `DELETE` | `/api/warehouse/physical-scan/sessions/{{session_id}}` | Delete the session. Skip this unless you mean to discard it. |

## 11 Physical inventory

Count document lifecycle: create, generate book lines, count, recount, submit, approve or reject, then post. Submit uses the live path /submit-approval. The APK currently calls /submit-for-approval, which is not mounted.

| Step | Method | Path | What to send |
|------|--------|------|----------------|
| 1 | `GET` | `/api/warehouse/inventory-count/documents` | Count documents. |
| 2 | `POST` | `/api/warehouse/inventory-count/documents` | Create a count document. Stores pi_document_id. |
| 3 | `GET` | `/api/warehouse/inventory-count/documents/{{pi_document_id}}` | Count document header. |
| 4 | `POST` | `/api/warehouse/inventory-count/documents/{{pi_document_id}}/generate-items` | Build book-quantity lines. |
| 5 | `POST` | `/api/warehouse/inventory-count/documents/{{pi_document_id}}/start-counting` | Move the document to counting. |
| 6 | `GET` | `/api/warehouse/inventory-count/documents/{{pi_document_id}}/items` | Count lines. Stores pi_item_id. |
| 7 | `POST` | `/api/warehouse/inventory-count/documents/{{pi_document_id}}/save-counts` | Save first-count quantities. |
| 8 | `POST` | `/api/warehouse/inventory-count/items/{{pi_item_id}}/count` | Count a single line. |
| 9 | `POST` | `/api/warehouse/inventory-count/documents/{{pi_document_id}}/recount/scan-bin` | Start recount for a bin. |
| 10 | `POST` | `/api/warehouse/inventory-count/documents/{{pi_document_id}}/recount/scan-material` | Scan a material during recount. |
| 11 | `POST` | `/api/warehouse/inventory-count/documents/{{pi_document_id}}/recount/save` | Save the recount quantity. The API field is counted_serials. The APK sends recounted_serials, which this model ignores. |
| 12 | `POST` | `/api/warehouse/inventory-count/documents/{{pi_document_id}}/recount/complete-bin` | Finish recount for one bin. |
| 13 | `POST` | `/api/warehouse/inventory-count/documents/{{pi_document_id}}/discrepancy` | Record a line that was not on the book list. |
| 14 | `POST` | `/api/warehouse/inventory-count/documents/{{pi_document_id}}/submit-approval` | Submit for approval. Live route. The APK calls /submit-for-approval instead, and that path returns 404. |
| 15 | `POST` | `/api/warehouse/inventory-count/documents/{{pi_document_id}}/approve` | Approve the count. |
| 16 | `POST` | `/api/warehouse/inventory-count/documents/{{pi_document_id}}/reject` | Reject the count. The API field is rejection_reason. The APK sends reason. |
| 17 | `POST` | `/api/warehouse/inventory-count/documents/{{pi_document_id}}/post-adjustment` | Post the inventory adjustment. This changes stock. Run it only after approve, and skip it when you rejected. |


