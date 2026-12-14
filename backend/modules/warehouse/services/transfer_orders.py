"""Planning is stock-neutral. Posting reuses transfer services in one transaction."""
from copy import deepcopy
from decimal import Decimal
import uuid
from sqlalchemy import and_, or_, select, func
from core.permissions import get_user_permitted_warehouse_ids, validate_user_warehouse_access
from modules.errors import ConflictError, NotFoundError
from modules.platform.org_units.model import OrgUnit
from modules.platform.storage_location.model import StorageLocation
from modules.platform.bin.model import Bin
from modules.platform.warehouse.model import Warehouse
from modules.warehouse.model import InventoryQuant, MaterialSerial, Material
from modules.warehouse.transfer_order_model import TransferOrder
from modules.warehouse.schema import (
    BinTransferExecuteRequest, PlantTransferCreateRequest, PlantTransferConfirmRequest,
    StorageLocationTransferCreateRequest, StorageLocationTransferConfirmRequest,
)
from modules.warehouse.service import WarehouseOpsService
from modules.warehouse.services import transfers


def code(value):
    return str(value or "").strip().upper()


def fail(message):
    raise ConflictError(message)


class FlushSession:
    """Keep legacy service commits inside the outer order transaction."""
    def __init__(self, session):
        self.session = session

    def commit(self):
        self.session.flush()

    def __getattr__(self, name):
        return getattr(self.session, name)


def _dest_plant_warehouse_ids(svc, destination_warehouse_id):
    dest_wh = svc._db.get(Warehouse, destination_warehouse_id)
    if dest_wh is None:
        return [destination_warehouse_id]
    return list(svc._db.scalars(select(Warehouse.id).where(Warehouse.plant_id == dest_wh.plant_id)).all())


def _first_active_destination_bin_code(svc, order, preferred_bin_code=None):
    """Resolve a receive bin in the order destination warehouse (planned bin first)."""
    preferred = code(preferred_bin_code)
    dest_sl = code((order.data or {}).get("destination_storage_location_code"))
    stmt = (
        select(Bin.bin_code)
        .join(StorageLocation, StorageLocation.id == Bin.storage_location_id)
        .where(
            StorageLocation.warehouse_id == order.destination_warehouse_id,
            Bin.is_active.is_(True),
            StorageLocation.is_active.is_(True),
        )
        .order_by(Bin.bin_code)
    )
    if dest_sl:
        stmt = stmt.where(StorageLocation.storage_location_code == dest_sl)
    codes = list(svc._db.scalars(stmt).all())
    if preferred and preferred in {code(c) for c in codes}:
        return preferred
    return code(codes[0]) if codes else None


def load(svc, order_id, actor, side=None):
    order = svc._db.scalar(select(TransferOrder).where(TransferOrder.id == order_id).with_for_update())
    if order is None:
        raise NotFoundError("Transfer order", str(order_id))
    permitted = get_user_permitted_warehouse_ids(svc._db, actor)
    plant_wide_dest = order.transfer_type == "PLANT" and not (order.data or {}).get("destination_warehouse_code")
    if side:
        if side == "destination" and plant_wide_dest:
            dest_wh_ids = _dest_plant_warehouse_ids(svc, order.destination_warehouse_id)
            if permitted is not None and not (set(dest_wh_ids) & set(permitted)):
                validate_user_warehouse_access(svc._db, actor, order.destination_warehouse_id)
        else:
            warehouse_id = order.destination_warehouse_id if side == "destination" else order.source_warehouse_id
            validate_user_warehouse_access(svc._db, actor, warehouse_id)
    elif permitted is not None:
        allowed_dest_ids = _dest_plant_warehouse_ids(svc, order.destination_warehouse_id) if plant_wide_dest else [order.destination_warehouse_id]
        if not (({order.source_warehouse_id} | set(allowed_dest_ids)) & set(permitted)):
            # Same authorization response as warehouse permission checks.
            validate_user_warehouse_access(svc._db, actor, order.source_warehouse_id)
    return order


def public(order):
    data = deepcopy(order.data)
    data.pop("transfer_type", None)
    data.pop("actions", None)
    for item in data["items"]:
        scans = [s for s in data["scans"] if s["order_item_id"] == item["id"]]
        posted = sum((Decimal(s["quantity"]) for s in scans if s["state"] != "PENDING"), Decimal(0))
        pending = sum((Decimal(s["quantity"]) for s in scans if s["state"] == "PENDING"), Decimal(0))
        received = sum((Decimal(s["quantity"]) for s in scans if s["state"] == "COMPLETED"), Decimal(0))
        cancelled = Decimal(item["quantity"]) - posted if order.status == "CANCELLED" else Decimal(0)
        item.update(cancelled_quantity=str(cancelled), executed_quantity=str(posted), scanned_quantity=str(pending), received_quantity=str(received),
                    remaining_quantity=str(Decimal(item["quantity"]) - posted - cancelled))
    return dict(id=str(order.id), order_no=order.order_no, transfer_type=order.transfer_type,
                status=order.status, created_at=order.created_at, updated_at=order.updated_at, **data)


def source_stock(svc, actor, warehouse_code, storage_location_code=None):
    warehouse = svc._get_warehouse_by_code(code(warehouse_code))
    validate_user_warehouse_access(svc._db, actor, warehouse.id)
    if not warehouse.is_active:
        return []
    stmt = (select(Bin.bin_code, StorageLocation.storage_location_code, Material.material_code,
                   Material.material_name, InventoryQuant.uom,
                   func.sum(InventoryQuant.available_qty).label("available_quantity"))
        .join(InventoryQuant, InventoryQuant.bin_id == Bin.id)
        .join(StorageLocation, StorageLocation.id == Bin.storage_location_id)
        .join(Material, Material.id == InventoryQuant.material_id)
        .where(InventoryQuant.warehouse_id == warehouse.id, StorageLocation.warehouse_id == warehouse.id,
               InventoryQuant.available_qty > 0, Material.is_active.is_(True),
               InventoryQuant.uom == Material.base_uom,
               Bin.is_active.is_(True), StorageLocation.is_active.is_(True))
        .group_by(Bin.bin_code, StorageLocation.storage_location_code, Material.material_code,
                  Material.material_name, InventoryQuant.uom)
        .order_by(Bin.bin_code, Material.material_code))
    if storage_location_code:
        stmt = stmt.where(StorageLocation.storage_location_code == code(storage_location_code))
    return [dict(bin_code=r.bin_code, storage_location_code=r.storage_location_code,
                 material_code=r.material_code, material_name=r.material_name,
                 available_quantity=str(r.available_quantity), uom=r.uom) for r in svc._db.execute(stmt)]


def source_bins(svc, actor, warehouse_code, material_code, storage_location_code=None):
    warehouse = svc._get_warehouse_by_code(code(warehouse_code))
    validate_user_warehouse_access(svc._db, actor, warehouse.id)
    material = svc._get_material_by_code(code(material_code))
    stmt = (select(Bin.bin_code, StorageLocation.storage_location_code, InventoryQuant.uom,
                   func.sum(InventoryQuant.available_qty).label("available_quantity"))
        .join(InventoryQuant, InventoryQuant.bin_id == Bin.id)
        .join(StorageLocation, StorageLocation.id == Bin.storage_location_id)
        .where(InventoryQuant.warehouse_id == warehouse.id, StorageLocation.warehouse_id == warehouse.id,
               InventoryQuant.material_id == material.id, InventoryQuant.available_qty > 0,
               Bin.is_active.is_(True), StorageLocation.is_active.is_(True))
        .group_by(Bin.bin_code, StorageLocation.storage_location_code, InventoryQuant.uom)
        .order_by(Bin.bin_code))
    if not warehouse.is_active or not material.is_active:
        return []
    if storage_location_code:
        stmt = stmt.where(StorageLocation.storage_location_code == code(storage_location_code))
    return [dict(bin_code=r.bin_code, storage_location_code=r.storage_location_code,
                 available_quantity=str(r.available_quantity), uom=r.uom) for r in svc._db.execute(stmt)]


def _resolve_destination_for_plan(svc, payload, src):
    dest_wh_code = code(payload.destination_warehouse_code)
    dest_plant_code = code(payload.destination_plant_code)
    if dest_wh_code:
        dst = svc._get_warehouse_by_code(dest_wh_code)
        if not dst.is_active:
            fail("Source and destination warehouses must be active")
        if payload.transfer_type == "PLANT" and src.plant_id == dst.plant_id:
            fail("Plant transfer requires different plants")
        dest_plant = svc._db.scalar(select(OrgUnit).where(OrgUnit.id == dst.plant_id))
        if dest_plant_code and (dest_plant is None or code(dest_plant.code) != dest_plant_code):
            fail("Destination warehouse does not belong to selected destination plant")
        return dst, (code(dest_plant.code) if dest_plant else dest_plant_code or None), code(dst.warehouse_code)

    if payload.transfer_type != "PLANT":
        fail("Destination warehouse is required")
    if not dest_plant_code:
        fail("Destination plant or destination warehouse is required")
    dest_plant = svc._db.scalar(select(OrgUnit).where(OrgUnit.code == dest_plant_code, OrgUnit.type == "PLANT"))
    if dest_plant is None:
        raise NotFoundError("Plant", dest_plant_code)
    if dest_plant.id == src.plant_id:
        fail("Plant transfer requires different plants")
    dst = svc._db.scalar(
        select(Warehouse)
        .where(Warehouse.plant_id == dest_plant.id, Warehouse.is_active.is_(True))
        .order_by(Warehouse.warehouse_code)
    )
    if dst is None:
        fail(f"No active warehouse found for destination plant {dest_plant_code}")
    return dst, dest_plant_code, None


def validate_plan(svc, payload, actor):
    src = svc._get_warehouse_by_code(code(payload.source_warehouse_code))
    validate_user_warehouse_access(svc._db, actor, src.id)
    if not src.is_active:
        fail("Source and destination warehouses must be active")
    dst, dest_plant_code, dest_wh_code = _resolve_destination_for_plan(svc, payload, src)
    if payload.transfer_type in ("BIN", "STORAGE_LOCATION") and src.id != dst.id:
        fail("Bin and Storage Location orders must stay within one warehouse")
    if payload.transfer_type == "WAREHOUSE" and (src.id == dst.id or src.plant_id != dst.plant_id):
        fail("Warehouse transfer requires different warehouses in the same plant")
    source_sl = code(payload.source_storage_location_code)
    source_sls = set(payload.source_storage_location_codes)
    if source_sls and payload.transfer_type not in ("WAREHOUSE", "PLANT"):
        fail("Multiple source locations are supported only for Warehouse and Plant transfers")
    if source_sl and source_sls and source_sl not in source_sls:
        fail("Source location must be included in selected source locations")
    for sl in source_sls:
        if svc._db.scalar(select(StorageLocation.id).where(
            StorageLocation.warehouse_id == src.id, StorageLocation.storage_location_code == sl,
            StorageLocation.is_active.is_(True))) is None:
            fail("Storage location does not belong to its warehouse or is inactive")
    dest_sl = code(payload.destination_storage_location_code) if dest_wh_code else ""
    if payload.transfer_type in ("BIN", "STORAGE_LOCATION") and (not source_sl or not dest_sl):
        fail("Source and destination storage locations are required")
    for wh, sl in ((src, source_sl), (dst if dest_wh_code else None, dest_sl)):
        if wh and sl and svc._db.scalar(select(StorageLocation.id).where(
            StorageLocation.warehouse_id == wh.id, StorageLocation.storage_location_code == sl,
            StorageLocation.is_active.is_(True))) is None:
            fail("Storage location does not belong to its warehouse or is inactive")
    if payload.transfer_type == "BIN" and source_sl != dest_sl:
        fail("Bin transfer must remain in the same storage location")
    if payload.transfer_type == "STORAGE_LOCATION" and source_sl == dest_sl:
        fail("Storage Location transfer requires different storage locations")
    planned_bins = {}
    for item in payload.items:
        material = svc._get_material_by_code(code(item.material_code))
        if not material.is_active or code(item.uom) != code(material.base_uom):
            fail("Order material must be active and use its base UOM")
        if material.is_serial_managed and item.quantity != item.quantity.to_integral_value():
            fail("Serial-managed quantity must be a whole number")
        if item.source_bin_code:
            bin_code = code(item.source_bin_code)
            if source_sls:
                ctx = svc._get_bin_context(svc._get_bin_by_code(bin_code).id)
                if code(ctx.storage_location.storage_location_code) not in source_sls:
                    fail("Source bin is outside the selected source storage locations")
            candidates = source_bins(svc, actor, payload.source_warehouse_code, item.material_code, source_sl)
            available = sum((Decimal(r["available_quantity"]) for r in candidates
                             if code(r["bin_code"]) == bin_code and code(r["uom"]) == code(item.uom)), Decimal(0))
            key = (code(item.material_code), bin_code, code(item.uom))
            planned_bins[key] = planned_bins.get(key, Decimal(0)) + item.quantity
            if available < planned_bins[key]:
                fail(f"Source bin {bin_code} has insufficient available stock for {item.material_code} in the selected source location")
        if item.destination_bin_code:
            dest_bin_code = code(item.destination_bin_code)
            if item.source_bin_code and code(item.source_bin_code) == dest_bin_code:
                fail("Source and destination bins must differ")
            dest_bin_row = svc._get_bin_by_code(dest_bin_code)
            dest_ctx = svc._get_bin_context(dest_bin_row.id)
            if not dest_ctx.warehouse.is_active or not dest_ctx.storage_location.is_active or not dest_bin_row.is_active:
                fail("Selected destination bin is inactive")
            if payload.transfer_type == "PLANT" and not dest_wh_code:
                if dest_ctx.warehouse.plant_id != dst.plant_id:
                    fail("Selected destination bin belongs to a different plant")
            else:
                if dest_ctx.warehouse.id != dst.id:
                    fail("Selected destination bin belongs to a different warehouse")
                if dest_sl and code(dest_ctx.storage_location.storage_location_code) != dest_sl:
                    fail("Selected destination bin belongs to a different storage location")
    return src, dst, dest_plant_code, dest_wh_code


def create(svc, payload, actor, existing=None, *, initial_status: str = "DRAFT"):
    src, dst, dest_plant_code, dest_wh_code = validate_plan(svc, payload, actor)
    data = payload.model_dump(mode="json")
    data["source_warehouse_code"] = code(data["source_warehouse_code"]) or None
    data["destination_plant_code"] = dest_plant_code
    data["destination_warehouse_code"] = dest_wh_code
    data["source_storage_location_code"] = code(data["source_storage_location_code"]) or None
    data["destination_storage_location_code"] = (code(data["destination_storage_location_code"]) or None) if dest_wh_code else None
    data["external_reference_no"] = code(data.get("external_reference_no")) or None
    data["items"] = [
        dict(
            id=str(uuid.uuid4()),
            material_code=code(i.material_code),
            quantity=str(i.quantity),
            uom=code(i.uom),
            source_bin_code=code(i.source_bin_code) or None,
            destination_bin_code=code(i.destination_bin_code) or None,
        )
        for i in payload.items
    ]
    data.update(scans=[], actions={})
    if existing:
        if existing.status != "DRAFT":
            fail("Only draft orders may be edited")
        order = existing
    else:
        order = TransferOrder(order_no="TRO-" + uuid.uuid4().hex[:16].upper(), transfer_type=payload.transfer_type,
                              status=initial_status, created_by_user_id=actor)
        svc._db.add(order)
    order.transfer_type = payload.transfer_type
    order.source_warehouse_id, order.destination_warehouse_id = src.id, dst.id
    order.data = data
    svc._db.commit()
    return public(order)


def list_orders(svc, actor, status=None, transfer_type=None, limit=100, offset=0):
    stmt = select(TransferOrder)
    permitted = get_user_permitted_warehouse_ids(svc._db, actor)
    if permitted is not None:
        permitted_plant_ids = select(Warehouse.plant_id).where(Warehouse.id.in_(permitted))
        plant_wh_ids = select(Warehouse.id).where(Warehouse.plant_id.in_(permitted_plant_ids))
        stmt = stmt.where(
            or_(
                TransferOrder.source_warehouse_id.in_(permitted),
                TransferOrder.destination_warehouse_id.in_(permitted),
                and_(TransferOrder.transfer_type == "PLANT", TransferOrder.destination_warehouse_id.in_(plant_wh_ids)),
            )
        )
    if status:
        stmt = stmt.where(TransferOrder.status == status)
    if transfer_type:
        stmt = stmt.where(TransferOrder.transfer_type == transfer_type)
    return [public(o) for o in svc._db.scalars(stmt.order_by(TransferOrder.created_at.desc()).offset(offset).limit(limit)).all()]


def validate_bin(svc, order, bin_code, side, actor):
    bin_row = svc._get_bin_by_code(code(bin_code))
    ctx = svc._get_bin_context(bin_row.id)
    if side == "destination" and order.transfer_type == "PLANT" and not (order.data or {}).get("destination_warehouse_code"):
        dest_wh = svc._db.get(Warehouse, order.destination_warehouse_id)
        if dest_wh is None or ctx.warehouse.plant_id != dest_wh.plant_id:
            fail("Scanned destination bin belongs to a different plant")
        if not ctx.warehouse.is_active or not ctx.storage_location.is_active or not bin_row.is_active:
            fail("Scanned bin is inactive")
        return ctx
    wh_id = order.source_warehouse_id if side == "source" else order.destination_warehouse_id
    if ctx.warehouse.id != wh_id:
        fail(f"Scanned {side} bin belongs to a different warehouse")
    sl = order.data.get(f"{side}_storage_location_code")
    source_sls = order.data.get("source_storage_location_codes") or []
    if side == "source" and source_sls and code(ctx.storage_location.storage_location_code) not in source_sls:
        fail("Scanned source bin belongs to an unselected storage location")
    if sl and code(ctx.storage_location.storage_location_code) != code(sl):
        fail(f"Scanned {side} bin belongs to a different storage location")
    if not ctx.warehouse.is_active or not ctx.storage_location.is_active or not bin_row.is_active:
        fail("Scanned bin is inactive")
    return ctx


def add_scan(svc, order, payload, actor):
    data = deepcopy(order.data)
    fingerprint = payload.model_dump(mode="json")
    request_id = str(payload.request_id)
    previous = data["actions"].get(request_id)
    if previous:
        if previous != {"action": "scan", "payload": fingerprint}:
            fail("request_id was already used with different data")
        return public(order)
    if order.status not in ("RELEASED", "IN_PROGRESS", "IN_TRANSIT"):
        fail("Order is not available for scanning")
    item = next((i for i in data["items"] if i["id"] == str(payload.order_item_id)), None)
    if not item or code(item["material_code"]) != code(payload.material_code):
        fail("Scanned material does not match the order line")
    planned_source_bin = code(item.get("source_bin_code"))
    scanned_source_bin = code(payload.source_bin_code)
    if planned_source_bin and scanned_source_bin and scanned_source_bin != planned_source_bin:
        fail("Scanned source bin does not match the order line source bin")
    effective_source_bin = scanned_source_bin or planned_source_bin
    if not effective_source_bin:
        fail("Source bin is required")
    planned_dest_bin = code(item.get("destination_bin_code"))
    scanned_dest_bin = code(payload.destination_bin_code)
    if planned_dest_bin and scanned_dest_bin and scanned_dest_bin != planned_dest_bin:
        fail("Scanned destination bin does not match the order line destination bin")
    effective_dest_bin = scanned_dest_bin or planned_dest_bin or None
    allocated = sum((Decimal(s["quantity"]) for s in data["scans"] if s["order_item_id"] == item["id"]), Decimal(0))
    if allocated + payload.quantity > Decimal(item["quantity"]):
        fail("Scanned quantity exceeds remaining order quantity")
    source = validate_bin(svc, order, effective_source_bin, "source", actor)
    if effective_dest_bin:
        dest = validate_bin(svc, order, effective_dest_bin, "destination", actor)
        if source.bin.id == dest.bin.id:
            fail("Source and destination bins must differ")
    material = svc._get_material_by_code(item["material_code"])
    if not material.is_active:
        fail("Material is inactive")
    serials = payload.serial_numbers
    if material.is_serial_managed and Decimal(len(serials)) != payload.quantity:
        fail("Serial count must equal quantity")
    if not material.is_serial_managed and serials:
        fail("Non-serial material cannot contain serial numbers")
    used = {sn for s in data["scans"] for sn in s["serial_numbers"]}
    if used.intersection(serials):
        fail("Serial has already been scanned for this order")
    batch = svc._get_material_batch_by_code(material_id=material.id, batch_code=code(payload.batch_code)) if payload.batch_code else None
    su = svc._get_storage_unit_by_no(code(payload.su_no)) if payload.su_no else None
    quant = svc._resolve_bin_transfer_source_quant(source_bin_id=source.bin.id, warehouse_id=source.warehouse.id,
        material_id=material.id, batch_id=batch.id if batch else None, storage_unit_id=su.id if su else None,
        quant_id=payload.quant_id, requested_qty=payload.quantity)
    pending_qty = sum((Decimal(s["quantity"]) for s in data["scans"] if s["state"] == "PENDING" and s["quant_id"] == str(quant.id)), Decimal(0))
    if Decimal(quant.available_qty) < pending_qty + payload.quantity:
        fail("Insufficient available stock for pending scans")
    if code(quant.uom) != item["uom"]:
        fail("Stock UOM does not match order UOM")
    for sn in serials:
        serial = svc._db.scalar(select(MaterialSerial).where(MaterialSerial.serial_number == sn))
        if serial is None or serial.material_id != material.id or serial.bin_id != source.bin.id or code(serial.status) not in ("AVAILABLE", "STORED"):
            fail("Serial is not available in the scanned source bin")
        if serial.batch_id != quant.batch_id:
            fail("Serial batch does not match selected stock")
    scan = dict(id=str(uuid.uuid4()), order_item_id=item["id"], material_code=item["material_code"], quantity=str(payload.quantity),
                uom=item["uom"], source_bin_code=effective_source_bin, destination_bin_code=effective_dest_bin,
                serial_numbers=serials, quant_id=str(quant.id), batch_code=quant.batch.batch_code if quant.batch else None,
                su_no=quant.storage_unit.su_no if quant.storage_unit else None, state="PENDING", actor_user_id=actor)
    data["scans"].append(scan)
    data["actions"][request_id] = {"action": "scan", "payload": fingerprint}
    order.data = data
    order.status = "IN_TRANSIT" if any(s["state"] == "IN_TRANSIT" for s in data["scans"]) else "IN_PROGRESS"
    svc._db.commit()
    return public(order)


def update_status(order, data):
    if any(s["state"] == "IN_TRANSIT" for s in data["scans"]):
        order.status = "IN_TRANSIT"
    elif all(sum((Decimal(s["quantity"]) for s in data["scans"] if s["order_item_id"] == i["id"] and s["state"] == "COMPLETED"), Decimal(0)) == Decimal(i["quantity"]) for i in data["items"]):
        order.status = "COMPLETED"
    else:
        order.status = "IN_PROGRESS"


def post(svc, order, payload, actor, action):
    data = deepcopy(order.data)
    request_id = str(payload.request_id)
    fingerprint = {"action": action, "payload": payload.model_dump(mode="json")}
    if request_id in data["actions"]:
        if data["actions"][request_id] != fingerprint:
            fail("request_id was already used with different data")
        return public(order)
    if order.status in ("DRAFT", "COMPLETED", "CANCELLED"):
        fail("Order is not available for execution")
    inter = order.transfer_type in ("WAREHOUSE", "PLANT")
    if action == "confirm" and inter or action in ("dispatch", "receive") and not inter:
        fail("Action is not valid for this transfer type")
    # Stable warehouse lock order serializes postings from this workflow, including destination creation.
    svc._db.scalars(select(Warehouse).where(Warehouse.id.in_([order.source_warehouse_id, order.destination_warehouse_id])).order_by(Warehouse.id).with_for_update()).all()
    inner = WarehouseOpsService(FlushSession(svc._db))
    if action == "receive":
        scans = [s for s in data["scans"] if s["id"] == str(payload.scan_id) and s["state"] == "IN_TRANSIT"]
    else:
        scans = [s for s in data["scans"] if s["state"] == "PENDING"]
    if not scans:
        fail("No eligible scans to execute")
    svc._db.scalars(select(InventoryQuant).where(InventoryQuant.warehouse_id == order.source_warehouse_id).order_by(InventoryQuant.id).with_for_update()).all()
    serial_numbers = [sn for s in scans for sn in s["serial_numbers"]]
    if serial_numbers:
        svc._db.scalars(select(MaterialSerial).where(MaterialSerial.serial_number.in_(serial_numbers)).order_by(MaterialSerial.id).with_for_update()).all()
    for scan in scans:
        if action == "receive":
            validate_bin(svc, order, payload.destination_bin_code, "destination", actor)
            inner.confirm_plant_transfer_document(uuid.UUID(scan["document_id"]), PlantTransferConfirmRequest(to_bin_code=code(payload.destination_bin_code)), actor_user_id=actor)
            scan.update(state="COMPLETED", destination_bin_code=code(payload.destination_bin_code), received_by_user_id=actor)
            continue
        material = svc._get_material_by_code(scan["material_code"])
        if not material.is_active:
            fail("Material is inactive")
        # Recheck the source and scanned serials immediately before stock posting.
        source = validate_bin(svc, order, scan["source_bin_code"], "source", actor)
        for sn in scan["serial_numbers"]:
            serial = svc._db.scalar(select(MaterialSerial).where(MaterialSerial.serial_number == sn))
            if serial is None or serial.bin_id != source.bin.id or code(serial.status) not in ("AVAILABLE", "STORED"):
                fail("Scanned serial is no longer available in its source bin")
        row = dict(material_code=scan["material_code"], quantity=scan["quantity"], uom=scan["uom"], from_bin_code=scan["source_bin_code"],
                   to_bin_code=scan["destination_bin_code"], quant_id=scan["quant_id"], batch_code=scan["batch_code"], su_no=scan["su_no"], serial_numbers=scan["serial_numbers"])
        if not inter:
            if not scan["destination_bin_code"]:
                fail("Scan a destination bin before confirming")
            validate_bin(svc, order, scan["destination_bin_code"], "destination", actor)
        if order.transfer_type == "BIN":
            result = transfers.execute_bin_transfer(inner, BinTransferExecuteRequest(**row), actor_user_id=actor)
            scan["transaction_no"] = result.transaction_no
        elif order.transfer_type == "STORAGE_LOCATION":
            doc = inner.create_storage_location_transfer_document(StorageLocationTransferCreateRequest(
                source_warehouse_code=data["source_warehouse_code"], destination_warehouse_code=data["destination_warehouse_code"],
                source_storage_location_code=data["source_storage_location_code"], destination_storage_location_code=data["destination_storage_location_code"],
                external_reference_no=order.order_no, items=[row]), actor_user_id=actor)
            inner.confirm_storage_location_transfer_document(doc.id, StorageLocationTransferConfirmRequest(), actor_user_id=actor)
            scan["document_id"] = str(doc.id)
        else:
            row["to_bin_code"] = None
            doc = inner.create_plant_transfer_document(PlantTransferCreateRequest(source_warehouse_code=data["source_warehouse_code"],
                destination_warehouse_code=data.get("destination_warehouse_code"), destination_plant_code=data.get("destination_plant_code"),
                external_reference_no=order.order_no, items=[row]), actor_user_id=actor)
            scan["document_id"] = str(doc.id)
        # WH mobile flow: select destination warehouse only — auto-receive into an active dest bin.
        if order.transfer_type == "WAREHOUSE":
            dest_bin_code = _first_active_destination_bin_code(
                svc, order, scan.get("destination_bin_code")
            )
            if not dest_bin_code:
                fail("No active destination bin found in the destination warehouse")
            validate_bin(svc, order, dest_bin_code, "destination", actor)
            inner.confirm_plant_transfer_document(
                uuid.UUID(scan["document_id"]),
                PlantTransferConfirmRequest(to_bin_code=dest_bin_code),
                actor_user_id=actor,
            )
            scan.update(
                state="COMPLETED",
                destination_bin_code=dest_bin_code,
                received_by_user_id=actor,
            )
        elif inter:
            scan["state"] = "IN_TRANSIT"
        else:
            scan["state"] = "COMPLETED"
        scan["posted_by_user_id"] = actor
    data["actions"][request_id] = fingerprint
    order.data = data
    update_status(order, data)
    svc._db.commit()
    from core.redis_cache import invalidate_inventory_caches
    try:
        invalidate_inventory_caches()
    except Exception:
        pass
    return public(order)
