"""Web planning and mobile execution API for all four transfer types."""
from copy import deepcopy
from typing import Annotated
import uuid
from fastapi import APIRouter, Body, Depends, Query
from core.auth import CurrentUser, get_current_user
from core.permissions import require_permission
from modules.errors import ConflictError, NotFoundError
from modules.warehouse.routers.common import get_actor_user_id, get_warehouse_ops_service, translate_warehouse_error
from modules.warehouse.service import InvalidWarehouseOperationError, WarehouseOpsService
from modules.warehouse.services import transfer_orders as service
from modules.warehouse.transfer_order_schema import (
    ACTION_REQUEST_EXAMPLES, OrderActionPublic, OrderCreate, ScanCreate, Execute, Receipt, DestinationScan, OrderPublic,
)

router = APIRouter(prefix="/transfer-orders", tags=["transfer-orders"])
Svc = Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)]
Actor = Annotated[CurrentUser, Depends(get_current_user)]
View = Annotated[None, Depends(require_permission("warehouse_ops.tasks.view"))]
Write = Annotated[None, Depends(require_permission("warehouse_ops.tasks.confirm"))]
ScanPermission = Annotated[None, Depends(require_permission("warehouse_ops.tasks.scan"))]


def run(svc, callback):
    try:
        return callback()
    except (ConflictError, NotFoundError, InvalidWarehouseOperationError, ValueError) as exc:
        svc._db.rollback()
        raise translate_warehouse_error(exc) from exc
    except Exception:
        svc._db.rollback()
        raise


def run_action(svc, request_id: uuid.UUID, callback):
    result = run(svc, callback)
    return {**result, "request_id": str(request_id)}


@router.get("", response_model=list[OrderPublic])
def list_orders(svc: Svc, current: Actor, _: View, status: str | None = None, transfer_type: str | None = None,
                limit: int = Query(default=20, ge=1, le=500), offset: int = Query(0, ge=0)):
    return run(svc, lambda: service.list_orders(svc, get_actor_user_id(current), status, transfer_type, limit, offset))


@router.post("", status_code=201, response_model=OrderPublic)
def create_order(payload: OrderCreate, svc: Svc, current: Actor, _: Write):
    return run(svc, lambda: service.create(svc, payload, get_actor_user_id(current)))


@router.get("/options")
def options(svc: Svc, current: Actor, _: View):
    from sqlalchemy import select
    from core.permissions import get_user_permitted_warehouse_ids
    from modules.platform.org_units.model import OrgUnit
    from modules.platform.warehouse.model import Warehouse
    from modules.platform.storage_location.model import StorageLocation
    from modules.platform.bin.model import Bin
    permitted = get_user_permitted_warehouse_ids(svc._db, get_actor_user_id(current))
    plants = svc._db.scalars(select(OrgUnit).where(OrgUnit.type == "PLANT").order_by(OrgUnit.code)).all()
    warehouses = svc._db.scalars(select(Warehouse).where(Warehouse.is_active.is_(True)).order_by(Warehouse.warehouse_code)).all()
    locations = svc._db.scalars(select(StorageLocation).where(StorageLocation.is_active.is_(True)).order_by(StorageLocation.storage_location_code)).all()
    bins = svc._db.execute(
        select(
            Bin.bin_code,
            Bin.bin_name,
            StorageLocation.id.label("storage_location_id"),
            StorageLocation.storage_location_code,
            StorageLocation.warehouse_id,
        )
        .join(StorageLocation, StorageLocation.id == Bin.storage_location_id)
        .where(Bin.is_active.is_(True), StorageLocation.is_active.is_(True))
        .order_by(Bin.bin_code)
    ).all()
    return {
        "plants": [{"id": p.id, "code": p.code, "name": p.name} for p in plants],
        "warehouses": [{"warehouse_code": w.warehouse_code, "warehouse_name": w.warehouse_name,
                 "plant_id": w.plant_id, "id": str(w.id), "can_source": permitted is None or w.id in permitted} for w in warehouses],
        "storage_locations": [{"id": str(s.id), "storage_location_code": s.storage_location_code, "warehouse_id": str(s.warehouse_id)} for s in locations],
        "bins": [
            {
                "bin_code": b.bin_code,
                "bin_name": b.bin_name,
                "storage_location_id": str(b.storage_location_id),
                "storage_location_code": b.storage_location_code,
                "warehouse_id": str(b.warehouse_id),
            }
            for b in bins
        ],
    }


@router.get("/source-stock")
def source_stock(svc: Svc, current: Actor, _: View,
                 warehouse_code: str = Query(min_length=1, max_length=64),
                 storage_location_code: str | None = None):
    return run(svc, lambda: service.source_stock(svc, get_actor_user_id(current), warehouse_code, storage_location_code))


@router.get("/source-bins")
def source_bins(svc: Svc, current: Actor, _: View,
                warehouse_code: str = Query(min_length=1, max_length=64),
                material_code: str = Query(min_length=1, max_length=64),
                storage_location_code: str | None = None):
    return run(svc, lambda: service.source_bins(svc, get_actor_user_id(current), warehouse_code, material_code, storage_location_code))


@router.get("/{order_id}", response_model=OrderPublic)
def get_order(order_id: uuid.UUID, svc: Svc, current: Actor, _: View):
    return run(svc, lambda: service.public(service.load(svc, order_id, get_actor_user_id(current))))


@router.patch("/{order_id}", response_model=OrderPublic)
def edit_order(order_id: uuid.UUID, payload: OrderCreate, svc: Svc, current: Actor, _: Write):
    actor = get_actor_user_id(current)
    return run(svc, lambda: service.create(svc, payload, actor, existing=service.load(svc, order_id, actor, "source")))


@router.post("/{order_id}/release", response_model=OrderPublic)
def release_order(order_id: uuid.UUID, svc: Svc, current: Actor, _: Write):
    def release():
        order = service.load(svc, order_id, get_actor_user_id(current), "source")
        if order.status not in ("DRAFT", "RELEASED"):
            service.fail("Only draft orders can be released")
        service.validate_plan(svc, OrderCreate.model_validate({k: v for k, v in order.data.items() if k not in ("scans", "actions", "items")} | {
            "items": [{k: v for k, v in i.items() if k != "id"} for i in order.data["items"]]}), get_actor_user_id(current))
        order.status = "RELEASED"
        svc._db.commit()
        return service.public(order)
    return run(svc, release)


@router.post("/{order_id}/scan", response_model=OrderActionPublic)
def scan(order_id: uuid.UUID, payload: Annotated[ScanCreate, Body(openapi_examples=ACTION_REQUEST_EXAMPLES["scan"])],
         svc: Svc, current: Actor, _: ScanPermission):
    actor = get_actor_user_id(current)
    return run_action(svc, payload.request_id, lambda: service.add_scan(svc, service.load(svc, order_id, actor, "source"), payload, actor))


@router.delete("/{order_id}/scans/{scan_id}", response_model=OrderPublic)
def delete_scan(order_id: uuid.UUID, scan_id: uuid.UUID, svc: Svc, current: Actor, _: ScanPermission):
    def remove():
        order = service.load(svc, order_id, get_actor_user_id(current), "source")
        if order.status in ("CANCELLED", "COMPLETED"):
            service.fail("Order is closed")
        data = deepcopy(order.data)
        found = next((s for s in data["scans"] if s["id"] == str(scan_id)), None)
        if found and found["state"] != "PENDING":
            service.fail("Posted scans cannot be deleted")
        data["scans"] = [s for s in data["scans"] if s["id"] != str(scan_id)]
        order.data = data
        svc._db.commit()
        return service.public(order)
    return run(svc, remove)


@router.patch("/{order_id}/scans/{scan_id}/destination", response_model=OrderPublic)
def scan_destination(order_id: uuid.UUID, scan_id: uuid.UUID, payload: DestinationScan, svc: Svc, current: Actor, _: ScanPermission):
    def update():
        actor = get_actor_user_id(current)
        order = service.load(svc, order_id, actor, "source")
        if order.status in ("DRAFT", "CANCELLED", "COMPLETED"):
            service.fail("Order is not available for scanning")
        data = deepcopy(order.data)
        scan = next((s for s in data["scans"] if s["id"] == str(scan_id)), None)
        if scan is None:
            raise NotFoundError("Transfer scan", str(scan_id))
        if scan["state"] != "PENDING":
            service.fail("Posted scans cannot be edited")
        item = next((i for i in data["items"] if i["id"] == scan["order_item_id"]), None)
        if item and item.get("destination_bin_code") and service.code(payload.destination_bin_code) != service.code(item["destination_bin_code"]):
            service.fail("Scanned destination bin does not match the order line destination bin")
        destination = service.validate_bin(svc, order, payload.destination_bin_code, "destination", actor)
        source = svc._get_bin_by_code(scan["source_bin_code"])
        if destination.bin.id == source.id:
            service.fail("Source and destination bins must differ")
        scan["destination_bin_code"] = service.code(payload.destination_bin_code)
        order.data = data
        svc._db.commit()
        return service.public(order)
    return run(svc, update)


@router.post("/{order_id}/confirm", response_model=OrderActionPublic)
def confirm(order_id: uuid.UUID, payload: Annotated[Execute, Body(openapi_examples=ACTION_REQUEST_EXAMPLES["confirm"])],
            svc: Svc, current: Actor, _: Write):
    actor = get_actor_user_id(current)
    return run_action(svc, payload.request_id, lambda: service.post(svc, service.load(svc, order_id, actor, "source"), payload, actor, "confirm"))


@router.post("/{order_id}/dispatch", response_model=OrderActionPublic)
def dispatch(order_id: uuid.UUID, payload: Annotated[Execute, Body(openapi_examples=ACTION_REQUEST_EXAMPLES["dispatch"])],
             svc: Svc, current: Actor, _: Write):
    actor = get_actor_user_id(current)
    return run_action(svc, payload.request_id, lambda: service.post(svc, service.load(svc, order_id, actor, "source"), payload, actor, "dispatch"))


@router.post("/{order_id}/receive", response_model=OrderActionPublic)
def receive(order_id: uuid.UUID, payload: Annotated[Receipt, Body(openapi_examples=ACTION_REQUEST_EXAMPLES["receive"])],
            svc: Svc, current: Actor, _: Write):
    actor = get_actor_user_id(current)
    return run_action(svc, payload.request_id, lambda: service.post(svc, service.load(svc, order_id, actor, "destination"), payload, actor, "receive"))


@router.post("/{order_id}/cancel", response_model=OrderPublic)
def cancel(order_id: uuid.UUID, svc: Svc, current: Actor, _: Write):
    def close():
        order = service.load(svc, order_id, get_actor_user_id(current), "source")
        if order.status == "COMPLETED" or any(s["state"] == "IN_TRANSIT" for s in order.data["scans"]):
            service.fail("Completed orders cannot be cancelled; receive in-transit stock before cancelling the remainder")
        order.status = "CANCELLED"
        data = deepcopy(order.data)
        data["scans"] = [s for s in data["scans"] if s["state"] != "PENDING"]
        order.data = data
        svc._db.commit()
        return service.public(order)
    return run(svc, close)
