"""Generate transfer-order test instructions and collections without making API calls."""
from __future__ import annotations

import copy
import json
import os
from pathlib import Path
import re
import sys
import uuid
from urllib.parse import parse_qsl

import yaml

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "docs/test-data"
BASE = "http://127.0.0.1:9006"
PREFIX = "/warehouse/transfer-orders"
SPEC = ROOT / "postman/specs/transfer-orders.openapi.yaml"
V3 = ROOT / "postman/collections/WMS Transfer Orders"
os.environ["DATABASE_URL"] = "sqlite:////tmp/wms-transfer-guide-unused.sqlite"
sys.path.insert(0, str(ROOT / "backend"))

from fastapi import FastAPI
from modules.platform.auth.schema import LoginRequest
from modules.warehouse.routers.transfer_orders_router import router
from modules.warehouse.transfer_order_schema import DestinationScan, Execute, OrderCreate, Receipt, ScanCreate


CONFIG = {
    "base_url": BASE, "web_token": "", "mobile_token": "", "receiver_token": "",
    "source_warehouse_code": "P01-WH01", "source_storage_location_code": "ENP-SL02",
    "source_bin_code": "BIN_05", "material_code": "EP1011", "uom": "UNIT", "quantity": "1",
    "source_quant_id": "",
    "bin_destination_bin_code": "BIN_03",
    "sl_destination_storage_location_code": "ENP-SL01", "sl_destination_bin_code": "BIN_01",
    "warehouse_destination_warehouse_code": "P01-WH02",
    "warehouse_destination_storage_location_code": "ENP-SL03", "warehouse_destination_bin_code": "BIN_07",
    "plant_destination_plant_code": "P02",
    "plant_destination_warehouse_code": "P02-WH01",
    "plant_destination_storage_location_code": "ENP-SL05", "plant_destination_bin_code": "BIN_09",
}
SCENARIOS = [
    ("bin", "BIN", "{{source_warehouse_code}}", "{{source_storage_location_code}}", "{{bin_destination_bin_code}}"),
    ("sl", "STORAGE_LOCATION", "{{source_warehouse_code}}", "{{sl_destination_storage_location_code}}", "{{sl_destination_bin_code}}"),
    ("warehouse", "WAREHOUSE", "{{warehouse_destination_warehouse_code}}", "{{warehouse_destination_storage_location_code}}", "{{warehouse_destination_bin_code}}"),
    ("plant", "PLANT", "{{plant_destination_warehouse_code}}", "{{plant_destination_storage_location_code}}", "{{plant_destination_bin_code}}"),
]
REQUESTS: list[dict] = []


def var(name):
    return "{{" + name + "}}"


def plan(kind, destination_wh, destination_sl, *, edited=False):
    result = {
        "transfer_type": kind,
        "source_warehouse_code": var("source_warehouse_code"),
        "destination_warehouse_code": destination_wh,
        "source_storage_location_code": var("source_storage_location_code"),
        "destination_storage_location_code": destination_sl,
        "remarks": "API test - " + kind + (" - edited draft" if edited else ""),
        "items": [{
            "source_bin_code": var("source_bin_code"), "material_code": var("material_code"),
            "quantity": var("quantity"), "uom": var("uom"),
        }],
    }
    if kind in ("WAREHOUSE", "PLANT"):
        result["source_storage_location_codes"] = [var("source_storage_location_code")]
    if kind == "PLANT":
        result["destination_plant_code"] = var("plant_destination_plant_code")
    return result


def scan_body(name):
    return {
        "request_id": var(name + "_scan_request_id"),
        "order_item_id": var(name + "_item_id"), "material_code": var("material_code"),
        "quantity": var("quantity"), "source_bin_code": var("source_bin_code"),
        "quant_id": var("source_quant_id"), "serial_numbers": [],
    }


def event(kind, code):
    return {"listen": kind, "script": {"type": "text/javascript", "exec": code.strip().splitlines()}}


def request(name, method, path, *, body=None, status=200, state=None, token="web_token", before="", after="", description=""):
    req = {
        "name": name,
        "request": {
            "method": method, "url": var("base_url") + path,
            "header": [{"key": "Accept", "value": "application/json"}],
            "auth": {"type": "bearer", "bearer": [{"key": "token", "value": var(token), "type": "string"}]},
            "description": description,
        },
    }
    if body is not None:
        req["request"]["header"].append({"key": "Content-Type", "value": "application/json"})
        req["request"]["body"] = {"mode": "raw", "raw": json.dumps(body, indent=2), "options": {"raw": {"language": "json"}}}
    script = 'pm.test("HTTP ' + str(status) + '", function () { pm.response.to.have.status(' + str(status) + '); });'
    if state:
        script += '\nif (pm.response.code === ' + str(status) + ') pm.test("Status ' + state + '", function () { pm.expect(pm.response.json().status).to.eql("' + state + '"); });'
    if body is not None and "request_id" in body:
        script += (
            '\nif (pm.response.code === ' + str(status) + ') pm.test("Response echoes this action request_id", function () {\n'
            '  const expected = pm.variables.replaceIn(' + json.dumps(body["request_id"]) + ');\n'
            '  pm.expect(pm.response.json().request_id).to.eql(expected);\n'
            '});'
        )
    if after:
        script += "\n" + after
    req["event"] = ([event("prerequest", before)] if before else []) + [event("test", script)]
    REQUESTS.append(req)
    return req


def initialize(name):
    lines = ['pm.environment.unset("' + name + "_" + key + '");' for key in ("order_id", "item_id", "scan_id")]
    lines += ['pm.environment.set("' + name + "_" + action + '_request_id", pm.variables.replaceIn("{{$guid}}"));' for action in ("scan", "execute", "receive")]
    return "\n".join(lines)


def save_order(name, status=200):
    return ('if (pm.response.code === ' + str(status) + ') {\n'
            '  const order = pm.response.json();\n'
            '  pm.environment.set("' + name + '_order_id", order.id);\n'
            '  pm.environment.set("' + name + '_item_id", order.items[0].id);\n}')


def save_scan(name):
    return ('if (pm.response.code === 200) {\n'
            '  const scans = pm.response.json().scans;\n'
            '  const row = scans.find(function (s) { return s.order_item_id === pm.variables.get("' + name + '_item_id"); });\n'
            '  pm.test("Saved scan exists", function () { pm.expect(row).to.exist; });\n'
            '  if (row) pm.environment.set("' + name + '_scan_id", row.id);\n}')


def build_collection():
    setup = [
        request("01 Options - choose valid warehouse/location/bin codes", "GET", PREFIX + "/options"),
        request("02 Source stock - choose bin, then material", "GET", PREFIX + "/source-stock?warehouse_code={{source_warehouse_code}}&storage_location_code={{source_storage_location_code}}",
                after='''if (pm.response.code === 200) {
  const rows = pm.response.json();
  const row = rows.find(function (r) { return r.bin_code === pm.variables.get("source_bin_code") && r.material_code === pm.variables.get("material_code"); });
  pm.test("Selected material is stocked in the selected source bin", function () { pm.expect(row).to.exist; });
  if (row) {
    pm.environment.set("uom", row.uom);
    pm.environment.set("source_available_quantity", row.available_quantity);
  }
}'''),
        request("03 Source bins - verify selected material/bin", "GET", PREFIX + "/source-bins?warehouse_code={{source_warehouse_code}}&storage_location_code={{source_storage_location_code}}&material_code={{material_code}}"),
        request("04 Refresh source quant UUID - never use a sample UUID", "GET",
                "/warehouse/inventory/quants?warehouse_code={{source_warehouse_code}}&bin_code={{source_bin_code}}&material_code={{material_code}}&limit=500&offset=0",
                before='pm.environment.unset("source_quant_id");',
                after='''if (pm.response.code === 200) {
  const row = pm.response.json().find(function (q) {
    return q.material_code === pm.variables.get("material_code") && q.bin_code === pm.variables.get("source_bin_code") &&
      q.uom === pm.variables.get("uom") && Number(q.available_qty) >= Number(pm.variables.get("quantity"));
  });
  pm.test("A matching source quant has enough stock for one scenario", function () { pm.expect(row).to.exist; });
  if (row) pm.environment.set("source_quant_id", row.id);
}''',
                description="Helper outside the 15 transfer endpoints. Requires warehouse_ops.inventory.view. Choose a non-serial material for the default empty serial_numbers example."),
    ]
    folders = [{"name": "00 Setup - read only", "item": setup}]
    # Exercise edit/delete/cancel before the four scenarios consume source stock.
    name = "cleanup"
    payload = plan("BIN", var("source_warehouse_code"), var("source_storage_location_code"))
    path = PREFIX + "/" + var(name + "_order_id")
    cleanup = [
        request("01 Create disposable draft", "POST", PREFIX, body=payload, status=201, state="DRAFT", before=initialize(name), after=save_order(name, 201)),
        request("02 Edit draft - save NEW item UUID", "PATCH", path, body=plan("BIN", var("source_warehouse_code"), var("source_storage_location_code"), edited=True), state="DRAFT", after=save_order(name)),
        request("03 Release - no body", "POST", path + "/release", state="RELEASED"),
        request("04 Save scan - no stock movement", "POST", path + "/scan", body=scan_body(name), token="mobile_token", state="IN_PROGRESS", after=save_scan(name)),
        request("05 Delete pending scan - no body", "DELETE", path + "/scans/" + var(name + "_scan_id"), token="mobile_token",
                after='if (pm.response.code === 200) pm.test("Pending scan removed", function () { pm.expect(pm.response.json().scans.length).to.eql(0); });'),
        request("06 Cancel unused order - no body", "POST", path + "/cancel", state="CANCELLED"),
    ]
    folders.append({"name": "01 Draft edit, delete scan, cancel - no stock movement", "item": cleanup})
    scenario_data = []
    for index, (name, kind, wh, sl, destination) in enumerate(SCENARIOS, 2):
        payload = plan(kind, wh, sl)
        path = PREFIX + "/" + var(name + "_order_id")
        scan = scan_body(name)
        destination_body = {"destination_bin_code": destination}
        execute = {"request_id": var(name + "_execute_request_id")}
        receipt = {"request_id": var(name + "_receive_request_id"), "scan_id": var(name + "_scan_id"), "destination_bin_code": destination}
        rows = [
            request("01 Create draft", "POST", PREFIX, body=payload, status=201, state="DRAFT", before=initialize(name), after=save_order(name, 201)),
            request("02 Release - no body", "POST", path + "/release", state="RELEASED"),
            request("03 Load released order", "GET", path, token="mobile_token"),
            request("04 Scan source material and quantity", "POST", path + "/scan", body=scan, token="mobile_token", state="IN_PROGRESS", after=save_scan(name)),
            request("05 Retry exact scan - no duplicate", "POST", path + "/scan", body=scan, token="mobile_token",
                    after='if (pm.response.code === 200) pm.test("One scan after retry", function () { pm.expect(pm.response.json().scans.length).to.eql(1); });'),
            request("06 Scan destination bin", "PATCH", path + "/scans/" + var(name + "_scan_id") + "/destination", body=destination_body, token="mobile_token"),
        ]
        action = "confirm" if kind in ("BIN", "STORAGE_LOCATION") else "dispatch"
        state = "COMPLETED" if action == "confirm" else "IN_TRANSIT"
        rows += [
            request("07 " + action.title(), "POST", path + "/" + action, body=execute, token="mobile_token", state=state),
            request("08 Retry exact " + action + " - no duplicate stock posting", "POST", path + "/" + action, body=execute, token="mobile_token", state=state),
        ]
        if action == "dispatch":
            rows += [
                request("09 Receive at destination", "POST", path + "/receive", body=receipt, token="receiver_token", state="COMPLETED"),
                request("10 Retry exact receipt - no duplicate credit", "POST", path + "/receive", body=receipt, token="receiver_token", state="COMPLETED"),
            ]
        rows.append(request("Final - verify completed quantities", "GET", path, token="mobile_token", state="COMPLETED",
                            after='''if (pm.response.code === 200) pm.test("All planned quantity completed", function () {
  const line = pm.response.json().items[0];
  pm.expect(Number(line.executed_quantity)).to.eql(Number(line.quantity));
  pm.expect(Number(line.received_quantity)).to.eql(Number(line.quantity));
  pm.expect(Number(line.remaining_quantity)).to.eql(0);
});'''))
        folders.append({"name": f"{index:02} {kind} - execute one unit", "item": rows})
        scenario_data.append({"name": name, "create": payload, "scan": scan, "destination_scan": destination_body,
                              "execution": {"method": "POST", "action": action, "body": execute},
                              "receipt": receipt if action == "dispatch" else None})
    folders.append({"name": "06 List orders - read only", "item": [
        request("01 List - limit and offset", "GET", PREFIX + "?limit=20&offset=0"),
        request("02 List released Bin orders", "GET", PREFIX + "?transfer_type=BIN&status=RELEASED&limit=20&offset=0"),
    ]})
    collection = {
        "info": {"name": "WMS Transfer Orders - All 15 APIs",
                 "description": "Updated 2026-12-11 from the current routers/models. Import the environment; choose real codes in Setup. All four positive flows move real stock when executed. Edit refreshes item UUIDs. No live API calls were made to generate this package.",
                 "schema": "https://schema.getpostman.com/json/collection/v2.1.0/collection.json"},
        "event": [event("prerequest", '''const url = pm.variables.replaceIn(pm.request.url.toString());
const raw = pm.request.body && pm.request.body.raw ? pm.variables.replaceIn(pm.request.body.raw) : "";
if (/\\{\\{[^{}]+\\}\\}/.test(url + raw)) throw new Error("Unresolved variable: select the environment and run preceding steps.");
if (pm.request.method === "POST" && /\\/scan$/.test(url) && !pm.variables.get("source_quant_id")) {
  throw new Error("Run Setup and select a valid source_quant_id before saving a scan.");
}''')],
        "item": folders,
    }
    return collection, scenario_data


def concrete(value):
    if isinstance(value, dict):
        return {key: concrete(item) for key, item in value.items()}
    if isinstance(value, list):
        return [concrete(item) for item in value]
    if isinstance(value, str):
        def replace(match):
            key = match.group(1)
            if key == "source_quant_id" or key.endswith(("_item_id", "_scan_id", "_order_id", "_request_id")):
                return "11111111-1111-4111-8111-111111111111"
            return CONFIG.get(key, match.group(0))
        return re.sub(r"\{\{([^{}]+)\}\}", replace, value)
    return value


def build_spec():
    app = FastAPI(title="WMS Transfer Orders Test Contract", version="2026-12-11")
    app.include_router(router, prefix="/warehouse")
    spec = app.openapi()
    spec["servers"] = [{"url": BASE}]
    assert sum(method in ("get", "post", "patch", "delete") for path in spec["paths"].values() for method in path) == 15
    return spec


def validate_contract(spec):
    def walk(node):
        if isinstance(node, dict):
            ref = node.get("$ref", "")
            if ref.startswith("#/"):
                target = spec
                for part in ref[2:].split("/"):
                    target = target[part.replace("~1", "/").replace("~0", "~")]
            for item in node.values():
                walk(item)
        elif isinstance(node, list):
            for item in node:
                walk(item)
    walk(spec)
    assert spec["paths"][PREFIX]["get"]["parameters"]
    examples = []
    for action in ("scan", "confirm", "dispatch", "receive"):
        operation = spec["paths"][PREFIX + "/{order_id}/" + action]["post"]
        assert operation["responses"]["200"]["content"]["application/json"]["schema"]["$ref"].endswith("/OrderActionPublic")
        examples.append(next(iter(operation["requestBody"]["content"]["application/json"]["examples"].values()))["value"]["request_id"])
    assert len(set(examples)) == 4
    assert "request_id" in spec["components"]["schemas"]["OrderActionPublic"]["required"]
    assert "request_id" not in spec["components"]["schemas"]["OrderPublic"]["properties"]


def validate_requests(spec, collection):
    operations = set()
    count = 0
    for item in REQUESTS:
        request = item["request"]
        path = request["url"].removeprefix("{{base_url}}").split("?")[0]
        path = re.sub(r"\{\{[^{}]+\}\}", lambda match: "{scan_id}" if "scan_id" in match.group() else "{order_id}", path)
        if path.startswith(PREFIX):
            operation = (request["method"].lower(), path)
            assert operation[0] in spec["paths"][operation[1]], operation
            operations.add(operation)
        raw = request.get("body", {}).get("raw")
        if raw:
            body = json.loads(raw)
            model = OrderCreate if path == PREFIX or request["method"] == "PATCH" and path.endswith("/{order_id}") else (
                ScanCreate if path.endswith("/scan") else DestinationScan if path.endswith("/destination") else Receipt if path.endswith("/receive") else Execute)
            model.model_validate(concrete(body))
            count += 1
        elif request["method"] in ("GET", "DELETE") or path.endswith(("/release", "/cancel")):
            assert "body" not in request
    expected = {(method, path) for path, value in spec["paths"].items() for method in value if method in ("get", "post", "patch", "delete")}
    assert operations == expected, (expected - operations, operations - expected)
    # Only manual replays use generic IDs; collection scenarios always own their IDs.
    assert len({item["name"] for item in collection["item"]}) == len(collection["item"])
    return count


def write_json(path, value):
    path.write_text(json.dumps(value, indent=2, ensure_ascii=False) + "\n")


def write_v3(collection, *, write_environment=True):
    V3.mkdir(parents=True, exist_ok=True)
    resource = V3 / ".resources"
    resource.mkdir(exist_ok=True)
    definition = {"$kind": "collection", "name": collection["info"]["name"], "description": collection["info"]["description"],
                  "scripts": [{"type": "http:beforeRequest", "language": "text/javascript", "code": "\n".join(collection["event"][0]["script"]["exec"])}]}
    (resource / "definition.yaml").write_text(yaml.safe_dump(definition, sort_keys=False, allow_unicode=True))
    for index, folder in enumerate(collection["item"], 1):
        destination = V3 / folder["name"]
        destination.mkdir(exist_ok=True)
        for order, item in enumerate(folder["item"], 1):
            req = item["request"]
            document = {"$kind": "http-request", "name": item["name"], "method": req["method"], "url": req["url"],
                        "order": order * 1000, "headers": copy.deepcopy(req["header"]),
                        "auth": {"type": "bearer", "credentials": [{"key": "token", "value": req["auth"]["bearer"][0]["value"]}]}}
            if req.get("description"):
                document["description"] = req["description"]
            if req.get("body"):
                document["body"] = {"type": "json", "content": req["body"]["raw"]}
            query = req["url"].partition("?")[2]
            if query:
                document["queryParams"] = [{"key": key, "value": value} for key, value in parse_qsl(query)]
            document["scripts"] = [{"type": "beforeRequest" if ev["listen"] == "prerequest" else "afterResponse",
                                    "language": "text/javascript", "code": "\n".join(ev["script"]["exec"])} for ev in item["event"]]
            filename = re.sub(r'[\\/:*?"<>|]', "-", item["name"]) + ".request.yaml"
            (destination / filename).write_text(yaml.safe_dump(document, sort_keys=False, allow_unicode=True, width=120))
    if not write_environment:
        return
    environment = {"name": "WMS Transfer Orders", "values": [
        {"key": key, "value": value, "enabled": True, "type": "secret" if key.endswith("token") else "default"}
        for key, value in CONFIG.items()
    ]}
    (ROOT / "postman/environments/WMS Transfer Orders.environment.yaml").write_text(yaml.safe_dump(environment, sort_keys=False))


def write_guide(spec, scenarios, collection, body_count):
    create = plan("BIN", var("source_warehouse_code"), var("source_storage_location_code"))
    manual_create = concrete(create)
    manual_scan = {"request_id": "{{scan_request_id}}", "order_item_id": "{{order_item_id}}",
                   "material_code": CONFIG["material_code"], "quantity": "1", "source_bin_code": CONFIG["source_bin_code"],
                   "quant_id": "{{source_quant_id}}", "serial_numbers": []}
    generic_path = PREFIX + "/{{order_id}}"
    references = [
        ("GET", PREFIX + "?limit=20&offset=0", None, "200. Optional filters: status=DRAFT/RELEASED/IN_PROGRESS/IN_TRANSIT/COMPLETED/CANCELLED and transfer_type=BIN/STORAGE_LOCATION/WAREHOUSE/PLANT. limit 1-500; offset >=0."),
        ("POST", PREFIX, manual_create, "201 DRAFT. Save response.id as order_id and response.items[0].id as order_item_id."),
        ("GET", PREFIX + "/options", None, "200. Match bins.storage_location_id -> storage_locations.id -> warehouse_id -> warehouses.id. Choose a source warehouse with can_source=true."),
        ("GET", PREFIX + "/source-stock?warehouse_code=P01-WH01&storage_location_code=ENP-SL02", None, "200 array. Choose a bin FIRST, then a material in that bin. Copy its real UOM and check available_quantity."),
        ("GET", PREFIX + "/source-bins?warehouse_code=P01-WH01&storage_location_code=ENP-SL02&material_code=EP1011", None, "200 array. Confirm the chosen bin is listed for the selected material."),
        ("GET", generic_path, None, "200. Read items and scans to resume progress. Does not change stock."),
        ("PATCH", generic_path, manual_create | {"remarks": "API test - edited draft"}, "200 DRAFT. Send the FULL plan, not only remarks. Editing replaces line IDs: refresh order_item_id from this response before scanning."),
        ("POST", generic_path + "/release", None, "200 RELEASED. Send no body. Planning/release do not move or reserve stock."),
        ("POST", generic_path + "/scan", manual_scan, "200 IN_PROGRESS for this fresh one-line example. Save scans[0].id as scan_id. Stock remains unchanged until confirm/dispatch."),
        ("DELETE", generic_path + "/scans/{{scan_id}}", None, "200. Only a PENDING scan can be removed. Run this in the separate cleanup scenario, not before posting the same scan."),
        ("PATCH", generic_path + "/scans/{{scan_id}}/destination", {"destination_bin_code": "BIN_03"}, "200. Bin must be active and satisfy the destination warehouse/location. If a destination was planned, the scan must match it."),
        ("POST", generic_path + "/confirm", {"request_id": "{{confirm_request_id}}"}, "200 COMPLETED for a fully scanned BIN or STORAGE_LOCATION order. All pending scans need destination bins. Do not call on WAREHOUSE/PLANT."),
        ("POST", generic_path + "/dispatch", {"request_id": "{{dispatch_request_id}}"}, "200 IN_TRANSIT for a fully scanned WAREHOUSE or PLANT order. Source stock is deducted. Do not call on BIN/STORAGE_LOCATION."),
        ("POST", generic_path + "/receive", {"request_id": "{{receive_request_id}}", "scan_id": "{{scan_id}}", "destination_bin_code": "{{destination_bin_code}}"}, "200 COMPLETED when this is the only scan and the order is fully scanned. Credits destination once. Requires destination warehouse access; send the whole scan quantity, no quantity field."),
        ("POST", generic_path + "/cancel", None, "200 CANCELLED for a separate unused order or unexecuted remainder. No body. Completed orders or orders with IN_TRANSIT scans cannot be cancelled. Pending scans are removed."),
    ]
    explanations = [
        (
            "List Orders",
            "Shows transfer orders accessible to the signed-in operator, including their type, status, materials and quantities.",
            "Use when opening the order list or finding orders to execute.",
            "Optional query filters: status and transfer_type. limit controls how many orders are returned; offset skips that many orders.",
            "Read only. Does not reserve or move stock.",
            "Copy an existing order's id to GET its details, or POST a new order. For the next 20 orders use limit=20&offset=20.",
        ),
        (
            "Create Order",
            "Saves a transfer plan as DRAFT. The plan identifies the transfer type, source/destination and material quantities.",
            "Use after choosing valid warehouses/locations and a material actually stocked in the chosen source bin.",
            "Send the create JSON below using real codes and the material's exact UOM. Do not send generated IDs or response quantity fields.",
            "Does not reserve or move stock. Availability can change before execution.",
            "Save response.id as order_id and the matching items[].id as order_item_id. Edit the draft if needed, then release it.",
        ),
        (
            "Options",
            "Provides active plants, warehouses, storage locations and bins for choosing a valid transfer route.",
            "Use before creating or editing an order.",
            "No order ID or request body. can_source=true indicates source access; use the warehouse/location relationships to select compatible bins.",
            "Read only. The options do not prove that a bin contains the selected material.",
            "Choose the source warehouse/location codes, then call Source Stock to select a stocked source bin and material.",
        ),
        (
            "Source Stock",
            "Lists stocked source bins with the materials inside them, available_quantity and UOM. This supports the bin-first selection process.",
            "Use after selecting the source warehouse and, optionally, its storage location.",
            "warehouse_code is required; storage_location_code is optional. These are codes, not UUIDs.",
            "Read only. The available quantity is a current snapshot, not a reservation.",
            "Select a bin first, then a material from that bin's rows. Copy its real material_code and uom; use the inventory helper for a matching quant UUID.",
        ),
        (
            "Source Bins",
            "Lists source bins containing a particular material and shows the available quantity in each bin.",
            "Use to verify the selected material/bin combination, or to find another source bin for that material.",
            "warehouse_code and material_code are required; storage_location_code is optional.",
            "Read only. Does not select or reserve stock for the order.",
            "Use a returned bin_code as the order line's source_bin_code, then create or edit the draft.",
        ),
        (
            "Get Order",
            "Returns one order's complete plan, item IDs, saved scans, statuses and quantity progress.",
            "Use after creating an order, when opening it for execution, or when resuming/testing saved progress.",
            "Put the actual order UUID in the URL. Use response.id, not order_no, item ID, bin code or a Swagger sample UUID.",
            "Read only. Does not move stock or change order progress.",
            "Inspect status to choose the next action. Use item IDs from this order for scanning and scan IDs from this order for destination/receipt requests.",
        ),
        (
            "Edit Order",
            "Replaces the full plan of a DRAFT order. This endpoint does not support editing a released or completed order.",
            "Use before release when correcting warehouses, bins, material lines, quantities, UOM or remarks.",
            "Use order_id in the URL and send the FULL create-style JSON body, including all lines you want to keep.",
            "Does not reserve or move stock. Existing line IDs are replaced when the edited plan is saved.",
            "Refresh order_item_id from the edit response's items[].id, then release. Using the old item ID later causes a scan mismatch.",
        ),
        (
            "Release Order",
            "Changes the reviewed draft to RELEASED so the execution operator can start scanning.",
            "Use after the final create/edit response has the correct plan and quantities.",
            "Use order_id in the URL. Send no JSON body and no request_id.",
            "Does not reserve or move stock.",
            "GET the released order if needed, then POST a material/source-bin scan.",
        ),
        (
            "Scan",
            "Validates and saves the material, source stock, scanned quantity and serials as a PENDING scan. Destination can be supplied now or separately.",
            "Use on a RELEASED or ongoing order before stock execution.",
            "Use order_id in the URL and that order's current order_item_id in the body. Generate a new request_id; material/bin must match the planned line. quant_id is optional, but the example uses a real source quant UUID.",
            "Saves progress only. No stock movement or reservation occurs until confirm/dispatch.",
            "Save the returned scan_id. Scan the destination, then confirm for Bin/SLoc or dispatch for Warehouse/Plant. More source scans can be added for remaining quantity.",
        ),
        (
            "Delete Scan",
            "Removes a saved PENDING scan that has not been posted. It cannot delete a COMPLETED or IN_TRANSIT scan.",
            "Use to correct an unposted scan or when exercising the separate cleanup test folder.",
            "Use order_id and the matching scan_id in the URL. Send no body. The order must not be closed.",
            "Does not move stock or reverse an already-posted transfer.",
            "To scan again, generate a NEW request_id; the deleted scan's request ID remains in retry history. Alternatively cancel the unused remainder.",
        ),
        (
            "Scan Destination",
            "Saves or corrects the destination bin on an existing PENDING scan.",
            "Use after a source scan and before confirm/dispatch when the destination was not included, or needs correction.",
            "Use order_id and scan_id in the URL. Send destination_bin_code. It must be active, differ from the source and satisfy the destination scope; a planned destination must match.",
            "Updates saved scan progress only. Does not move stock.",
            "For BIN/STORAGE_LOCATION call confirm once all pending scans have destinations. For WAREHOUSE/PLANT call dispatch.",
        ),
        (
            "Confirm",
            "Posts all PENDING scans for a BIN or STORAGE_LOCATION order together. Every pending scan needs a valid destination bin.",
            "Use after source/destination scanning for a local transfer. Do not use for Warehouse/Plant orders.",
            "Use order_id and a new request_id. No scan_id or quantity is needed because the pending scans supply those values.",
            "Deducts the scanned quantities from source stock and credits their destination bins. Posting is atomic: all pending scans succeed or roll back together.",
            "GET the order to verify quantities. A fully executed order is COMPLETED; if only part was scanned, continue scanning the remainder. Retry uncertain results with the same request_id and body.",
        ),
        (
            "Dispatch",
            "Posts all PENDING scans for a WAREHOUSE or PLANT order and marks the dispatched scans IN_TRANSIT.",
            "Use when sending scanned stock out of the source warehouse. Do not use for Bin/Storage Location orders.",
            "Use order_id and a new request_id. Source stock and serial availability are checked again.",
            "Deducts source stock and creates the linked transfer documents. Destination stock is not credited until receipt.",
            "Use the destination operator's token to receive each IN_TRANSIT scan with its scan_id and destination bin.",
        ),
        (
            "Receive",
            "Receives one entire IN_TRANSIT scan for a WAREHOUSE or PLANT order into its destination bin.",
            "Use after successful dispatch, with an operator who has destination warehouse access.",
            "Use order_id in the URL. Send a new request_id, the dispatched scan_id and destination_bin_code. Do not send order_item_id as scan_id or add a quantity field.",
            "Credits the destination stock once and changes that scan to COMPLETED.",
            "Receive any other in-transit scans with separate request IDs, then GET the order. The order is COMPLETED once all planned quantity has been executed and received.",
        ),
        (
            "Cancel",
            "Closes the unexecuted remainder as CANCELLED and removes any PENDING scans. Posted transfer history is preserved.",
            "Use for an unused order or a remainder that will not be executed. Receive all in-transit scans first; a completed order cannot be cancelled.",
            "Use order_id in the URL. Send no body and no request_id.",
            "Does not reverse completed movements or return dispatched stock to the source. Only the unexecuted remainder is cancelled.",
            "GET the order to check cancelled_quantity and retained posted scans, or create a separate new order if another transfer is needed.",
        ),
    ]
    assert len(explanations) == len(references) == 15
    lines = [
        "TRANSFER ORDER API TEST GUIDE - ALL 15 ENDPOINTS", "Updated: 2026-12-11", "Base URL: " + BASE, "",
        "1. PREPARE POSTMAN / SWAGGER", "",
        "Import transfer-orders.localhost.postman_collection.json and transfer-orders.postman_environment.json.",
        "Select the WMS Local Transfer Orders environment. Use the Postman desktop app, or a supported browser with Desktop Agent.",
        "The Postman Cloud Agent cannot call 127.0.0.1. Safari does not support Desktop Agent; use the desktop app.",
        "Alternatively use Swagger at " + BASE + "/docs and click Authorize with the access token.",
        "Headers: Authorization: Bearer <access_token>; Accept: application/json.",
        "For JSON bodies only: Content-Type: application/json. In Postman select Body > raw > JSON.",
        "GET, DELETE, release, and cancel requests have NO request body.",
        "Use real test-user access tokens, not refresh tokens; do not include 'Bearer ' inside token variables.",
        "web_token: tasks.view + tasks.confirm and source warehouse access.",
        "mobile_token: tasks.view + tasks.scan + tasks.confirm and source warehouse access.",
        "receiver_token: tasks.view + tasks.confirm and destination warehouse access; can equal mobile_token if that user has both.",
        "Setup also reads /warehouse/inventory/quants and requires warehouse_ops.inventory.view.",
        "Mobile login additionally needs mobile.access. Complete configured MFA/CAPTCHA before using its access_token.", "",
        "Optional existing login (POST " + BASE + "/login), using your actual configured test credentials:",
        json.dumps({"username": "your-test-user", "password": "your-test-password", "client_type": "web", "login_portal": "workspace"}, indent=2),
        "For a mobile login use client_type=mobile. The rest of the guide does not require an installed mobile app.", "",
        "2. CONFIGURE REAL STOCK BEFORE WRITING", "",
        "The supplied warehouse/bin/material codes are editable examples from the old local sample, NOT newly verified stock.",
        "Run Setup first. Choose valid active destination bins from Options and change the environment values for your system.",
        "Select source warehouse/location -> choose source bin -> choose a material actually available inside that bin.",
        "Copy UOM exactly from the stock response. Default examples use one unit of a non-serial material.",
        "Setup captures source_quant_id from the inventory response. Never copy a sample Swagger UUID.",
        "Running one positive folder moves quantity units. Running all four positive folders moves 4 * quantity units.",
        "Confirm/dispatch/receive change real stock when YOU execute them. This package was generated without live API calls.",
        "Use quantity=1 for the first test, and make sure one selected quant has enough quantity for the chosen scenarios.", "",
        "Default environment examples (replace any code that does not exist in your system):",
        json.dumps({key: value for key, value in CONFIG.items() if not key.endswith("token") and key not in ("base_url", "source_quant_id")}, indent=2), "",
        "3. ID AND REQUEST-ID RULES", "",
        "order_id       = response.id from CREATE (used in the URL).",
        "order_item_id  = response.items[0].id for THAT order/material (used inside /scan).",
        "scan_id        = response.scans[0].id after a successful scan (used in /destination, DELETE and /receive).",
        "source_quant_id = response.id of the matching inventory QUANT, not a bin ID and not an order/item ID.",
        "Editing a draft regenerates item IDs. Always take order_item_id from the LAST edit response.",
        "Do not send response fields such as id, status, order_no, executed_quantity or remaining_quantity in create/edit bodies.",
        "request_id is a new UUID YOU generate for each new scan/confirm/dispatch/receive action.",
        "Generate one before a new manual Swagger action: python3 -c 'import uuid; print(uuid.uuid4())'",
        "For a retry, reuse the SAME request_id AND identical body. Never use a new UUID merely to retry an uncertain result.",
        "Successful scan/confirm/dispatch/receive responses now echo that SAME request_id at the top level, including exact retries.",
        "Keep the echoed request_id with the original request body. Generate a DIFFERENT UUID for the next new action.",
        "request_id is not order_id, order_item_id, scan_id or quant_id; never copy those resource IDs into this field.",
        "GET/list/create/edit/release/destination/delete/cancel responses keep their existing order format; they do not return an action request_id.",
        "Example valid UUID for a first manual action: " + str(uuid.UUID("8b852595-18f3-487a-b382-188d0405869d")),
        "Generate another UUID for the next distinct action. Collection scripts create and save them automatically.",
        "Manual JSON below contains {{placeholders}}: substitute actual response IDs/UUIDs before clicking Send in Swagger.", "",
        "4. TEST PROCESSES", "",
        "BIN / STORAGE_LOCATION:", "Options -> Source Stock -> Source Bins -> Create -> optional Edit -> Release -> Get -> Scan -> Destination -> Confirm -> Get.",
        "WAREHOUSE / PLANT:", "Options -> Source Stock -> Source Bins -> Create -> Release -> Get -> Scan -> optional Destination -> Dispatch -> Receive -> Get.",
        "The collection always records a destination before dispatch for a simple, repeatable example.",
        "WAREHOUSE/PLANT receipt still requires destination_bin_code in its own body.",
        "EDIT / DELETE / CANCEL:", "Use the separate cleanup folder: Create -> Edit -> Release -> Scan -> Delete pending scan -> Cancel.",
        "Do not try confirm then dispatch then receive then cancel on the same order. Those are different branches.",
        "Run folders in displayed order; cleanup runs before positive scenarios so it can use the same stock without consuming it.",
        "Create/Release do not reserve stock. Scan saves progress but does not post stock; availability is checked again at execution.", "",
        "5. ALL 15 ENDPOINTS - URL, JSON BODY, RESULT", "",
    ]
    for number, (method, path, body, result) in enumerate(references, 1):
        name, purpose, when, inputs, stock, next_step = explanations[number - 1]
        lines += [
            f"{number:02}. {method} {BASE}{path}", "API name: " + name,
            "Explanation: " + purpose, "When to use: " + when,
            "Inputs / IDs: " + inputs, "Stock effect: " + stock,
            "Next step: " + next_step, "",
            "Body: NONE" if body is None else "Body (raw JSON):",
        ]
        if body is not None:
            lines.append(json.dumps(body, indent=2))
        lines += ["Expected: " + result]
        if body is not None and "request_id" in body:
            response_status = {9: "IN_PROGRESS", 12: "COMPLETED", 13: "IN_TRANSIT", 14: "COMPLETED"}[number]
            lines += [
                "Response excerpt (all existing order/item/scan fields are also returned):",
                json.dumps({"id": "{{order_id}}", "request_id": body["request_id"], "status": response_status}, indent=2),
                "The request_id above is echoed from THIS request. Keep it for an identical retry; do not reuse it for the next action.",
            ]
        lines += [""]
    lines += ["6. FOUR CREATE-PAYLOAD VARIANTS", "",
              "Use the shared scan body and the actual IDs returned by each order. Do not reuse another order's item/scan ID.",
              "BIN: same warehouse and SAME storage location; destination bin differs.",
              "STORAGE_LOCATION: same warehouse and DIFFERENT storage locations.",
              "WAREHOUSE: DIFFERENT warehouses in the SAME plant.",
              "PLANT: warehouses in DIFFERENT plants. The example selects an explicit destination warehouse.",
              "For PLANT, destination_plant_code can alternatively be supplied without destination_warehouse_code; receipt then selects a bin in that plant.",
              "For BIN/STORAGE_LOCATION both storage locations are required. Warehouse/Plant locations are optional but constrain bins when supplied.", ""]
    for scenario in scenarios:
        lines += [scenario["name"].upper() + " - POST " + BASE + PREFIX, json.dumps(concrete(scenario["create"]), indent=2), ""]
    lines += [
        "7. SERIAL / BATCH / STORAGE-UNIT STOCK", "",
        "For serial-managed material: quantity must be a whole number and serial_numbers must contain one real, unique source serial per unit.",
        "Get available serials from GET " + BASE + "/warehouse/serials?material_code=YOUR_MATERIAL&bin_code=YOUR_SOURCE_BIN&limit=100&offset=0.",
        "For non-serial material use serial_numbers: []. Do not send [\"string\"].",
        "quant_id is optional in the API; this collection uses a real quant UUID to identify the stock row precisely.",
        "If supplying batch_code or su_no, copy actual values from that same source quant. Otherwise omit them; do not send literal \"string\".",
        "Quantities are positive decimals: at most 14 digits total and 3 decimal places. Use simple values such as \"1\" or \"1.500\".", "",
        "8. EXPECTED QUANTITIES FOR A ONE-UNIT TEST", "",
        "After create/release: quantity=1; scanned=0; executed=0; received=0; remaining=1.",
        "After scan: scanned=1; executed=0; received=0; remaining=1.",
        "After confirm: scanned=0; executed=1; received=1; remaining=0; scan state COMPLETED.",
        "After dispatch: scanned=0; executed=1; received=0; remaining=0; scan state IN_TRANSIT.",
        "After receive: scanned=0; executed=1; received=1; remaining=0; scan state COMPLETED.",
        "remaining_quantity includes pending scans. Quantity left to SCAN = remaining_quantity - scanned_quantity.",
        "Receive handles one entire dispatched scan. Multiple scans require one receive call per scan, with separate request IDs.", "",
        "9. COMMON ERRORS", "",
        "401: use a valid completed-login access token.",
        "403: user lacks the required task permission or source/destination warehouse access.",
        "404: order/scan/bin/material does not exist. Copy real IDs from responses, not Swagger example IDs.",
        "409 Scanned material does not match the order line: order_item_id belongs to another/old order line or material_code differs.",
        "409 Scanned source/destination bin does not match order line: use the bin planned on that exact line.",
        "409 Only draft orders may be edited: edit BEFORE release.",
        "409 No eligible scans to execute: no pending scan to confirm/dispatch, or no matching in-transit scan to receive.",
        "409 Action is not valid for this transfer type: confirm only BIN/SLoc; dispatch/receive only Warehouse/Plant.",
        "409 request_id already used with different data: use a NEW UUID for a new operation; unchanged retries reuse the original.",
        "422: invalid JSON/UUID, extra response-only fields, quantity <=0, too many decimal places or a missing required field.",
        "Some legacy stock checks return 400; recheck actual quantity, serials, batch and destination.",
        "A genuine 500 is a backend exception: capture the failing URL and server traceback; do not change IDs randomly.", "",
        "10. PACKAGE VALIDATION", "",
        f"The collection contains {len(REQUESTS)} requests covering all 15 transfer operations and an optional inventory helper.",
        f"{body_count} request-body templates were validated against the current input models.",
        "The focused OpenAPI contract is postman/specs/transfer-orders.openapi.yaml; local references are checked.",
        "Postman CLI is not installed in this environment: zsh: command not found: postman.",
        "Therefore the Postman collection has NOT been executed against your server. No real stock was moved to prepare it.",
        "Regenerate locally with: python3 scripts/export_transfer_order_test_guide.py",
        "Existing isolated application tests: python3 -m pytest -q tests/test_transfer_orders.py",
        "",
    ]
    (OUT / "TRANSFER_ORDER_API_TEST_GUIDE.txt").write_text("\n".join(lines))
    # Keep the existing URL-wise document synchronized with the new TXT guide.
    fence = chr(96) * 3
    (OUT / "transfer-orders.url-wise-tests.md").write_text(
        "# Transfer-order API testing\n\nCurrent copyable instructions for all 15 APIs are in [TRANSFER_ORDER_API_TEST_GUIDE.txt](TRANSFER_ORDER_API_TEST_GUIDE.txt).\n\n"
        "Import [the localhost collection](transfer-orders.localhost.postman_collection.json) and [environment](transfer-orders.postman_environment.json). "
        "Select real stock in Setup, then run the chosen transfer folder. A separate cleanup folder exercises edit, scan deletion and cancellation.\n\n"
        + fence + "text\n" + "\n".join(lines) + fence + "\n")


def main():
    LoginRequest.model_validate({"username": "your-test-user", "password": "your-test-password", "client_type": "web", "login_portal": "workspace"})
    spec = build_spec()
    validate_contract(spec)
    SPEC.parent.mkdir(parents=True, exist_ok=True)
    SPEC.write_text(yaml.safe_dump(spec, sort_keys=False, allow_unicode=True, width=120))
    print("PASS: Focused OpenAPI contract generated: 15 operations; local references validated.")
    collection, scenarios = build_collection()
    body_count = validate_requests(spec, collection)
    OUT.mkdir(parents=True, exist_ok=True)
    write_json(OUT / "transfer-orders.postman_collection.json", collection)
    localhost = copy.deepcopy(collection)
    for folder in localhost["item"]:
        for item in folder["item"]:
            item["request"]["url"] = item["request"]["url"].replace("{{base_url}}", BASE)
    write_json(OUT / "transfer-orders.localhost.postman_collection.json", localhost)
    values = [{"key": key, "value": value, "enabled": True, "type": "secret" if key.endswith("token") else "default"} for key, value in CONFIG.items()]
    write_json(OUT / "transfer-orders.postman_environment.json",
               {"name": "WMS Local Transfer Orders", "values": values, "_postman_variable_scope": "environment"})
    write_json(OUT / "transfer-orders.test-data.json",
               {"updated_on": "2026-12-11", "base_url": BASE, "note": "Templates, not a live-stock snapshot. Substitute real codes and response IDs.", "variables": CONFIG, "scenarios": scenarios})
    write_v3(collection)
    write_guide(spec, scenarios, collection, body_count)
    (OUT / "README.md").write_text(
        "# Transfer-order API test package\n\n"
        "Updated **11 December 2026** from the current transfer-order router and request models. "
        "The examples are templates; warehouse/bin/material codes must be checked in your system. "
        "Preparing this package did not call the live server or move stock.\n\n"
        "## Files\n\n"
        "- [Full TXT guide: all 15 endpoints, JSON bodies and process](TRANSFER_ORDER_API_TEST_GUIDE.txt).\n"
        "- [Postman collection with full localhost URLs](transfer-orders.localhost.postman_collection.json).\n"
        "- [Postman collection with configurable base_url](transfer-orders.postman_collection.json).\n"
        "- [Postman environment](transfer-orders.postman_environment.json): tokens are empty.\n"
        "- [Four transfer payload templates](transfer-orders.test-data.json).\n"
        "- [URL-wise Markdown guide](transfer-orders.url-wise-tests.md).\n"
        "- Focused OpenAPI contract: postman/specs/transfer-orders.openapi.yaml.\n"
        "- Git-native collection: postman/collections/WMS Transfer Orders/.\n\n"
        "## Run in Postman\n\n"
        "1. Import either collection and the environment; select **WMS Local Transfer Orders**.\n"
        "2. Set web_token and mobile_token. For Warehouse/Plant receipt also set receiver_token; "
        "it can be the same token if that operator has both warehouse scopes.\n"
        "3. Configure real source/destination codes in the environment. The shipped codes are examples, not verified current stock.\n"
        "4. Run **00 Setup**: choose source bin, choose a material in that bin, and capture its current quant UUID and UOM.\n"
        "5. Run the cleanup folder to test edit/delete/cancel without moving stock.\n"
        "6. Run the chosen transfer folder in order. Bin/SLoc uses confirm; Warehouse/Plant uses dispatch then receive.\n\n"
        "Use the Postman desktop app for localhost. The Cloud Agent cannot reach 127.0.0.1.\n\n"
        "The collection stores each order's own order/item/scan IDs. Editing refreshes item IDs. "
        "Successful scan/confirm/dispatch/receive responses echo their client-supplied request_id. "
        "Successful retry requests reuse the same UUID and body. "
        "Do not run confirm and dispatch on the same order.\n\n"
        f"The collection contains **{len(REQUESTS)} requests** and covers all **15 transfer endpoints**. "
        "Each positive folder transfers the configured quantity; all four together transfer four times that quantity. "
        "Start with quantity=1 and use available non-serial stock for the default empty serial_numbers list.\n\n"
        "Validation checks the generated contract, all request-body models, and endpoint coverage. "
        "The Postman CLI is unavailable here, so collection execution against your server was not performed. "
        "Regenerate with python3 scripts/export_transfer_order_test_guide.py.\n"
    )
    print(f"PASS: {len(REQUESTS)} collection requests cover all 15 APIs; {body_count} JSON bodies validated against current models.")
    print("Wrote docs/test-data/TRANSFER_ORDER_API_TEST_GUIDE.txt and synchronized Postman JSON/YAML test artifacts.")
    print("Postman CLI unavailable; collection execution against a live server was not performed.")


if __name__ == "__main__":
    main()
