from __future__ import annotations

import html
import json
from datetime import date
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
DOCS_DIR = ROOT / "docs"
SOURCE_MANUAL = DOCS_DIR / "warehouse-api-test-manual.json"
SOURCE_LABEL_MANUAL = DOCS_DIR / "warehouse-label-api-test-manual.json"
OUTPUT_HTML = DOCS_DIR / "warehouse_project_flow_api_test_guide.html"


def load_json(path: Path) -> dict:
    return json.loads(path.read_text(encoding="utf-8"))


def find_endpoint_payload(manual: dict, method: str, path: str) -> dict | list | None:
    for group in manual.get("endpoint_groups", []):
        for endpoint in group.get("endpoints", []):
            if endpoint.get("method") == method and endpoint.get("path") == path:
                return endpoint.get("demo_body") or endpoint.get("body")
    return None


def find_flow_payload(manual: dict, method: str, path: str) -> dict | list | None:
    for flow in manual.get("flows", []):
        if flow.get("method") == method and flow.get("path") == path:
            return flow.get("body")
    return None


def json_block(payload: dict | list | None) -> str:
    if payload is None:
        return '<pre class="json-block">{}</pre>'
    rendered = json.dumps(payload, indent=2, ensure_ascii=True)
    return f'<pre class="json-block">{html.escape(rendered)}</pre>'


def paragraph(text: str) -> str:
    return f"<p>{html.escape(text)}</p>"


def bullet_list(items: list[str]) -> str:
    rows = "".join(f"<li>{html.escape(item)}</li>" for item in items)
    return f"<ul>{rows}</ul>"


def labeled_paragraph(label: str, value: str) -> str:
    return f"<p><strong>{html.escape(label)}:</strong> {value}</p>"


def readiness_block(title: str, lines: list[tuple[str, str]]) -> str:
    body = "".join(labeled_paragraph(label, value) for label, value in lines)
    return f"<h3>{html.escape(title)}</h3>{body}"


def table(headers: list[str], rows: list[list[str]]) -> str:
    head = "".join(f"<th>{html.escape(cell)}</th>" for cell in headers)
    body_rows = []
    for row in rows:
        body_rows.append(
            "<tr>" + "".join(f"<td>{cell}</td>" for cell in row) + "</tr>"
        )
    return (
        '<table class="data-table">'
        f"<thead><tr>{head}</tr></thead>"
        f"<tbody>{''.join(body_rows)}</tbody>"
        "</table>"
    )


def code_cell(text: str) -> str:
    return f"<code>{html.escape(text)}</code>"


def build_html() -> str:
    warehouse_manual = load_json(SOURCE_MANUAL)
    label_manual = load_json(SOURCE_LABEL_MANUAL)

    today = date(2026, 7, 1)

    login_payload = {
        "email": "supervisor@demo.com",
        "password": "ChangeMe@123",
        "client_type": "web",
    }
    org_unit_create = {
        "name": "Takeda Test Plant",
        "code": "TAKEDA-TST",
        "type": "PLANT",
        "parent_id": None,
    }
    org_unit_update = {
        "name": "Takeda Test Plant Updated",
        "code": "TAKEDA-TST",
    }
    warehouse_create = {
        "warehouse_code": "WMS-TST-WH1",
        "warehouse_name": "Warehouse Test WH1",
        "description": "Warehouse created for tester-driven flow validation",
        "plant_id": "{{plant_id}}",
    }
    warehouse_update = {
        "warehouse_name": "Warehouse Test WH1 Updated",
        "description": "Updated during tester regression",
    }
    storage_location_create = {
        "storage_location_code": "SL-TST-01",
        "storage_location_name": "Storage Location Test 01",
        "description": "Location used by test flow",
        "warehouse_id": "{{warehouse_id}}",
    }
    storage_location_update = {
        "storage_location_name": "Storage Location Test 01 Updated",
        "description": "Updated by tester",
    }
    storage_type_create = {
        "storage_type_code": "ST-TST-01",
        "storage_type_name": "Storage Type Test 01",
        "description": "Type used by test flow",
        "storage_location_id": "{{storage_location_id}}",
    }
    storage_type_update = {
        "storage_type_name": "Storage Type Test 01 Updated",
        "description": "Updated by tester",
    }
    bin_create = {
        "bin_code": "BIN-TST-01",
        "bin_name": "Bin Test 01",
        "description": "Bin used by test flow",
        "storage_type_id": "{{storage_type_id}}",
    }
    bin_update = {
        "bin_name": "Bin Test 01 Updated",
        "description": "Updated by tester",
    }

    goods_receipt_create = find_endpoint_payload(
        warehouse_manual, "POST", "/warehouse/goods-receipts"
    )
    label_print = find_flow_payload(
        label_manual, "POST", "/warehouse/labels/print"
    )
    label_reprint = {
        "label_no": "{{scanner_label_no}}",
        "reason": "Scanner label faded during handling",
        "copies": 1,
    }
    label_cancel = find_flow_payload(
        label_manual, "POST", "/warehouse/labels/cancel"
    )
    putaway_scan = find_flow_payload(
        label_manual, "POST", "/warehouse/tasks/{{pending_putaway_task_id}}/scan"
    )
    putaway_confirm = find_endpoint_payload(
        warehouse_manual, "POST", "/warehouse/putaway/tasks/{{putaway_task_id}}/confirm"
    )
    issue_task_create = find_endpoint_payload(
        warehouse_manual, "POST", "/warehouse/issues/{{issue_order_document_id}}/tasks"
    )
    issue_confirm_pick = find_endpoint_payload(
        warehouse_manual, "POST", "/warehouse/tasks/{{issue_task_id}}/confirm-pick"
    )
    return_order_create = {
        "document_no": "WMSD-RET-API-0001",
        "plant_code": "TAKEDA",
        "warehouse_code": "WMSD-WH1",
        "posting_date": "2026-07-01",
        "document_date": "2026-07-01",
        "movement_code": "WMSD-122",
        "external_reference_no": "RET-ORDER-API-0001",
        "remarks": "Return against order created from tester guide",
        "items": [
            {
                "material_code": "WMSD-MAT-002",
                "quantity": 5,
                "uom": "EA",
                "to_bin_code": "WMSD-RET-01",
                "batch_code": None,
                "su_no": None,
                "item_text": "Return against order line",
            }
        ],
    }
    return_reservation_create = {
        "document_no": "WMSD-RSR-API-0001",
        "plant_code": "TAKEDA",
        "warehouse_code": "WMSD-WH1",
        "posting_date": "2026-07-01",
        "document_date": "2026-07-01",
        "movement_code": "WMSD-122",
        "external_reference_no": "RET-RSV-API-0001",
        "remarks": "Return against reservation created from tester guide",
        "items": [
            {
                "material_code": "WMSD-MAT-001",
                "quantity": 3,
                "uom": "EA",
                "to_bin_code": "WMSD-RET-01",
                "batch_code": "WMSD-BATCH-001",
                "su_no": None,
                "item_text": "Return against reservation line",
            }
        ],
    }
    return_confirm = {
        "item_ids": [],
        "remarks": "Confirm all return items on the selected document",
    }
    supplier_return_create = {
        "document_no": "WMSD-SRET-API-0001",
        "plant_code": "TAKEDA",
        "warehouse_code": "WMSD-WH1",
        "supplier_code": "WMSD-SUP-001",
        "posting_date": "2026-07-01",
        "document_date": "2026-07-01",
        "movement_code": "WMSD-122",
        "external_reference_no": "SRET-API-REF-0001",
        "remarks": "Supplier return created from tester guide",
        "items": [
            {
                "material_code": "WMSD-MAT-003",
                "quantity": 4,
                "uom": "EA",
                "from_bin_code": "WMSD-RACK-02",
                "batch_code": "WMSD-BATCH-003",
                "su_no": None,
                "item_text": "Supplier return line",
            }
        ],
    }
    supplier_return_dispatch = {
        "item_ids": [],
        "remarks": "Dispatch all supplier return items on the selected document",
    }
    bin_transfer_create = find_endpoint_payload(
        warehouse_manual, "POST", "/warehouse/transfers/bin-to-bin"
    )
    bin_transfer_confirm = find_endpoint_payload(
        warehouse_manual,
        "POST",
        "/warehouse/transfers/bin-to-bin/{{bin_transfer_document_id}}/confirm",
    )
    plant_transfer_create = find_endpoint_payload(
        warehouse_manual, "POST", "/warehouse/transfers/plant-to-plant"
    )
    plant_transfer_confirm = find_endpoint_payload(
        warehouse_manual,
        "POST",
        "/warehouse/transfers/plant-to-plant/{{plant_transfer_document_id}}/confirm",
    )
    physical_inventory_create = find_endpoint_payload(
        warehouse_manual, "POST", "/warehouse/physical-inventory/documents"
    )
    physical_inventory_count = find_endpoint_payload(
        warehouse_manual,
        "POST",
        "/warehouse/physical-inventory/items/{{physical_inventory_item_id}}/count",
    )
    physical_inventory_verify = find_endpoint_payload(
        warehouse_manual,
        "POST",
        "/warehouse/physical-inventory/items/{{physical_inventory_item_id}}/verify",
    )

    master_crud_rows = [
        (
            "Org Units / Plants",
            [
                ("Create", "Yes"),
                ("Update", "Yes"),
                ("Delete", "Yes"),
                ("APIs", f"{code_cell('POST /admin/org-units')} | {code_cell('PATCH /admin/org-units/{id}')} | {code_cell('DELETE /admin/org-units/{id}')}"),
                ("Tester note", "Full CRUD is implemented."),
            ],
        ),
        (
            "Warehouses",
            [
                ("Create", "Yes"),
                ("Update", "Yes"),
                ("Delete", "No"),
                ("APIs", f"{code_cell('POST /admin/warehouses')} | {code_cell('PATCH /admin/warehouses/{id}')} | {code_cell('PATCH /admin/warehouses/{id}/activate')} / {code_cell('deactivate')}"),
                ("Tester note", "Use activate/deactivate instead of delete."),
            ],
        ),
        (
            "Storage Locations",
            [
                ("Create", "Yes"),
                ("Update", "Yes"),
                ("Delete", "No"),
                ("APIs", f"{code_cell('POST /admin/storage-locations')} | {code_cell('PATCH /admin/storage-locations/{id}')} | {code_cell('PATCH /admin/storage-locations/{id}/activate')} / {code_cell('deactivate')}"),
                ("Tester note", "Use activate/deactivate instead of delete."),
            ],
        ),
        (
            "Storage Types",
            [
                ("Create", "Yes"),
                ("Update", "Yes"),
                ("Delete", "No"),
                ("APIs", f"{code_cell('POST /admin/storage-types')} | {code_cell('PATCH /admin/storage-types/{id}')} | {code_cell('PATCH /admin/storage-types/{id}/activate')} / {code_cell('deactivate')}"),
                ("Tester note", "Use activate/deactivate instead of delete."),
            ],
        ),
        (
            "Bins",
            [
                ("Create", "Yes"),
                ("Update", "Yes"),
                ("Delete", "No"),
                ("APIs", f"{code_cell('POST /admin/bins')} | {code_cell('PATCH /admin/bins/{id}')} | {code_cell('PATCH /admin/bins/{id}/activate')} / {code_cell('deactivate')}"),
                ("Tester note", "Use activate/deactivate instead of delete."),
            ],
        ),
    ]

    flow_ready_rows = [
        (
            "Authentication",
            [
                ("Status", "Ready"),
                ("Ready scope", "Login and token refresh are available."),
                ("Main APIs", f"{code_cell('POST /login')} | {code_cell('POST /refresh')} | {code_cell('GET /me')}"),
                ("Tester note", "Use seeded supervisor or operator credentials."),
            ],
        ),
        (
            "Goods Receipt",
            [
                ("Status", "Ready"),
                ("Ready scope", "Create, list, detail, and Excel import are implemented."),
                ("Main APIs", f"{code_cell('POST /warehouse/goods-receipts')} | {code_cell('POST /warehouse/goods-receipts/import')}"),
                ("Tester note", "No PATCH or DELETE route."),
            ],
        ),
        (
            "Labels",
            [
                ("Status", "Ready"),
                ("Ready scope", "Print, reprint, cancel, and scan validation are implemented."),
                ("Main APIs", f"{code_cell('POST /warehouse/labels/print')} | {code_cell('POST /warehouse/labels/reprint')} | {code_cell('POST /warehouse/labels/cancel')}"),
                ("Tester note", "Cancel blocks the label in later scans."),
            ],
        ),
        (
            "PutAway",
            [
                ("Status", "Ready"),
                ("Ready scope", "Pending lookup, task sync, scan, and confirm are implemented."),
                ("Main APIs", f"{code_cell('POST /warehouse/putaway/tasks/sync')} | {code_cell('POST /warehouse/tasks/{task_id}/scan')} | {code_cell('POST /warehouse/putaway/tasks/{task_id}/confirm')}"),
                ("Tester note", "Confirm updates inventory and storage unit location."),
            ],
        ),
        (
            "Issue",
            [
                ("Status", "Ready"),
                ("Ready scope", "Issue candidate lookup, task creation, and pick confirm are implemented."),
                ("Main APIs", f"{code_cell('POST /warehouse/issues/{document_id}/tasks')} | {code_cell('POST /warehouse/tasks/{task_id}/confirm-pick')}"),
                ("Tester note", "No create/update/delete for issue documents in this tester scope."),
            ],
        ),
        (
            "Returns",
            [
                ("Status", "Ready (API)"),
                ("Ready scope", "Return order create, return reservation create, and confirm are implemented."),
                ("Main APIs", f"{code_cell('POST /warehouse/returns/orders')} | {code_cell('POST /warehouse/returns/reservations')} | {code_cell('POST /warehouse/returns/{document_id}/confirm')}"),
                ("Tester note", "Frontend page is still inquiry-only; test by API."),
            ],
        ),
        (
            "Supplier Return",
            [
                ("Status", "Ready (API)"),
                ("Ready scope", "Create and dispatch are implemented."),
                ("Main APIs", f"{code_cell('POST /warehouse/supplier-returns')} | {code_cell('POST /warehouse/supplier-returns/{document_id}/dispatch')}"),
                ("Tester note", "Frontend page is still inquiry-only; test by API."),
            ],
        ),
        (
            "Bin Transfer",
            [
                ("Status", "Ready"),
                ("Ready scope", "Create, list, detail, item list, and confirm are implemented."),
                ("Main APIs", f"{code_cell('POST /warehouse/transfers/bin-to-bin')} | {code_cell('POST /warehouse/transfers/bin-to-bin/{document_id}/confirm')}"),
                ("Tester note", "Must stay inside the same plant and warehouse."),
            ],
        ),
        (
            "Plant Transfer",
            [
                ("Status", "Ready"),
                ("Ready scope", "Create, list, detail, item list, and confirm are implemented."),
                ("Main APIs", f"{code_cell('POST /warehouse/transfers/plant-to-plant')} | {code_cell('POST /warehouse/transfers/plant-to-plant/{document_id}/confirm')}"),
                ("Tester note", "Source and destination plants must differ."),
            ],
        ),
        (
            "Physical Inventory",
            [
                ("Status", "Ready"),
                ("Ready scope", "Create document, generate items, count, and verify are implemented."),
                ("Main APIs", f"{code_cell('POST /warehouse/physical-inventory/documents')} | {code_cell('POST /warehouse/physical-inventory/items/{item_id}/count')} | {code_cell('POST /warehouse/physical-inventory/items/{item_id}/verify')}"),
                ("Tester note", "No delete endpoint in current surface."),
            ],
        ),
        (
            "Storage-Location Transfer",
            [
                ("Status", "Not Ready"),
                ("Ready scope", "No active backend execution API."),
                ("Main APIs", code_cell("No /warehouse/transfers/storage-location/* routes")),
                ("Tester note", "Still planned only."),
            ],
        ),
    ]

    seeded_rows = [
        ("Base URL", "http://localhost:3111/api", "Recommended when running docker compose."),
        ("Supervisor user", "supervisor@demo.com / ChangeMe@123", "Full warehouse_ops.* coverage."),
        ("Operator user", "operator@demo.com / ChangeMe@123", "Good for label and task flow."),
        ("Plant code", "TAKEDA", "Primary seeded plant."),
        ("Warehouse code", "WMSD-WH1", "Primary seeded warehouse."),
        ("Remote warehouse", "WMSD-WH2", "Used by plant transfer tests."),
        ("Supplier code", "WMSD-SUP-001", "Used by GR and supplier return tests."),
        ("Returns bin", "WMSD-RET-01", "Default return destination bin."),
    ]

    flow_steps = [
        "Login and save access_token and refresh_token.",
        "If seeded data is missing, create plant, warehouse, storage location, storage type, and bin through /admin/* APIs.",
        "Create a goods receipt or use seeded GR documents.",
        "Print a label, optionally reprint it, cancel one label, and verify that cancelled labels fail scan validation.",
        "Sync putaway tasks, scan the material QR, and confirm putaway to move stock into a destination bin.",
        "Review inventory quants and empty bins to validate the new stock position.",
        "Open issue documents, create pick tasks, and confirm the pick.",
        "Create return order or return reservation documents and confirm them by API.",
        "Create supplier return and dispatch it by API.",
        "Create bin transfer and plant transfer documents, then confirm each.",
        "Create a physical inventory document, generate items, count stock, and verify the counted item.",
        "Record actual IDs, payload changes, results, and pass/fail comments in the tester worksheets below.",
    ]

    variable_rows = [
        ("access_token", "From POST /login response.access_token"),
        ("refresh_token", "From POST /login response.refresh_token"),
        ("plant_id", "From GET /warehouse/goods-receipts/form-options or /admin/org-units"),
        ("warehouse_id", "From GET /warehouse/goods-receipts/form-options or /admin/warehouses"),
        ("storage_location_id", "From GET /admin/storage-locations"),
        ("storage_type_id", "From GET /admin/storage-types"),
        ("goods_receipt_document_id", "From POST /warehouse/goods-receipts or GET /warehouse/goods-receipts"),
        ("pending_item_id", "From GET /warehouse/labels/pending-print"),
        ("scanner_label_no", "From POST /warehouse/labels/print"),
        ("putaway_task_id", "From GET /warehouse/tasks?task_type=PUTAWAY"),
        ("issue_task_id", "From POST /warehouse/issues/{document_id}/tasks"),
        ("return_document_id", "From POST /warehouse/returns/orders or /reservations"),
        ("supplier_return_document_id", "From POST /warehouse/supplier-returns"),
        ("bin_transfer_document_id", "From POST /warehouse/transfers/bin-to-bin"),
        ("plant_transfer_document_id", "From POST /warehouse/transfers/plant-to-plant"),
        ("physical_inventory_document_id", "From POST /warehouse/physical-inventory/documents"),
        ("physical_inventory_item_id", "From GET /warehouse/physical-inventory/documents/{id}/items"),
    ]

    worksheet_rows = [
        "Login",
        "Create plant / warehouse prerequisites",
        "Create goods receipt",
        "Print label",
        "Scan and confirm putaway",
        "Create and confirm issue task",
        "Create and confirm return order / reservation",
        "Create and dispatch supplier return",
        "Create and confirm bin transfer",
        "Create and confirm plant transfer",
        "Create, count, and verify physical inventory",
    ]

    sections = [
        '<!DOCTYPE html><html><head><meta charset="utf-8">',
        "<title>Warehouse Project Flow API Test Guide</title>",
        """
        <style>
          @page { margin: 1in; }
          body {
            font-family: Calibri, Arial, sans-serif;
            font-size: 11pt;
            line-height: 1.35;
            color: #111111;
            margin: 0;
          }
          h1 {
            font-size: 23pt;
            color: #1f4d78;
            margin: 0 0 6pt 0;
          }
          h2 {
            font-size: 16pt;
            color: #2e74b5;
            margin: 22pt 0 8pt 0;
          }
          h3 {
            font-size: 12pt;
            color: #1f4d78;
            margin: 16pt 0 6pt 0;
          }
          p { margin: 0 0 8pt 0; }
          ul, ol { margin: 0 0 10pt 18pt; }
          li { margin: 0 0 4pt 0; }
          .subhead {
            font-size: 13pt;
            color: #444444;
            margin: 0 0 14pt 0;
          }
          .meta {
            width: 100%;
            border-collapse: collapse;
            margin: 10pt 0 14pt 0;
          }
          .meta td {
            border: 1px solid #d9e2f2;
            padding: 6pt 8pt;
            vertical-align: top;
          }
          .meta td.label {
            width: 24%;
            font-weight: bold;
            background: #eef4fb;
          }
          .data-table {
            width: 100%;
            border-collapse: collapse;
            margin: 8pt 0 14pt 0;
            table-layout: fixed;
          }
          .data-table th,
          .data-table td {
            border: 1px solid #b9c6d8;
            padding: 6pt 7pt;
            vertical-align: top;
            word-wrap: break-word;
          }
          .data-table th {
            background: #e8eef5;
            color: #17324d;
            text-align: left;
            font-weight: bold;
          }
          .callout {
            border-left: 4pt solid #2e74b5;
            background: #f4f7fb;
            padding: 9pt 12pt;
            margin: 10pt 0 14pt 0;
          }
          .json-block {
            font-family: Menlo, Consolas, "Courier New", monospace;
            font-size: 9pt;
            white-space: pre-wrap;
            border: 1px solid #d7dde6;
            background: #f7f8fa;
            padding: 10pt;
            margin: 6pt 0 14pt 0;
          }
          code {
            font-family: Menlo, Consolas, "Courier New", monospace;
            font-size: 9pt;
          }
          .tiny-note {
            color: #555555;
            font-size: 9.5pt;
          }
          .page-break {
            page-break-before: always;
          }
        </style>
        """,
        "</head><body>",
        "<h1>Warehouse Project Flow API Readiness and Tester JSON Guide</h1>",
        '<p class="subhead">Word-ready tester manual for master setup, flow readiness, request JSON, and execution logging.</p>',
        labeled_paragraph("Project", "warehouse-management-system"),
        labeled_paragraph("Prepared on", today.isoformat()),
        labeled_paragraph("Scope", "All APIs used in the warehouse project flow, plus the admin master-data APIs required for testers to create their own data."),
        labeled_paragraph("Primary purpose", "Help testers see which APIs are ready, which are partial or missing, and what JSON to send in the correct test order."),
        '<p><strong>Important:</strong> this guide is flow-focused, not a dump of every utility endpoint in the platform. It covers the APIs testers need to create data, update data, close or dispatch flow steps, and validate the end-to-end warehouse process.</p>',
        "<h2>1. Scope and Readiness Summary</h2>",
        paragraph(
            "The current backend is ready for the full warehouse process at API level: goods receipt, labels, putaway, issue, return confirmation, supplier-return dispatch, transfers, and physical inventory."
        ),
        paragraph(
            "The biggest tester caveat is UI coverage. Return pages in the current React workspace are still inquiry-oriented even though the return APIs are now implemented. Storage-location transfer remains planned and does not have an active backend route."
        ),
        "".join(readiness_block(title, lines) for title, lines in master_crud_rows),
        "".join(readiness_block(title, lines) for title, lines in flow_ready_rows),
        "<h2>2. Proper Project Flow for API Testing</h2>",
        paragraph(
            "Follow the order below during testing. This prevents false failures caused by missing prerequisites or missing IDs from earlier steps."
        ),
        bullet_list(flow_steps),
        "<h2>3. Seeded Environment and Recommended Test References</h2>",
        paragraph(
            "Use the seeded demo references below unless the test case explicitly requires tester-created master data."
        ),
        "".join(
            readiness_block(
                title,
                [("Recommended value", value), ("Usage", usage)],
            )
            for title, value, usage in seeded_rows
        ),
        '<p class="tiny-note">Existing JSON manuals under <code>docs/warehouse-api-test-manual.json</code> and <code>docs/warehouse-label-api-test-manual.json</code> are still useful, but this guide supersedes older notes that described returns as API-incomplete.</p>',
        '<div class="page-break"></div>',
        "<h2>4. JSON Library for Testers</h2>",
        paragraph(
            "Copy these request bodies directly into Postman, Swagger, Bruno, or any API client. Replace placeholders wrapped in double braces with actual values captured during your run."
        ),
        "<h3>4.1 Authentication</h3>",
        json_block(login_payload),
        "<h3>4.2 Create Plant / Org Unit</h3>",
        json_block(org_unit_create),
        "<h3>4.3 Update Plant / Org Unit</h3>",
        json_block(org_unit_update),
        "<h3>4.4 Create Warehouse</h3>",
        json_block(warehouse_create),
        "<h3>4.5 Update Warehouse</h3>",
        json_block(warehouse_update),
        "<h3>4.6 Create Storage Location</h3>",
        json_block(storage_location_create),
        "<h3>4.7 Update Storage Location</h3>",
        json_block(storage_location_update),
        "<h3>4.8 Create Storage Type</h3>",
        json_block(storage_type_create),
        "<h3>4.9 Update Storage Type</h3>",
        json_block(storage_type_update),
        "<h3>4.10 Create Bin</h3>",
        json_block(bin_create),
        "<h3>4.11 Update Bin</h3>",
        json_block(bin_update),
        '<div class="page-break"></div>',
        "<h3>4.12 Create Goods Receipt</h3>",
        json_block(goods_receipt_create),
        "<h3>4.13 Print Label</h3>",
        json_block(label_print),
        "<h3>4.14 Reprint Label</h3>",
        json_block(label_reprint),
        "<h3>4.15 Cancel Label</h3>",
        json_block(label_cancel),
        "<h3>4.16 Scan PutAway Task</h3>",
        json_block(putaway_scan),
        "<h3>4.17 Confirm PutAway Task</h3>",
        json_block(putaway_confirm),
        "<h3>4.18 Create Issue Task</h3>",
        json_block(issue_task_create),
        "<h3>4.19 Confirm Pick Task</h3>",
        json_block(issue_confirm_pick),
        '<div class="page-break"></div>',
        "<h3>4.20 Create Return Against Order</h3>",
        json_block(return_order_create),
        "<h3>4.21 Create Return Against Reservation</h3>",
        json_block(return_reservation_create),
        "<h3>4.22 Confirm Return Document</h3>",
        json_block(return_confirm),
        "<h3>4.23 Create Supplier Return</h3>",
        json_block(supplier_return_create),
        "<h3>4.24 Dispatch Supplier Return</h3>",
        json_block(supplier_return_dispatch),
        "<h3>4.25 Create Bin-to-Bin Transfer</h3>",
        json_block(bin_transfer_create),
        "<h3>4.26 Confirm Bin-to-Bin Transfer</h3>",
        json_block(bin_transfer_confirm),
        "<h3>4.27 Create Plant-to-Plant Transfer</h3>",
        json_block(plant_transfer_create),
        "<h3>4.28 Confirm Plant-to-Plant Transfer</h3>",
        json_block(plant_transfer_confirm),
        '<div class="page-break"></div>',
        "<h3>4.29 Create Physical Inventory Document</h3>",
        json_block(physical_inventory_create),
        "<h3>4.30 Count Physical Inventory Item</h3>",
        json_block(physical_inventory_count),
        "<h3>4.31 Verify Physical Inventory Item</h3>",
        json_block(physical_inventory_verify),
        "<h2>5. Not Ready or Partial Items</h2>",
        bullet_list(
            [
                "Storage-location-to-storage-location transfer is still planned and has no active backend execution route.",
                "Warehouse, storage location, storage type, and bin masters do not expose DELETE; testers should use activate/deactivate behavior where supported.",
                "Goods receipt, issue, return, transfer, and physical inventory flows are action-driven. They do not expose generic PATCH or DELETE APIs in the active surface.",
                "Return pages in the current workspace UI are still read-only from the tester perspective even though the API layer is now ready.",
                "Goods receipt import requires a real .xlsx file downloaded from the import-template endpoint.",
            ]
        ),
        "<h2>6. Variable Capture Worksheet</h2>",
        paragraph(
            "Fill this table while testing. It prevents confusion when later steps require IDs collected from earlier responses."
        ),
        "".join(
            readiness_block(
                variable,
                [("Tester value", "______________________________"), ("Where it comes from", source)],
            )
            for variable, source in variable_rows
        ),
        "<h2>7. Test Execution Log</h2>",
        paragraph(
            "Use this worksheet during execution so the same Word file doubles as the live tester log."
        ),
        "".join(
            readiness_block(
                f"Step {index}",
                [
                    ("Test action", name),
                    ("Actual endpoint or ID", "____________________________________________"),
                    ("Expected result", "____________________________________________"),
                    ("Pass / Fail", "____________________________________________"),
                    ("Tester notes", "____________________________________________"),
                ],
            )
            for index, name in enumerate(worksheet_rows, start=1)
        ),
        "<h2>8. Quick Endpoint Checklist</h2>",
        bullet_list(
            [
                "Auth: POST /login returns access_token and refresh_token.",
                "Master Data: POST and PATCH calls work for plant, warehouse, storage location, storage type, and bin.",
                "Inbound: POST /warehouse/goods-receipts creates a document and GET detail returns item rows.",
                "Labels: Print, reprint, and cancel behave correctly and cancelled labels fail scan validation.",
                "PutAway: Task scan plus confirm updates inventory and storage unit location.",
                "Issue: Task create plus confirm-pick reduces source stock.",
                "Returns: Return order or reservation create plus confirm adds stock into the return destination bin.",
                "Supplier Return: Create plus dispatch removes source stock.",
                "Transfers: Bin and plant transfer create plus confirm move stock correctly.",
                "Physical Inventory: Create plus generate items plus count plus verify complete without error.",
                "Known gap: Storage-location transfer remains not available.",
            ]
        ),
        "</body></html>",
    ]

    return "".join(sections)


def main() -> None:
    OUTPUT_HTML.write_text(build_html(), encoding="utf-8")
    print(f"Wrote {OUTPUT_HTML}")


if __name__ == "__main__":
    main()
