"""Export the WMS APK API contract and a Postman collection.

The FastAPI app is the source of truth. This script keeps only the routes the
mobile app calls, writes an OpenAPI spec, a Postman collection you can import,
and refreshes the git-native collection under postman/.

Run from the repository root (the wms folder):

    py -3 scripts/export_wms_apk_postman.py
"""

from __future__ import annotations

import copy
import json
import os
import re
import subprocess
import sys
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parents[1]
BACKEND = ROOT / "backend"
SPEC_PATH = ROOT / "postman" / "specs" / "wms-apk.openapi.yaml"
DOC_PATH = ROOT / "docs" / "WMS_APK_API.md"
IMPORT_DIR = ROOT / "docs" / "postman"
COLLECTION_JSON = IMPORT_DIR / "WMS-APK.postman_collection.json"
ENVIRONMENT_JSON = IMPORT_DIR / "WMS-APK.postman_environment.json"
ENVIRONMENT_YAML = ROOT / "postman" / "environments" / "WMS APK.environment.yaml"
COLLECTION_NAME = "WMS APK"
DEFAULT_BASE_URL = "http://185.209.229.33:9001"

CAPTURE_SCRIPT = r"""
const body = (() => {
  try { return pm.response.json(); } catch (e) { return null; }
})();
if (!body || typeof body !== 'object') return;

function save(key, value) {
  if (value === undefined || value === null || value === '') return;
  const text = String(value);
  pm.collectionVariables.set(key, text);
  try { pm.environment.set(key, text); } catch (e) {}
}

function saveIfEmpty(key, value) {
  const current = pm.collectionVariables.get(key);
  if (current !== undefined && current !== null && String(current) !== '') return;
  save(key, value);
}

function firstOf(data) {
  if (Array.isArray(data)) return data[0] || null;
  if (data && Array.isArray(data.items)) return data.items[0] || null;
  return null;
}

const url = String(pm.request.url);
const path = url.split('?')[0];
const method = String(pm.request.method || '').toUpperCase();

if (body.access_token) save('access_token', body.access_token);
if (body.refresh_token) save('refresh_token', body.refresh_token);
if (body.challenge_token) save('challenge_token', body.challenge_token);
if (body.setup_token) save('setup_token', body.setup_token);

if (path.endsWith('/me')) {
  const warehouse = Array.isArray(body.warehouses) ? body.warehouses[0] : null;
  const plant = Array.isArray(body.plants) ? body.plants[0] : null;
  if (warehouse) {
    save('warehouse_id', warehouse.id);
    save('warehouse_code', warehouse.warehouse_code);
  }
  if (plant) {
    save('plant_id', plant.id);
    save('plant_code', plant.code);
  }
}

const row = firstOf(body);
if (row && /\/labels\/pending-print$/.test(path)) {
  save('document_id', row.document_id);
  save('item_id', row.item_id || row.id || row.document_item_id);
}
if (row && /\/labels$/.test(path)) {
  save('label_no', row.label_no);
  saveIfEmpty('document_id', row.document_id);
}
if (row && /\/putaway\/tasks\/sync$/.test(path)) {
  save('task_id', row.id || row.task_id);
}
if (row && /\/warehouse\/orders$/.test(path)) {
  save('order_id', row.id);
  const line = Array.isArray(row.items) ? row.items[0] : null;
  if (line) save('order_item_id', line.id);
}
if (row && /\/warehouse\/reservations$/.test(path)) {
  save('reservation_id', row.id);
  const line = Array.isArray(row.items) ? row.items[0] : null;
  if (line) save('reservation_item_id', line.id);
}
if (row && /\/issues\/(orders|reservations)$/.test(path)) {
  save('issue_document_id', row.id);
}
if (row && /\/warehouse\/tasks$/.test(path)) {
  const tasks = Array.isArray(body) ? body : (body.items || []);
  const pick = tasks.find((task) => task && task.task_type === 'PICK') || row;
  save('task_id', pick.id);
  save('source_bin_id', pick.from_bin_id);
}
if (row && /\/inventory\/quants$/.test(path)) {
  save('quant_id', row.id);
  save('material_code', row.material_code);
  save('from_bin_code', row.bin_code);
  save('uom', row.uom);
  saveIfEmpty('batch_code', row.batch_code);
  saveIfEmpty('source_bin_id', row.bin_id);
}
if (row && /\/empty-bins$/.test(path)) {
  save('to_bin_code', row.bin_code);
  save('destination_bin_id', row.bin_id);
}
if (row && /\/admin\/warehouses$/.test(path)) {
  save('warehouse_id', row.id);
  save('warehouse_code', row.warehouse_code || row.code);
}
if (row && /\/admin\/storage-locations$/.test(path)) {
  const code = row.storage_location_code || row.code;
  save('storage_location_code', code);
  save('source_storage_location_code', code);
}
if (row && /\/admin\/org-units$/.test(path)) {
  saveIfEmpty('plant_id', row.id);
  saveIfEmpty('plant_code', row.code);
  saveIfEmpty('destination_plant_code', row.code);
}
if (row && /\/physical-scan\/sessions$/.test(path)) save('session_id', row.id);
if (row && /\/inventory-count\/documents$/.test(path)) save('pi_document_id', row.id);
if (row && /\/inventory-count\/documents\/[^/]+\/items$/.test(path)) {
  save('pi_item_id', row.id);
  save('bin_code', row.bin_code);
}
if (row && /\/serials$/.test(path)) {
  saveIfEmpty('serial_number', row.serial_no || row.serial_number);
}

if (body.id && method === 'GET' && /\/warehouse\/orders\/[^/]+$/.test(path)) {
  save('order_id', body.id);
  const line = Array.isArray(body.items) ? body.items[0] : null;
  if (line) save('order_item_id', line.id);
}
if (body.id && method === 'GET' && /\/warehouse\/reservations\/[^/]+$/.test(path)) {
  save('reservation_id', body.id);
  const line = Array.isArray(body.items) ? body.items[0] : null;
  if (line) save('reservation_item_id', line.id);
}
if (body.id && method === 'POST' && /\/physical-scan\/sessions$/.test(path)) save('session_id', body.id);
if (body.id && method === 'POST' && /\/inventory-count\/documents$/.test(path)) save('pi_document_id', body.id);
if (body.id && /\/orders\/[^/]+\/issues$/.test(path)) save('issue_document_id', body.id);
if (body.id && /\/reservations\/[^/]+\/issues$/.test(path)) save('issue_document_id', body.id);
if (body.id && method === 'POST' && /\/returns$/.test(path)) save('return_document_id', body.id);
if (body.id && /storage-location-to-storage-location$/.test(path)) save('storage_transfer_document_id', body.id);
if (body.id && method === 'POST' && /plant-to-plant$/.test(path) && !path.includes('/confirm')) {
  save('plant_transfer_document_id', body.id);
}
if (body.id && /\/drafts$/.test(path)) save('draft_id', body.id);
if (Array.isArray(body) && body[0] && /\/issues\/[^/]+\/tasks$/.test(path)) {
  save('task_id', body[0].id);
  save('source_bin_id', body[0].from_bin_id);
}
if (body.lines && body.lines.length && /\/lines$/.test(path)) {
  save('line_id', body.lines[body.lines.length - 1].id);
}
if (body.id && /\/utils\/bins\//.test(path)) {
  save('bin_id', body.id);
  save('bin_code', body.bin_code);
}
""".strip()


def call(method, path, note, *, body=None, query=None, path_vars=None, public=False):
    return {
        "method": method.lower(),
        "path": path,
        "note": note,
        "body": body,
        "query": query or {},
        "path_vars": path_vars or {},
        "public": public,
    }


FLOWS = [
    {
        "tag": "01 Auth",
        "description": "Sign in the way the APK should, then keep the access token for every later request. Run this folder first.",
        "operations": [
            call("GET", "/auth/policy", "Optional. Read MFA and captcha policy before showing login.", public=True),
            call("GET", "/auth/session-policy", "Optional. Read the idle timeout that produces 401 session_idle.", public=True),
            call(
                "POST",
                "/login",
                "APK login. Sends client_type mobile, which requires the mobile.access permission. The current APK omits client_type, so the server treats that sign-in as web.",
                public=True,
                body={
                    "username": "{{username}}",
                    "password": "{{password}}",
                    "client_type": "mobile",
                },
            ),
            call(
                "POST",
                "/auth/mfa/verify",
                "Run only when login returns mfa_required and setup_required is false. Use the same client_type as login.",
                public=True,
                body={
                    "challenge_token": "{{challenge_token}}",
                    "otp": "{{otp}}",
                    "client_type": "mobile",
                },
            ),
            call(
                "POST",
                "/auth/mfa/setup/init",
                "Run only when login returns setup_required true.",
                public=True,
                body={"setup_token": "{{setup_token}}"},
            ),
            call(
                "POST",
                "/auth/mfa/setup/verify",
                "Finish first-time MFA enrollment, then call login again.",
                public=True,
                body={"setup_token": "{{setup_token}}", "otp": "{{otp}}"},
            ),
            call(
                "POST",
                "/refresh",
                "Exchange the refresh token after the access token expires.",
                public=True,
                body={"refresh_token": "{{refresh_token}}"},
            ),
            call("GET", "/me", "Profile, permissions, and the plant or warehouse scope used by later calls."),
        ],
    },
    {
        "tag": "02 Lookups",
        "description": "Reference data shared by the warehouse screens. Run after Auth so later folders receive ids and codes from these responses.",
        "operations": [
            call("GET", "/admin/warehouses", "Warehouse list used by physical scan and warehouse transfer.", query={"limit": 200}),
            call(
                "GET",
                "/admin/storage-locations",
                "Storage locations used by storage-location transfer.",
                query={"limit": 200, "is_active": True},
            ),
            call("GET", "/admin/org-units", "Plants. The warehouse-transfer screen also tries GET /org-units, which is not mounted.", query={"type": "PLANT"}),
            call("GET", "/warehouse/goods-receipts/form-options", "Plants and warehouses for physical inventory and transfer screens."),
            call("GET", "/warehouse/orders/form-options", "Order form options used while preparing a warehouse transfer."),
            call("GET", "/warehouse/reservations/form-options", "Reservation form options used while preparing a warehouse transfer."),
            call(
                "GET",
                "/warehouse/inventory/quants",
                "On-hand stock. Leave bin_code empty to fill material and source bin from the first row, then set bin_code to narrow a transfer.",
                query={"only_positive": True, "limit": 50},
            ),
            call("GET", "/warehouse/inventory/empty-bins", "Destination bins for putaway and bin transfer.", query={"limit": 200}),
            call(
                "GET",
                "/warehouse/utils/bins/{bin_code}",
                "Resolve a scanned bin code to its id.",
                path_vars={"bin_code": "{{bin_code}}"},
            ),
            call("GET", "/warehouse/serials", "Serial lookup. Add search={{serial_number}} or bin_code={{from_bin_code}} to match a scan.", query={"limit": 20}),
            call("GET", "/warehouse/materials", "Material search. Add search={{material_code}} to match a scan.", query={"limit": 20}),
            call("GET", "/warehouse/drafts", "Drafts saved from the bin-transfer screen."),
        ],
    },
    {
        "tag": "03 Labels",
        "description": "Print queue, then print, then reprint. Run pending-print before print so document_id and item_id are stored.",
        "operations": [
            call("GET", "/warehouse/labels/pending-print", "Lines waiting to print. Stores document_id and item_id.", query={"limit": 200}),
            call(
                "POST",
                "/warehouse/labels/print",
                "Print one pending line. Same body the print screen sends.",
                body={
                    "document_id": "{{document_id}}",
                    "item_ids": ["{{item_id}}"],
                    "copies": 1,
                    "printer_name": None,
                    "label_technology": "SCANNER_CODE",
                },
            ),
            call(
                "GET",
                "/warehouse/labels",
                "Printed labels. Stores label_no for reprint.",
                query={"limit": 50},
            ),
            call(
                "POST",
                "/warehouse/labels/reprint",
                "Reprint one label. reason is required.",
                body={
                    "label_no": "{{label_no}}",
                    "reason": "Damaged Label",
                    "copies": 1,
                },
            ),
        ],
    },
    {
        "tag": "04 Putaway",
        "description": "The putaway screen syncs printed goods-receipt lines into tasks, scans a serial, then confirms the destination bin. Run Lookups empty-bins first so destination_bin_id is set.",
        "operations": [
            call(
                "POST",
                "/warehouse/putaway/tasks/sync",
                "Create or refresh putaway tasks. The APK sends printed_only true. Stores task_id from the first task.",
                query={"limit": 500, "printed_only": True},
            ),
            call(
                "GET",
                "/warehouse/tasks/{task_id}",
                "Open one putaway task.",
                path_vars={"task_id": "{{task_id}}"},
            ),
            call(
                "POST",
                "/warehouse/tasks/{task_id}/scan",
                "Scan a serial or barcode onto the task.",
                path_vars={"task_id": "{{task_id}}"},
                body={"scan_type": "SERIAL_QR", "scan_value": "{{serial_number}}"},
            ),
            call(
                "POST",
                "/warehouse/putaway/tasks/{task_id}/confirm",
                "Confirm putaway into the destination bin.",
                path_vars={"task_id": "{{task_id}}"},
                body={
                    "destination_bin_id": "{{destination_bin_id}}",
                    "storage_unit_id": None,
                    "confirmed_qty": 1,
                },
            ),
            call(
                "POST",
                "/warehouse/tasks/{task_id}/unscan",
                "Remove a serial scanned onto the task. Skip this on the happy path.",
                path_vars={"task_id": "{{task_id}}"},
                body={"scan_type": "SERIAL_QR", "scan_value": "{{serial_number}}"},
            ),
        ],
    },
    {
        "tag": "05 Issue",
        "description": "Issue against an order or a reservation, create pick tasks, then confirm the pick. Run list orders or list reservations first. Create only one of the two issue documents unless you mean to test both.",
        "operations": [
            call("GET", "/warehouse/orders", "Orders available to issue. Stores order_id.", query={"limit": 200}),
            call(
                "GET",
                "/warehouse/orders/{order_id}",
                "Order detail, including line ids.",
                path_vars={"order_id": "{{order_id}}"},
            ),
            call("GET", "/warehouse/reservations", "Reservations available to issue. Stores reservation_id.", query={"limit": 200}),
            call(
                "GET",
                "/warehouse/reservations/{reservation_id}",
                "Reservation detail, including line ids.",
                path_vars={"reservation_id": "{{reservation_id}}"},
            ),
            call("GET", "/warehouse/issues/orders", "Open issue documents created from orders.", query={"limit": 100}),
            call("GET", "/warehouse/issues/reservations", "Open issue documents created from reservations.", query={"limit": 100}),
            call(
                "POST",
                "/warehouse/orders/{order_id}/issues",
                "Create an issue document from an order when none is open.",
                path_vars={"order_id": "{{order_id}}"},
                body={"remarks": "Issued from warehouse order {{order_id}}"},
            ),
            call(
                "POST",
                "/warehouse/reservations/{reservation_id}/issues",
                "Create an issue document from a reservation when none is open.",
                path_vars={"reservation_id": "{{reservation_id}}"},
                body={"remarks": "Issued from warehouse reservation {{reservation_id}}"},
            ),
            call(
                "POST",
                "/warehouse/issues/{document_id}/tasks",
                "Create pick tasks for the issue document.",
                path_vars={"document_id": "{{issue_document_id}}"},
                body={"assigned_to_user_id": None, "priority": "NORMAL", "due_at": None},
            ),
            call("GET", "/warehouse/tasks", "Pick tasks. Stores task_id and source_bin_id.", query={"limit": 200}),
            call(
                "GET",
                "/warehouse/issues/{document_id}/candidates",
                "Stock the picker can take for this issue.",
                path_vars={"document_id": "{{issue_document_id}}"},
                query={"limit": 500},
            ),
            call(
                "POST",
                "/warehouse/tasks/{task_id}/confirm-pick",
                "Confirm the pick. Add serial_numbers when the material is serial managed.",
                path_vars={"task_id": "{{task_id}}"},
                body={
                    "source_bin_id": "{{source_bin_id}}",
                    "storage_unit_id": None,
                    "confirmed_qty": 1,
                },
            ),
        ],
    },
    {
        "tag": "06 Return",
        "description": "Return issued stock to a bin, then confirm the return document. Run the order trio or the reservation trio, not both, unless you intend to post two returns.",
        "operations": [
            call(
                "POST",
                "/warehouse/orders/{order_id}/returns",
                "Create a return against an order line.",
                path_vars={"order_id": "{{order_id}}"},
                body={
                    "to_bin_code": "{{to_bin_code}}",
                    "items": [
                        {
                            "order_item_id": "{{order_item_id}}",
                            "quantity": "{{quantity}}",
                            "to_bin_code": "{{to_bin_code}}",
                        }
                    ],
                    "remarks": "Return from warehouse order {{order_id}}",
                },
            ),
            call(
                "GET",
                "/warehouse/returns/orders/{document_id}/items",
                "Open lines on the order return document.",
                path_vars={"document_id": "{{return_document_id}}"},
            ),
            call(
                "POST",
                "/warehouse/orders/{order_id}/returns/{document_id}/confirm",
                "Confirm the order return. item_ids empty confirms every open line.",
                path_vars={"order_id": "{{order_id}}", "document_id": "{{return_document_id}}"},
                body={"item_ids": [], "remarks": "Confirmed return for order {{order_id}}"},
            ),
            call(
                "POST",
                "/warehouse/reservations/{reservation_id}/returns",
                "Create a return against a reservation line.",
                path_vars={"reservation_id": "{{reservation_id}}"},
                body={
                    "to_bin_code": "{{to_bin_code}}",
                    "items": [
                        {
                            "reservation_item_id": "{{reservation_item_id}}",
                            "quantity": "{{quantity}}",
                            "to_bin_code": "{{to_bin_code}}",
                        }
                    ],
                    "remarks": "Return from warehouse reservation {{reservation_id}}",
                },
            ),
            call(
                "GET",
                "/warehouse/returns/reservations/{document_id}/items",
                "Open lines on the reservation return document.",
                path_vars={"document_id": "{{return_document_id}}"},
            ),
            call(
                "POST",
                "/warehouse/reservations/{reservation_id}/returns/{document_id}/confirm",
                "Confirm the reservation return.",
                path_vars={
                    "reservation_id": "{{reservation_id}}",
                    "document_id": "{{return_document_id}}",
                },
                body={"item_ids": [], "remarks": "Confirmed return for reservation {{reservation_id}}"},
            ),
        ],
    },
    {
        "tag": "07 Bin transfer",
        "description": "Move stock from one bin to another. Run Lookups first so from_bin_code, to_bin_code, material_code, and quant_id are filled. These calls post inventory.",
        "operations": [
            call(
                "POST",
                "/warehouse/transfers/bin-to-bin/execute",
                "Transfer one quant. Same body the bin-transfer screen sends.",
                body={
                    "from_bin_code": "{{from_bin_code}}",
                    "to_bin_code": "{{to_bin_code}}",
                    "material_code": "{{material_code}}",
                    "quantity": 1,
                    "uom": "{{uom}}",
                    "batch_code": None,
                    "su_no": None,
                    "quant_id": "{{quant_id}}",
                    "serial_number": None,
                    "serial_numbers": None,
                    "movement_code": "WMSD-311",
                    "remarks": "",
                },
            ),
            call(
                "POST",
                "/warehouse/transfers/bin-to-bin/batch-execute",
                "Transfer several lines in one posting.",
                body={
                    "from_bin_code": "{{from_bin_code}}",
                    "to_bin_code": "{{to_bin_code}}",
                    "movement_code": "WMSD-311",
                    "remarks": "Bin transfer from mobile app",
                    "items": [
                        {
                            "material_code": "{{material_code}}",
                            "quantity": 1,
                            "uom": "{{uom}}",
                            "quant_id": "{{quant_id}}",
                        }
                    ],
                },
            ),
            call(
                "POST",
                "/warehouse/drafts",
                "Save an in-progress bin transfer. Does not move stock.",
                body={
                    "transaction_type": "BIN_TRANSFER",
                    "status": "DRAFT",
                    "source_bin_code": "{{from_bin_code}}",
                    "destination_bin_code": "{{to_bin_code}}",
                    "material_code": "{{material_code}}",
                    "quantity": 1,
                    "current_step": "SCAN_DESTINATION",
                },
            ),
        ],
    },
    {
        "tag": "08 Storage location transfer",
        "description": "Create a storage-location transfer, then confirm it. The APK always does both.",
        "operations": [
            call(
                "POST",
                "/warehouse/utils/validate",
                "Validate a scan before the transfer is posted.",
                body={
                    "process_type": "STORAGE_LOCATION_TRANSFER",
                    "scan_type": "BIN",
                    "scan_value": "{{from_bin_code}}",
                },
            ),
            call(
                "POST",
                "/warehouse/transfers/storage-location-to-storage-location",
                "Create the transfer document. Stores storage_transfer_document_id.",
                body={
                    "source_storage_location_code": "{{source_storage_location_code}}",
                    "destination_storage_location_code": "{{destination_storage_location_code}}",
                    "source_warehouse_code": "{{warehouse_code}}",
                    "destination_warehouse_code": "{{warehouse_code}}",
                    "movement_code": "WMSD-311",
                    "remarks": "Storage Location Transfer via Mobile",
                    "items": [
                        {
                            "material_code": "{{material_code}}",
                            "quantity": 1,
                            "uom": "{{uom}}",
                            "from_bin_code": "{{from_bin_code}}",
                            "to_bin_code": "{{to_bin_code}}",
                        }
                    ],
                },
            ),
            call(
                "POST",
                "/warehouse/transfers/storage-location-to-storage-location/{document_id}/confirm",
                "Confirm the transfer. The APK also sends serial_numbers; this model keeps item_ids and remarks.",
                path_vars={"document_id": "{{storage_transfer_document_id}}"},
                body={
                    "item_ids": [],
                    "remarks": "Storage Location Transfer completed via Mobile",
                },
            ),
        ],
    },
    {
        "tag": "09 Plant and warehouse transfer",
        "description": "Dispatch stock to another plant or warehouse. The APK posts the document and does not call confirm. Confirm is here for a document that stays open.",
        "operations": [
            call(
                "POST",
                "/warehouse/transfers/plant-to-plant",
                "Dispatch the transfer. Stores plant_transfer_document_id.",
                body={
                    "from_bin_code": "{{from_bin_code}}",
                    "source_warehouse_code": "{{warehouse_code}}",
                    "destination_plant_code": "{{destination_plant_code}}",
                    "destination_warehouse_code": "{{destination_warehouse_code}}",
                    "items": [
                        {
                            "material_code": "{{material_code}}",
                            "quantity": 1,
                            "uom": "{{uom}}",
                            "from_bin_code": "{{from_bin_code}}",
                        }
                    ],
                    "reference_no": "{{reference_no}}",
                    "external_reference_no": "{{reference_no}}",
                    "remark": "Plant transfer from mobile app",
                    "remarks": "Plant transfer from mobile app",
                },
            ),
            call(
                "POST",
                "/warehouse/transfers/plant-to-plant/{document_id}/confirm",
                "Confirm only when the create response is still open. The APK does not call this.",
                path_vars={"document_id": "{{plant_transfer_document_id}}"},
                body={"item_ids": [], "remarks": "Confirmed from Postman"},
            ),
        ],
    },
    {
        "tag": "10 Physical scan",
        "description": "Open a scan session, add a line, update it, then complete it. Delete line and delete session discard work; skip them on the happy path.",
        "operations": [
            call("GET", "/warehouse/physical-scan/sessions", "Existing scan sessions.", query={"limit": 50}),
            call(
                "POST",
                "/warehouse/physical-scan/sessions",
                "Start a session. Stores session_id.",
                body={
                    "warehouse_code": "{{warehouse_code}}",
                    "plant_code": "{{plant_code}}",
                    "remarks": "Physical scan from mobile app",
                },
            ),
            call(
                "GET",
                "/warehouse/physical-scan/sessions/{session_id}",
                "Session with its lines.",
                path_vars={"session_id": "{{session_id}}"},
            ),
            call(
                "POST",
                "/warehouse/physical-scan/sessions/{session_id}/lines",
                "Add a counted line. Stores line_id.",
                path_vars={"session_id": "{{session_id}}"},
                body={
                    "bin_code": "{{bin_code}}",
                    "material_code": "{{material_code}}",
                    "uom": "{{uom}}",
                    "quantity": 1,
                    "serial_number": None,
                },
            ),
            call(
                "PATCH",
                "/warehouse/physical-scan/sessions/{session_id}/lines/{line_id}",
                "Replace the counted quantity on a line.",
                path_vars={"session_id": "{{session_id}}", "line_id": "{{line_id}}"},
                body={"quantity": 1},
            ),
            call(
                "POST",
                "/warehouse/physical-scan/sessions/{session_id}/complete",
                "Close the session.",
                path_vars={"session_id": "{{session_id}}"},
            ),
            call(
                "GET",
                "/warehouse/physical-scan/sessions/{session_id}/report",
                "Session report.",
                path_vars={"session_id": "{{session_id}}"},
            ),
            call(
                "DELETE",
                "/warehouse/physical-scan/sessions/{session_id}/lines/{line_id}",
                "Remove one line. Skip this if you already completed the session.",
                path_vars={"session_id": "{{session_id}}", "line_id": "{{line_id}}"},
            ),
            call(
                "DELETE",
                "/warehouse/physical-scan/sessions/{session_id}",
                "Delete the session. Skip this unless you mean to discard it.",
                path_vars={"session_id": "{{session_id}}"},
            ),
        ],
    },
    {
        "tag": "11 Physical inventory",
        "description": "Count document lifecycle: create, generate book lines, count, recount, submit, approve or reject, then post. Submit uses the live path /submit-approval. The APK currently calls /submit-for-approval, which is not mounted.",
        "operations": [
            call("GET", "/warehouse/inventory-count/documents", "Count documents.", query={"limit": 50}),
            call(
                "POST",
                "/warehouse/inventory-count/documents",
                "Create a count document. Stores pi_document_id.",
                body={
                    "plant_id": "{{plant_id}}",
                    "warehouse_id": "{{warehouse_id}}",
                    "freeze_book_qty": True,
                    "remarks": "Physical inventory from mobile app",
                },
            ),
            call(
                "GET",
                "/warehouse/inventory-count/documents/{document_id}",
                "Count document header.",
                path_vars={"document_id": "{{pi_document_id}}"},
            ),
            call(
                "POST",
                "/warehouse/inventory-count/documents/{document_id}/generate-items",
                "Build book-quantity lines.",
                path_vars={"document_id": "{{pi_document_id}}"},
            ),
            call(
                "POST",
                "/warehouse/inventory-count/documents/{document_id}/start-counting",
                "Move the document to counting.",
                path_vars={"document_id": "{{pi_document_id}}"},
            ),
            call(
                "GET",
                "/warehouse/inventory-count/documents/{document_id}/items",
                "Count lines. Stores pi_item_id.",
                path_vars={"document_id": "{{pi_document_id}}"},
            ),
            call(
                "POST",
                "/warehouse/inventory-count/documents/{document_id}/save-counts",
                "Save first-count quantities.",
                path_vars={"document_id": "{{pi_document_id}}"},
                body={
                    "items": [
                        {
                            "item_id": "{{pi_item_id}}",
                            "first_physical_quantity": 1,
                            "counted_serials": [],
                        }
                    ]
                },
            ),
            call(
                "POST",
                "/warehouse/inventory-count/items/{item_id}/count",
                "Count a single line.",
                path_vars={"item_id": "{{pi_item_id}}"},
                body={"counted_qty": 1},
            ),
            call(
                "POST",
                "/warehouse/inventory-count/documents/{document_id}/recount/scan-bin",
                "Start recount for a bin.",
                path_vars={"document_id": "{{pi_document_id}}"},
                body={"bin_code": "{{bin_code}}"},
            ),
            call(
                "POST",
                "/warehouse/inventory-count/documents/{document_id}/recount/scan-material",
                "Scan a material during recount.",
                path_vars={"document_id": "{{pi_document_id}}"},
                body={
                    "bin_id": "{{destination_bin_id}}",
                    "material_code_or_barcode": "{{material_code}}",
                },
            ),
            call(
                "POST",
                "/warehouse/inventory-count/documents/{document_id}/recount/save",
                "Save the recount quantity. The API field is counted_serials. The APK sends recounted_serials, which this model ignores.",
                path_vars={"document_id": "{{pi_document_id}}"},
                body={
                    "item_id": "{{pi_item_id}}",
                    "recount_quantity": 1,
                    "counted_serials": [],
                },
            ),
            call(
                "POST",
                "/warehouse/inventory-count/documents/{document_id}/recount/complete-bin",
                "Finish recount for one bin.",
                path_vars={"document_id": "{{pi_document_id}}"},
                body={"bin_id": "{{destination_bin_id}}"},
            ),
            call(
                "POST",
                "/warehouse/inventory-count/documents/{document_id}/discrepancy",
                "Record a line that was not on the book list.",
                path_vars={"document_id": "{{pi_document_id}}"},
                body={
                    "bin_id": "{{destination_bin_id}}",
                    "material_code": "{{material_code}}",
                    "physical_quantity": 1,
                },
            ),
            call(
                "POST",
                "/warehouse/inventory-count/documents/{document_id}/submit-approval",
                "Submit for approval. Live route. The APK calls /submit-for-approval instead, and that path returns 404.",
                path_vars={"document_id": "{{pi_document_id}}"},
            ),
            call(
                "POST",
                "/warehouse/inventory-count/documents/{document_id}/approve",
                "Approve the count.",
                path_vars={"document_id": "{{pi_document_id}}"},
                body={"remarks": "Approved from Postman"},
            ),
            call(
                "POST",
                "/warehouse/inventory-count/documents/{document_id}/reject",
                "Reject the count. The API field is rejection_reason. The APK sends reason.",
                path_vars={"document_id": "{{pi_document_id}}"},
                body={"rejection_reason": "Count rejected from Postman"},
            ),
            call(
                "POST",
                "/warehouse/inventory-count/documents/{document_id}/post-adjustment",
                "Post the inventory adjustment. This changes stock. Run it only after approve, and skip it when you rejected.",
                path_vars={"document_id": "{{pi_document_id}}"},
                body={"remarks": "Posted from Postman"},
            ),
        ],
    },
]


ENV_VALUES = [
    ("baseUrl", DEFAULT_BASE_URL, "default", "APK host from WMS/src/api/config.ts. No trailing slash. The collection appends /api."),
    ("username", "operator", "default", "Login identifier. The APK sends this in the email field; login also accepts username."),
    ("password", "", "secret", "Set this in Postman. Do not commit a filled-in password."),
    ("otp", "", "secret", "MFA code, only when login returns mfa_required."),
    ("access_token", "", "secret", "Filled by the login test script."),
    ("refresh_token", "", "secret", "Filled by the login test script."),
    ("challenge_token", "", "default", "Filled when MFA is required."),
    ("setup_token", "", "default", "Filled when MFA setup is required."),
    ("warehouse_id", "", "default", "Filled from GET /me or GET /admin/warehouses."),
    ("warehouse_code", "", "default", "Filled from GET /me or GET /admin/warehouses."),
    ("plant_id", "", "default", "Filled from GET /me or GET /admin/org-units."),
    ("plant_code", "", "default", "Filled from GET /me."),
    ("destination_plant_code", "", "default", "Destination plant for a plant transfer."),
    ("destination_warehouse_code", "", "default", "Destination warehouse for a plant or warehouse transfer."),
    ("storage_location_code", "", "default", "Filled from GET /admin/storage-locations."),
    ("source_storage_location_code", "", "default", "Source storage location."),
    ("destination_storage_location_code", "", "default", "Set this before a storage-location transfer."),
    ("order_id", "", "default", "Filled from GET /warehouse/orders."),
    ("order_item_id", "", "default", "Filled from the order detail."),
    ("reservation_id", "", "default", "Filled from GET /warehouse/reservations."),
    ("reservation_item_id", "", "default", "Filled from the reservation detail."),
    ("issue_document_id", "", "default", "Filled when an issue document is listed or created."),
    ("return_document_id", "", "default", "Filled when a return document is created."),
    ("task_id", "", "default", "Filled from putaway sync or the task list."),
    ("document_id", "", "default", "Goods-receipt document for label print."),
    ("item_id", "", "default", "Goods-receipt line for label print."),
    ("label_no", "", "default", "Filled from GET /warehouse/labels."),
    ("session_id", "", "default", "Physical scan session."),
    ("line_id", "", "default", "Physical scan line."),
    ("pi_document_id", "", "default", "Physical inventory document."),
    ("pi_item_id", "", "default", "Physical inventory line."),
    ("storage_transfer_document_id", "", "default", "Storage-location transfer document."),
    ("plant_transfer_document_id", "", "default", "Plant or warehouse transfer document."),
    ("draft_id", "", "default", "Saved mobile draft."),
    ("quant_id", "", "default", "Filled from inventory quants."),
    ("material_code", "", "default", "Filled from inventory quants."),
    ("serial_number", "", "default", "Filled from GET /warehouse/serials, or type a scanned value."),
    ("uom", "EA", "default", "Unit of measure. Replaced when quants return one."),
    ("quantity", "1", "default", "Quantity used by return lines."),
    ("from_bin_code", "", "default", "Source bin. Filled from quants."),
    ("to_bin_code", "", "default", "Destination bin. Filled from empty bins."),
    ("bin_code", "", "default", "Bin code for lookup and physical scan."),
    ("bin_id", "", "default", "Filled from bin lookup."),
    ("source_bin_id", "", "default", "Source bin id for confirm-pick."),
    ("destination_bin_id", "", "default", "Destination bin id for putaway confirm."),
    ("reference_no", "", "default", "Optional external reference on a plant transfer."),
    ("batch_code", "", "default", "Optional batch from the quant."),
]


def numbered_flows():
    flows = []
    for flow in FLOWS:
        operations = []
        for index, operation in enumerate(flow["operations"], start=1):
            item = dict(operation)
            item["step"] = index
            operations.append(item)
        flows.append({**flow, "operations": operations})
    return flows


def load_openapi():
    os.environ.setdefault(
        "DATABASE_URL",
        "postgresql+psycopg2://postgres:postgres@127.0.0.1:5432/warehouse_management",
    )
    sys.path.insert(0, str(BACKEND))
    from app.main import _build_prefixed_api_app

    return _build_prefixed_api_app().openapi()


def apply_examples(operation, item):
    if item["body"] is not None:
        request_body = operation.setdefault("requestBody", {"required": True, "content": {}})
        content = request_body.setdefault("content", {})
        media = content.setdefault("application/json", {})
        media["example"] = item["body"]
    wanted_query = {key: value for key, value in item["query"].items()}
    wanted_path = dict(item["path_vars"])
    for param in operation.get("parameters") or []:
        name = param.get("name")
        if param.get("in") == "query" and name in wanted_query:
            param["example"] = wanted_query.pop(name)
        if param.get("in") == "path" and name in wanted_path:
            param["example"] = wanted_path.pop(name)
    missing = [f"query {name}" for name in wanted_query] + [f"path {name}" for name in wanted_path]
    return missing


def build_spec(raw):
    flows = numbered_flows()
    selected = {}
    missing_routes = []
    missing_params = []
    for flow in flows:
        for item in flow["operations"]:
            path_item = raw["paths"].get(item["path"])
            operation = None if not path_item else path_item.get(item["method"])
            if operation is None:
                missing_routes.append(f"{item['method'].upper()} {item['path']}")
                continue
            operation = copy.deepcopy(operation)
            operation["tags"] = [flow["tag"]]
            note = f"Step {item['step']}. {item['note']}"
            previous = operation.get("description") or ""
            operation["description"] = note if not previous else f"{note}\n\n{previous}"
            if item["public"]:
                operation["security"] = []
            else:
                operation["security"] = [{"HTTPBearer": []}]
            missing_params.extend(
                f"{item['method'].upper()} {item['path']} ({name})" for name in apply_examples(operation, item)
            )
            selected.setdefault(item["path"], {})[item["method"]] = operation
    if missing_routes:
        raise SystemExit("APK routes missing from the backend OpenAPI spec:\n" + "\n".join(missing_routes))
    spec = {
        "openapi": raw.get("openapi", "3.1.0"),
        "info": {
            "title": "WMS APK API",
            "version": raw.get("info", {}).get("version", "1.0.0"),
            "description": spec_description(flows),
        },
        "servers": [
            {
                "url": "{baseUrl}/api",
                "variables": {
                    "baseUrl": {
                        "default": DEFAULT_BASE_URL,
                        "description": "APK host from WMS/src/api/config.ts. No trailing slash.",
                    }
                },
            }
        ],
        "tags": [{"name": flow["tag"], "description": flow["description"]} for flow in flows],
        "paths": selected,
        "components": raw.get("components", {}),
    }
    return spec, flows, missing_params


def spec_description(flows):
    lines = [
        "HTTP contract for the WMS mobile APK (`WMS/src/api`).",
        "",
        "Every path is served under `/api`. The same routers are also mounted at the site root, which is why a few screens call `/warehouse/...` without the prefix. This collection uses `/api`.",
        "",
        "Import `docs/postman/WMS-APK.postman_collection.json` and `docs/postman/WMS-APK.postman_environment.json` into Postman. Run **01 Auth**, then **02 Lookups**, then the warehouse folder you want to test. The collection test script stores ids from each response.",
        "",
        "Regenerate after a backend or APK client change:",
        "",
        "```",
        "py -3 scripts/export_wms_apk_postman.py",
        "```",
        "",
        "Transfers, picks, returns, and post-adjustment change warehouse stock.",
    ]
    return "\n".join(lines)


def write_spec(spec):
    SPEC_PATH.parent.mkdir(parents=True, exist_ok=True)
    SPEC_PATH.write_text(
        yaml.safe_dump(spec, sort_keys=False, allow_unicode=True, width=100000),
        encoding="utf-8",
    )


def write_doc(flows, missing_params):
    rows = []
    for flow in flows:
        rows.append(f"## {flow['tag']}")
        rows.append("")
        rows.append(flow["description"])
        rows.append("")
        rows.append("| Step | Method | Path | What to send |")
        rows.append("|------|--------|------|----------------|")
        for item in flow["operations"]:
            path = "/api" + item["path"]
            for name, value in item["path_vars"].items():
                path = path.replace("{" + name + "}", value)
            note = item["note"].replace("|", "\\|")
            rows.append(f"| {item['step']} | `{item['method'].upper()}` | `{path}` | {note} |")
        rows.append("")
    param_note = ""
    if missing_params:
        param_note = "\n".join(
            ["", "These catalog examples did not match a live parameter and were not applied:", ""]
            + [f"- `{item}`" for item in missing_params]
        )
    text = f"""# WMS APK API

Postman collection for the mobile app in `WMS/`. It follows the calls in `WMS/src/api` and the request bodies those screens send. Schemas come from the FastAPI app, so response fields stay aligned with the backend.

Import these two files into Postman:

- `docs/postman/WMS-APK.postman_collection.json`
- `docs/postman/WMS-APK.postman_environment.json`

Set **password** on the environment, select the environment, then run folders from the top. **01 Auth** stores the bearer token. **02 Lookups** stores warehouse, stock, and bin ids. Later folders reuse those variables. A test script on the collection updates them after every response.

The default host is `{DEFAULT_BASE_URL}`, which is `BASE_URL` in `WMS/src/api/config.ts`. Change `baseUrl` if you are pointed at another server. Do not put a trailing slash on it, and do not add `/api` — the collection adds that.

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
| Everything else | `Authorization: Bearer {{{{access_token}}}}` |

Login in this collection sends `client_type: mobile`. The account needs `mobile.access` (a superuser skips that check). The APK login screen currently sends only username and password, so the server treats it as a web login and does not check `mobile.access`.

A 401 with `session_idle` means the idle timeout from `GET /auth/session-policy` elapsed. A 403 names a missing warehouse permission.

## Differences from the current APK

| APK call | Live API | What the collection does |
|----------|----------|--------------------------|
| `POST /login` without `client_type` | Defaults to `web` | Sends `client_type: mobile` |
| `POST .../inventory-count/documents/{{id}}/submit-for-approval` | Not mounted | Calls `.../submit-approval` |
| Recount body field `recounted_serials` | Field is `counted_serials` | Sends `counted_serials` |
| Reject body field `reason` | Field is `rejection_reason` | Sends `rejection_reason` |
| `GET /org-units` | Not mounted | Calls `GET /admin/org-units?type=PLANT` |
| Some screens call `/warehouse/...` with no `/api` prefix | Same routers are mounted at `/` and `/api` | Uses `/api`, matching `endpoints.ts` |

## Flows

{chr(10).join(rows)}
{param_note}
"""
    DOC_PATH.parent.mkdir(parents=True, exist_ok=True)
    DOC_PATH.write_text(text, encoding="utf-8")


def render_query(query):
    rendered = {}
    for key, value in query.items():
        if value is True:
            rendered[key] = "true"
        elif value is False:
            rendered[key] = "false"
        else:
            rendered[key] = str(value)
    return rendered


def postman_url(item):
    path = item["path"]
    for name, value in item["path_vars"].items():
        path = path.replace("{" + name + "}", value)
    path = re.sub(r"\{([^{}]+)\}", r"{{\1}}", path)
    url = "{{baseUrl}}/api" + path
    rendered = render_query(item["query"])
    if rendered:
        url += "?" + "&".join(f"{key}={value}" for key, value in rendered.items())
    return url


def request_item(item):
    name = f"{item['step']:02d} {item['method'].upper()} {item['path']}"
    request = {
        "method": item["method"].upper(),
        "header": [
            {"key": "Accept", "value": "application/json"},
            {"key": "Content-Type", "value": "application/json"},
        ],
        "url": postman_url(item),
        "description": item["note"],
    }
    if item["public"]:
        request["auth"] = {"type": "noauth"}
    if item["body"] is not None:
        request["body"] = {
            "mode": "raw",
            "raw": json.dumps(item["body"], indent=2),
            "options": {"raw": {"language": "json"}},
        }
    return {"name": name, "request": request}


def write_collection_json(flows):
    IMPORT_DIR.mkdir(parents=True, exist_ok=True)
    collection = {
        "info": {
            "name": COLLECTION_NAME,
            "description": "WMS mobile APK flows. Run 01 Auth, then 02 Lookups, then the folder you want to test. See docs/WMS_APK_API.md.",
            "schema": "https://schema.getpostman.com/json/collection/v2.1.0/collection.json",
        },
        "auth": {
            "type": "bearer",
            "bearer": [{"key": "token", "value": "{{access_token}}", "type": "string"}],
        },
        "event": [
            {
                "listen": "test",
                "script": {
                    "type": "text/javascript",
                    "exec": CAPTURE_SCRIPT.splitlines(),
                },
            }
        ],
        "variable": [
            {"key": key, "value": value, "type": kind}
            for key, value, kind, _description in ENV_VALUES
        ],
        "item": [
            {
                "name": flow["tag"],
                "description": flow["description"],
                "item": [request_item(item) for item in flow["operations"]],
            }
            for flow in flows
        ],
    }
    COLLECTION_JSON.write_text(json.dumps(collection, indent=2), encoding="utf-8")


def write_environment_json():
    environment = {
        "name": COLLECTION_NAME,
        "values": [
            {
                "key": key,
                "value": value,
                "type": kind,
                "enabled": True,
                "description": description,
            }
            for key, value, kind, description in ENV_VALUES
        ],
    }
    ENVIRONMENT_JSON.write_text(json.dumps(environment, indent=2), encoding="utf-8")


def write_environment_yaml():
    ENVIRONMENT_YAML.parent.mkdir(parents=True, exist_ok=True)
    document = {
        "name": COLLECTION_NAME,
        "values": [
            {
                "key": key,
                "value": value,
                "enabled": True,
                "type": kind,
                "description": description,
            }
            for key, value, kind, description in ENV_VALUES
        ],
    }
    ENVIRONMENT_YAML.write_text(
        yaml.safe_dump(document, sort_keys=False, allow_unicode=True, width=100000),
        encoding="utf-8",
    )


def run_postman(args):
    completed = subprocess.run(
        ["postman", *args],
        cwd=ROOT,
        text=True,
        capture_output=True,
    )
    output = (completed.stdout or "") + (completed.stderr or "")
    return completed.returncode, output


def ensure_postman_binding():
    resources = ROOT / ".postman" / "resources.yaml"
    if resources.exists():
        return 0, "binding already present"
    code, output = run_postman(
        ["init", "--json", "--no-fetch", "--spec", str(SPEC_PATH.relative_to(ROOT)).replace("\\", "/")]
    )
    if code not in (0, 5):
        raise SystemExit(f"postman init failed ({code})\n{output}")
    return code, output


def generate_v3_collection():
    code, output = run_postman(
        [
            "spec",
            "generate",
            "collection",
            str(SPEC_PATH.relative_to(ROOT)).replace("\\", "/"),
            "-n",
            COLLECTION_NAME,
            "--folder-strategy",
            "Tags",
            "--force",
        ]
    )
    if code != 0:
        raise SystemExit(f"postman spec generate collection failed ({code})\n{output}")
    return output


def collection_dir():
    direct = ROOT / "postman" / "collections" / COLLECTION_NAME
    if direct.exists():
        return direct
    matches = list((ROOT / "postman" / "collections").glob("*/.resources/definition.yaml"))
    if len(matches) == 1:
        return matches[0].parents[1]
    raise SystemExit("Could not find the generated WMS APK collection directory")


def normalize_generated_url(url):
    path = str(url).split("?")[0]
    path = re.sub(r"\{\{baseUrl\}\}", "", path)
    path = re.sub(r"^https?://[^/]+", "", path)
    if path.startswith("/api/"):
        path = path[4:]
    elif path == "/api":
        path = "/"
    path = re.sub(r"(^|/):([A-Za-z0-9_]+)", r"\1{}", path)
    path = re.sub(r"\{\{[^}]+\}\}", "{}", path)
    path = re.sub(r"\{[^{}]+\}", "{}", path)
    if not path.startswith("/"):
        path = "/" + path
    return path


def apply_request_query(document, item):
    rendered = render_query(item["query"])
    base = str(document.get("url", "")).split("?")[0]
    document["url"] = base if not rendered else base + "?" + "&".join(
        f"{key}={value}" for key, value in rendered.items()
    )
    if rendered:
        document["queryParams"] = rendered
    else:
        document.pop("queryParams", None)


def patch_v3(flows):
    folder = collection_dir()
    definition_path = folder / ".resources" / "definition.yaml"
    definition_path.parent.mkdir(parents=True, exist_ok=True)
    definition = {}
    if definition_path.exists():
        definition = yaml.safe_load(definition_path.read_text(encoding="utf-8")) or {}
    definition["$kind"] = "collection"
    definition["name"] = COLLECTION_NAME
    definition["description"] = (
        "WMS mobile APK. Run 01 Auth, then 02 Lookups, then one warehouse folder. "
        "See docs/WMS_APK_API.md."
    )
    definition["auth"] = {
        "type": "bearer",
        "credentials": {"token": "{{access_token}}"},
    }
    definition["scripts"] = [
        {"type": "http:afterResponse", "language": "text/javascript", "code": CAPTURE_SCRIPT}
    ]
    definition["variables"] = [
        {"key": key, "value": value, "description": description}
        for key, value, _kind, description in ENV_VALUES
    ]
    definition_path.write_text(
        yaml.safe_dump(definition, sort_keys=False, allow_unicode=True, width=100000),
        encoding="utf-8",
    )

    catalog = {}
    for flow in flows:
        for item in flow["operations"]:
            catalog[(item["method"], normalize_generated_url(item["path"]))] = item

    patched = 0
    unmatched = []
    for request_path in folder.rglob("*.request.yaml"):
        if ".resources" in request_path.parts:
            continue
        document = yaml.safe_load(request_path.read_text(encoding="utf-8")) or {}
        key = (str(document.get("method", "")).lower(), normalize_generated_url(document.get("url", "")))
        item = catalog.get(key)
        if item is None:
            unmatched.append(f"{key[0].upper()} {document.get('url')}")
            continue
        document["order"] = item["step"] * 1000
        if item["public"]:
            document["auth"] = {"type": "noauth"}
        elif isinstance(document.get("auth"), dict):
            credentials = document["auth"].get("credentials")
            if isinstance(credentials, dict):
                credentials["token"] = "{{access_token}}"
            else:
                document["auth"] = {
                    "type": "bearer",
                    "credentials": {"token": "{{access_token}}"},
                }
        apply_request_query(document, item)
        path_variables = document.get("pathVariables") or []
        if isinstance(path_variables, dict):
            for key, value in path_variables.items():
                if key not in item["path_vars"]:
                    continue
                if isinstance(value, dict):
                    value["value"] = item["path_vars"][key]
                else:
                    path_variables[key] = item["path_vars"][key]
        else:
            for param in path_variables:
                if isinstance(param, dict) and param.get("key") in item["path_vars"]:
                    param["value"] = item["path_vars"][param["key"]]
        request_path.write_text(
            yaml.safe_dump(document, sort_keys=False, allow_unicode=True, width=100000),
            encoding="utf-8",
        )
        patched += 1
    return folder, patched, unmatched


def lint():
    results = []
    for args in (
        [
            "spec",
            "lint",
            str(SPEC_PATH.relative_to(ROOT)).replace("\\", "/"),
            "--issueType",
            "syntax",
            "--no-report-events",
        ],
        ["collection", "lint", str(collection_dir().relative_to(ROOT)).replace("\\", "/")],
        ["environment", "lint", str(ENVIRONMENT_YAML.parent.relative_to(ROOT)).replace("\\", "/")],
    ):
        code, output = run_postman(args)
        results.append((args[0] + " " + args[1], code, output.strip()))
    return results


def main():
    raw = load_openapi()
    spec, flows, missing_params = build_spec(raw)
    write_spec(spec)
    write_doc(flows, missing_params)
    write_collection_json(flows)
    write_environment_json()
    write_environment_yaml()
    operation_count = sum(len(flow["operations"]) for flow in flows)
    print(f"Wrote {SPEC_PATH.relative_to(ROOT)} ({operation_count} operations)")
    print(f"Wrote {DOC_PATH.relative_to(ROOT)}")
    print(f"Wrote {COLLECTION_JSON.relative_to(ROOT)}")
    init_code, _init_output = ensure_postman_binding()
    generate_output = generate_v3_collection()
    folder, patched, unmatched = patch_v3(flows)
    print(f"Generated {folder.relative_to(ROOT)} and patched {patched} requests")
    if unmatched:
        print("Unmatched generated requests:")
        for line in unmatched:
            print(f"  {line}")
    if missing_params:
        print("Examples skipped because the parameter is not on the route:")
        for line in missing_params:
            print(f"  {line}")
    lint_failed = False
    for name, code, output in lint():
        status = "ok" if code == 0 else f"failed ({code})"
        print(f"lint {name}: {status}")
        if output:
            print(output)
        lint_failed = lint_failed or code != 0
    if init_code not in (0, 5):
        lint_failed = True
    if generate_output and "error" in generate_output.lower() and lint_failed:
        print(generate_output)
    if unmatched or lint_failed:
        raise SystemExit(1)


if __name__ == "__main__":
    main()
