from __future__ import annotations

import uuid
from datetime import UTC, datetime
from decimal import Decimal
from typing import Annotated, Any

from fastapi import APIRouter, Depends, Query
from sqlalchemy import Select, func, or_, select
from sqlalchemy.orm import Session, selectinload

from core.auth import CurrentUser, get_current_user
from db.session import get_db
from modules.platform.bin.model import Bin
from modules.platform.roles.model import Role
from modules.platform.storage_location.model import StorageLocation
from modules.platform.users.model import User
from modules.platform.warehouse.model import Warehouse
from modules.warehouse.model import (
    InventoryQuant,
    Material,
    PhysicalInventoryDocument,
    StorageUnit,
    Supplier,
    WarehouseDocument,
    WarehouseDocumentItem,
    WarehouseLabel,
    WarehouseTask,
)
from modules.warehouse.service import (
    GOODS_RECEIPT_DOCUMENT_TYPES,
    PUTAWAY_DOCUMENT_TYPES,
    RETURN_DOCUMENT_TYPES,
    TRANSFER_DOCUMENT_TYPES,
)

from .schema import (
    WorkspaceDashboardHierarchySummary,
    WorkspaceDashboardMasterDataSummary,
    WorkspaceDashboardOperationsSummary,
    WorkspaceDashboardStockSummary,
    WorkspaceDashboardSummary,
)

router = APIRouter(prefix="/dashboard", tags=["dashboard"])

_QUANTITY_SCALE = Decimal("0.001")


def _scalar_int(db: Session, stmt: Select[Any]) -> int:
    return int(db.scalar(stmt) or 0)


def _scalar_decimal(db: Session, stmt: Select[Any]) -> Decimal:
    raw = db.scalar(stmt)
    if raw is None:
        return Decimal("0")
    if isinstance(raw, Decimal):
        return raw
    return Decimal(str(raw))


def _format_quantity(value: Decimal) -> str:
    return f"{value.quantize(_QUANTITY_SCALE):f}"


def _positive_stock_clause():
    return or_(
        InventoryQuant.available_qty > 0,
        InventoryQuant.allocated_qty > 0,
        InventoryQuant.blocked_qty > 0,
    )


def _resolve_scoped_warehouse_ids(
    db: Session,
    *,
    user_id: int,
    warehouse_code: str | None = None,
) -> list[uuid.UUID] | None:
    """
    Return warehouse UUIDs the user may see.
    None = unrestricted. Empty list = restricted but no matching warehouses.
    """
    user = db.scalar(
        select(User)
        .where(User.id == user_id)
        .options(
            selectinload(User.roles).selectinload(Role.warehouses),
            selectinload(User.roles).selectinload(Role.org_units),
        )
    )
    if user is None or user.is_superuser:
        scoped_ids: set[uuid.UUID] | None = None
    else:
        roles = list(user.roles or [])
        warehouse_scope_all = False
        plant_scope_all = False
        warehouse_ids: set[uuid.UUID] = set()
        plant_ids: set[int] = set()
        for role in roles:
            role_warehouses = list(role.warehouses or [])
            if not role_warehouses:
                warehouse_scope_all = True
            else:
                warehouse_ids.update(w.id for w in role_warehouses)
            role_plants = list(role.org_units or [])
            if not role_plants:
                plant_scope_all = True
            else:
                plant_ids.update(p.id for p in role_plants)

        if warehouse_scope_all and plant_scope_all:
            scoped_ids = None
        elif not warehouse_scope_all:
            scoped_ids = set(warehouse_ids)
            if not plant_scope_all and plant_ids:
                scoped_ids = {
                    wid
                    for wid in scoped_ids
                    if (wh := db.get(Warehouse, wid)) is not None and wh.plant_id in plant_ids
                }
        elif not plant_scope_all:
            rows = db.scalars(
                select(Warehouse.id).where(Warehouse.plant_id.in_(sorted(plant_ids)))
            ).all()
            scoped_ids = set(rows)
        else:
            scoped_ids = None

    if warehouse_code:
        code = warehouse_code.strip().upper()
        matched = db.scalar(select(Warehouse.id).where(Warehouse.warehouse_code == code))
        if matched is None:
            return []
        if scoped_ids is None:
            return [matched]
        return [matched] if matched in scoped_ids else []

    if scoped_ids is None:
        return None
    return sorted(scoped_ids, key=str)


def build_workspace_dashboard_summary(
    db: Session,
    *,
    warehouse_ids: list[uuid.UUID] | None = None,
) -> WorkspaceDashboardSummary:
    positive_stock = _positive_stock_clause()
    scoped = warehouse_ids is not None
    ids = warehouse_ids or []

    warehouse_stmt = select(func.count()).select_from(Warehouse)
    if scoped:
        warehouse_stmt = warehouse_stmt.where(Warehouse.id.in_(ids))
    warehouses_total = _scalar_int(db, warehouse_stmt)

    warehouses_active_stmt = select(func.count()).select_from(Warehouse).where(Warehouse.is_active.is_(True))
    if scoped:
        warehouses_active_stmt = warehouses_active_stmt.where(Warehouse.id.in_(ids))
    warehouses_active = _scalar_int(db, warehouses_active_stmt)

    sloc_stmt = select(func.count()).select_from(StorageLocation)
    if scoped:
        sloc_stmt = sloc_stmt.where(StorageLocation.warehouse_id.in_(ids))
    storage_locations_total = _scalar_int(db, sloc_stmt)

    sloc_active_stmt = (
        select(func.count()).select_from(StorageLocation).where(StorageLocation.is_active.is_(True))
    )
    if scoped:
        sloc_active_stmt = sloc_active_stmt.where(StorageLocation.warehouse_id.in_(ids))
    storage_locations_active = _scalar_int(db, sloc_active_stmt)

    bin_base = select(func.count()).select_from(Bin)
    if scoped:
        bin_base = bin_base.join(StorageLocation, StorageLocation.id == Bin.storage_location_id).where(
            StorageLocation.warehouse_id.in_(ids)
        )
    bins_total = _scalar_int(db, bin_base)

    bins_active_stmt = select(func.count()).select_from(Bin).where(Bin.is_active.is_(True))
    if scoped:
        bins_active_stmt = bins_active_stmt.join(
            StorageLocation, StorageLocation.id == Bin.storage_location_id
        ).where(StorageLocation.warehouse_id.in_(ids))
    bins_active = _scalar_int(db, bins_active_stmt)

    occupied_stmt = (
        select(func.count(func.distinct(InventoryQuant.bin_id)))
        .select_from(InventoryQuant)
        .join(Bin, Bin.id == InventoryQuant.bin_id)
        .where(Bin.is_active.is_(True), positive_stock)
    )
    if scoped:
        occupied_stmt = occupied_stmt.where(InventoryQuant.warehouse_id.in_(ids))
    occupied_bins_total = _scalar_int(db, occupied_stmt)
    empty_bins_total = max(bins_active - occupied_bins_total, 0)

    users_total = _scalar_int(db, select(func.count()).select_from(User))
    users_active = _scalar_int(
        db,
        select(func.count()).select_from(User).where(User.is_active.is_(True)),
    )
    materials_total = _scalar_int(db, select(func.count()).select_from(Material))
    materials_active = _scalar_int(
        db,
        select(func.count()).select_from(Material).where(Material.is_active.is_(True)),
    )
    suppliers_total = _scalar_int(db, select(func.count()).select_from(Supplier))
    suppliers_active = _scalar_int(
        db,
        select(func.count()).select_from(Supplier).where(Supplier.is_active.is_(True)),
    )

    su_stmt = select(func.count()).select_from(StorageUnit)
    if scoped:
        su_stmt = su_stmt.where(StorageUnit.warehouse_id.in_(ids))
    storage_units_total = _scalar_int(db, su_stmt)

    su_locked_stmt = select(func.count()).select_from(StorageUnit).where(StorageUnit.is_locked.is_(True))
    if scoped:
        su_locked_stmt = su_locked_stmt.where(StorageUnit.warehouse_id.in_(ids))
    storage_units_locked = _scalar_int(db, su_locked_stmt)

    stock_stmt = select(func.count()).select_from(InventoryQuant).where(positive_stock)
    if scoped:
        stock_stmt = stock_stmt.where(InventoryQuant.warehouse_id.in_(ids))
    stock_positions_total = _scalar_int(db, stock_stmt)

    materials_stock_stmt = (
        select(func.count(func.distinct(InventoryQuant.material_id)))
        .select_from(InventoryQuant)
        .where(positive_stock)
    )
    if scoped:
        materials_stock_stmt = materials_stock_stmt.where(InventoryQuant.warehouse_id.in_(ids))
    materials_in_stock_total = _scalar_int(db, materials_stock_stmt)

    batches_stock_stmt = (
        select(func.count(func.distinct(InventoryQuant.batch_id)))
        .select_from(InventoryQuant)
        .where(positive_stock, InventoryQuant.batch_id.is_not(None))
    )
    if scoped:
        batches_stock_stmt = batches_stock_stmt.where(InventoryQuant.warehouse_id.in_(ids))
    batches_in_stock_total = _scalar_int(db, batches_stock_stmt)

    su_stock_stmt = (
        select(func.count(func.distinct(InventoryQuant.storage_unit_id)))
        .select_from(InventoryQuant)
        .where(positive_stock, InventoryQuant.storage_unit_id.is_not(None))
    )
    if scoped:
        su_stock_stmt = su_stock_stmt.where(InventoryQuant.warehouse_id.in_(ids))
    storage_units_in_stock_total = _scalar_int(db, su_stock_stmt)

    available_qty_stmt = select(func.coalesce(func.sum(InventoryQuant.available_qty), 0)).select_from(
        InventoryQuant
    )
    allocated_qty_stmt = select(func.coalesce(func.sum(InventoryQuant.allocated_qty), 0)).select_from(
        InventoryQuant
    )
    blocked_qty_stmt = select(func.coalesce(func.sum(InventoryQuant.blocked_qty), 0)).select_from(
        InventoryQuant
    )
    if scoped:
        available_qty_stmt = available_qty_stmt.where(InventoryQuant.warehouse_id.in_(ids))
        allocated_qty_stmt = allocated_qty_stmt.where(InventoryQuant.warehouse_id.in_(ids))
        blocked_qty_stmt = blocked_qty_stmt.where(InventoryQuant.warehouse_id.in_(ids))

    available_qty_total = _format_quantity(_scalar_decimal(db, available_qty_stmt))
    allocated_qty_total = _format_quantity(_scalar_decimal(db, allocated_qty_stmt))
    blocked_qty_total = _format_quantity(_scalar_decimal(db, blocked_qty_stmt))

    pending_labels_query = (
        select(WarehouseDocumentItem.id)
        .join(WarehouseDocument, WarehouseDocument.id == WarehouseDocumentItem.document_id)
        .outerjoin(WarehouseLabel, WarehouseLabel.document_item_id == WarehouseDocumentItem.id)
        .where(WarehouseDocument.document_type.in_(PUTAWAY_DOCUMENT_TYPES))
    )
    if scoped:
        pending_labels_query = pending_labels_query.where(WarehouseDocument.warehouse_id.in_(ids))
    pending_labels_subquery = (
        pending_labels_query.group_by(WarehouseDocumentItem.id)
        .having(func.count(WarehouseLabel.id) == 0)
        .subquery()
    )
    pending_labels_total = _scalar_int(
        db,
        select(func.count()).select_from(pending_labels_subquery),
    )

    gr_stmt = (
        select(func.count())
        .select_from(WarehouseDocument)
        .where(WarehouseDocument.document_type.in_(GOODS_RECEIPT_DOCUMENT_TYPES))
    )
    open_gr_stmt = (
        select(func.count())
        .select_from(WarehouseDocument)
        .where(
            WarehouseDocument.document_type.in_(GOODS_RECEIPT_DOCUMENT_TYPES),
            WarehouseDocument.status == "OPEN",
        )
    )
    putaway_stmt = (
        select(func.count())
        .select_from(WarehouseTask)
        .where(
            WarehouseTask.task_type == "PUTAWAY",
            WarehouseTask.status == "OPEN",
        )
    )
    issue_stmt = (
        select(func.count())
        .select_from(WarehouseTask)
        .where(
            WarehouseTask.task_type != "PUTAWAY",
            WarehouseTask.status == "OPEN",
        )
    )
    transfer_stmt = (
        select(func.count())
        .select_from(WarehouseDocument)
        .where(
            WarehouseDocument.document_type.in_(TRANSFER_DOCUMENT_TYPES),
            WarehouseDocument.status == "OPEN",
        )
    )
    return_stmt = (
        select(func.count())
        .select_from(WarehouseDocument)
        .where(
            WarehouseDocument.document_type.in_(RETURN_DOCUMENT_TYPES),
            WarehouseDocument.status == "OPEN",
        )
    )
    pi_stmt = (
        select(func.count())
        .select_from(PhysicalInventoryDocument)
        .where(PhysicalInventoryDocument.status == "OPEN")
    )
    if scoped:
        gr_stmt = gr_stmt.where(WarehouseDocument.warehouse_id.in_(ids))
        open_gr_stmt = open_gr_stmt.where(WarehouseDocument.warehouse_id.in_(ids))
        putaway_stmt = putaway_stmt.where(WarehouseTask.warehouse_id.in_(ids))
        issue_stmt = issue_stmt.where(WarehouseTask.warehouse_id.in_(ids))
        transfer_stmt = transfer_stmt.where(WarehouseDocument.warehouse_id.in_(ids))
        return_stmt = return_stmt.where(WarehouseDocument.warehouse_id.in_(ids))
        pi_stmt = pi_stmt.where(PhysicalInventoryDocument.warehouse_id.in_(ids))

    return WorkspaceDashboardSummary(
        generated_at=datetime.now(UTC),
        hierarchy=WorkspaceDashboardHierarchySummary(
            warehouses_total=warehouses_total,
            warehouses_active=warehouses_active,
            storage_locations_total=storage_locations_total,
            storage_locations_active=storage_locations_active,
            bins_total=bins_total,
            bins_active=bins_active,
            occupied_bins_total=occupied_bins_total,
            empty_bins_total=empty_bins_total,
        ),
        master_data=WorkspaceDashboardMasterDataSummary(
            users_total=users_total,
            users_active=users_active,
            materials_total=materials_total,
            materials_active=materials_active,
            suppliers_total=suppliers_total,
            suppliers_active=suppliers_active,
            storage_units_total=storage_units_total,
            storage_units_locked=storage_units_locked,
        ),
        stock=WorkspaceDashboardStockSummary(
            stock_positions_total=stock_positions_total,
            materials_in_stock_total=materials_in_stock_total,
            batches_in_stock_total=batches_in_stock_total,
            storage_units_in_stock_total=storage_units_in_stock_total,
            available_qty_total=available_qty_total,
            allocated_qty_total=allocated_qty_total,
            blocked_qty_total=blocked_qty_total,
        ),
        operations=WorkspaceDashboardOperationsSummary(
            pending_labels_total=pending_labels_total,
            goods_receipts_total=_scalar_int(db, gr_stmt),
            open_goods_receipts_total=_scalar_int(db, open_gr_stmt),
            putaway_tasks_open=_scalar_int(db, putaway_stmt),
            issue_tasks_open=_scalar_int(db, issue_stmt),
            transfer_documents_open=_scalar_int(db, transfer_stmt),
            return_documents_open=_scalar_int(db, return_stmt),
            inventory_counts_open=_scalar_int(db, pi_stmt),
        ),
    )


@router.get("/summary", response_model=WorkspaceDashboardSummary)
def get_dashboard_summary(
    current: Annotated[CurrentUser, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
    warehouse_code: str | None = Query(default=None),
) -> WorkspaceDashboardSummary:
    warehouse_ids = _resolve_scoped_warehouse_ids(
        db,
        user_id=int(current.subject),
        warehouse_code=warehouse_code,
    )
    return build_workspace_dashboard_summary(db, warehouse_ids=warehouse_ids)


def _overview_context(db, current, warehouse_code):
    from core.permissions import _get_cached_permission_snapshot, _has_permissions, get_user_permitted_warehouse_ids
    user_id = int(current.subject)
    permitted = get_user_permitted_warehouse_ids(db, user_id)
    if warehouse_code:
        wid = db.scalar(select(Warehouse.id).where(Warehouse.warehouse_code == warehouse_code.strip().upper()))
        ids = [wid] if wid is not None and (permitted is None or wid in permitted) else []
    else:
        ids = sorted(permitted, key=str) if permitted is not None else None
    snapshot = _get_cached_permission_snapshot(db, user_id)
    return ids, snapshot, lambda permission: _has_permissions(snapshot, (permission,))


@router.get("/overview")
def get_overview(current: Annotated[CurrentUser, Depends(get_current_user)],
                 db: Annotated[Session, Depends(get_db)], warehouse_code: str | None = None, include_charts: bool = True):
    from core import redis_cache
    from .overview import overview
    ids, snapshot, allowed = _overview_context(db, current, warehouse_code)
    key = redis_cache.cache_key('dashboard', warehouses=ids, superuser=snapshot.is_superuser,
                                permissions=sorted(snapshot.permission_codes), include_charts=include_charts)
    cached = redis_cache.get_json(key)
    if cached is not None:
        return cached
    result = overview(db, ids, allowed, include_charts=include_charts)
    redis_cache.set_json(key, result, ttl_seconds=15)
    return result


@router.get("/material-attention")
def get_material_attention(current: Annotated[CurrentUser, Depends(get_current_user)],
                           db: Annotated[Session, Depends(get_db)], warehouse_code: str | None = None,
                           status: str = 'all', show_all: bool = False,
                           page: int = Query(1, ge=1), page_size: int = Query(5, ge=1, le=100)):
    from fastapi import HTTPException
    from .overview import attention
    ids, _, allowed = _overview_context(db, current, warehouse_code)
    if not (allowed('warehouse_ops.inventory.view') and (allowed('warehouse_ops.materials.view') or allowed('warehouse_ops.labels.view'))):
        raise HTTPException(status_code=403, detail='Permission denied')
    return attention(db, ids, warehouse_code or '', status, show_all, page, page_size)


@router.get("/catalog")
def get_dashboard_catalog(current: Annotated[CurrentUser, Depends(get_current_user)], db: Annotated[Session, Depends(get_db)]):
    from core.permissions import get_user_permitted_warehouse_ids
    from modules.platform.org_units.model import OrgUnit
    ids = get_user_permitted_warehouse_ids(db, int(current.subject))
    stmt = select(Warehouse).options(selectinload(Warehouse.plant)).order_by(Warehouse.warehouse_code)
    if ids is not None:
        stmt = stmt.where(Warehouse.id.in_(ids))
    rows = db.scalars(stmt).all()
    return dict(warehouses=[dict(id=str(w.id), warehouse_code=w.warehouse_code, warehouse_name=w.warehouse_name,
        plant_id=w.plant_id, plant_code=w.plant.code if w.plant else None, is_active=w.is_active, is_quality_inspection_enabled=w.is_quality_inspection_enabled,
        is_rfid_enabled=w.is_rfid_enabled,
        material_scan_mode=getattr(w, "material_scan_mode", None) or "SCANNER_CODE",
        bin_scan_mode=getattr(w, "bin_scan_mode", None) or "SCANNER_CODE") for w in rows],
        plants=[dict(id=p.id, code=p.code, name=p.name) for p in {w.plant_id:w.plant for w in rows if w.plant}.values()])
