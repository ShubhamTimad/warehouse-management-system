from __future__ import annotations

from datetime import UTC, datetime
from decimal import Decimal
from typing import Annotated, Any

from fastapi import APIRouter, Depends
from sqlalchemy import Select, func, or_, select
from sqlalchemy.orm import Session

from core.auth import CurrentUser, get_current_user
from db.session import get_db
from modules.platform.bin.model import Bin
from modules.platform.storage_location.model import StorageLocation
from modules.platform.storage_type.model import StorageType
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


def build_workspace_dashboard_summary(db: Session) -> WorkspaceDashboardSummary:
    positive_stock = _positive_stock_clause()

    warehouses_total = _scalar_int(db, select(func.count()).select_from(Warehouse))
    warehouses_active = _scalar_int(
        db,
        select(func.count()).select_from(Warehouse).where(Warehouse.is_active.is_(True)),
    )
    storage_locations_total = _scalar_int(db, select(func.count()).select_from(StorageLocation))
    storage_locations_active = _scalar_int(
        db,
        select(func.count()).select_from(StorageLocation).where(StorageLocation.is_active.is_(True)),
    )
    storage_types_total = _scalar_int(db, select(func.count()).select_from(StorageType))
    storage_types_active = _scalar_int(
        db,
        select(func.count()).select_from(StorageType).where(StorageType.is_active.is_(True)),
    )
    bins_total = _scalar_int(db, select(func.count()).select_from(Bin))
    bins_active = _scalar_int(
        db,
        select(func.count()).select_from(Bin).where(Bin.is_active.is_(True)),
    )
    occupied_bins_total = _scalar_int(
        db,
        select(func.count(func.distinct(InventoryQuant.bin_id)))
        .select_from(InventoryQuant)
        .join(Bin, Bin.id == InventoryQuant.bin_id)
        .where(Bin.is_active.is_(True), positive_stock),
    )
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
    storage_units_total = _scalar_int(db, select(func.count()).select_from(StorageUnit))
    storage_units_locked = _scalar_int(
        db,
        select(func.count()).select_from(StorageUnit).where(StorageUnit.is_locked.is_(True)),
    )

    stock_positions_total = _scalar_int(
        db,
        select(func.count()).select_from(InventoryQuant).where(positive_stock),
    )
    materials_in_stock_total = _scalar_int(
        db,
        select(func.count(func.distinct(InventoryQuant.material_id)))
        .select_from(InventoryQuant)
        .where(positive_stock),
    )
    batches_in_stock_total = _scalar_int(
        db,
        select(func.count(func.distinct(InventoryQuant.batch_id)))
        .select_from(InventoryQuant)
        .where(positive_stock, InventoryQuant.batch_id.is_not(None)),
    )
    storage_units_in_stock_total = _scalar_int(
        db,
        select(func.count(func.distinct(InventoryQuant.storage_unit_id)))
        .select_from(InventoryQuant)
        .where(positive_stock, InventoryQuant.storage_unit_id.is_not(None)),
    )
    available_qty_total = _format_quantity(
        _scalar_decimal(
            db,
            select(func.coalesce(func.sum(InventoryQuant.available_qty), 0)).select_from(InventoryQuant),
        )
    )
    allocated_qty_total = _format_quantity(
        _scalar_decimal(
            db,
            select(func.coalesce(func.sum(InventoryQuant.allocated_qty), 0)).select_from(InventoryQuant),
        )
    )
    blocked_qty_total = _format_quantity(
        _scalar_decimal(
            db,
            select(func.coalesce(func.sum(InventoryQuant.blocked_qty), 0)).select_from(InventoryQuant),
        )
    )

    pending_labels_subquery = (
        select(WarehouseDocumentItem.id)
        .join(WarehouseDocument, WarehouseDocument.id == WarehouseDocumentItem.document_id)
        .outerjoin(WarehouseLabel, WarehouseLabel.document_item_id == WarehouseDocumentItem.id)
        .where(WarehouseDocument.document_type.in_(PUTAWAY_DOCUMENT_TYPES))
        .group_by(WarehouseDocumentItem.id)
        .having(func.count(WarehouseLabel.id) == 0)
        .subquery()
    )
    pending_labels_total = _scalar_int(
        db,
        select(func.count()).select_from(pending_labels_subquery),
    )
    goods_receipts_total = _scalar_int(
        db,
        select(func.count())
        .select_from(WarehouseDocument)
        .where(WarehouseDocument.document_type.in_(GOODS_RECEIPT_DOCUMENT_TYPES)),
    )
    open_goods_receipts_total = _scalar_int(
        db,
        select(func.count())
        .select_from(WarehouseDocument)
        .where(
            WarehouseDocument.document_type.in_(GOODS_RECEIPT_DOCUMENT_TYPES),
            WarehouseDocument.status == "OPEN",
        ),
    )
    putaway_tasks_open = _scalar_int(
        db,
        select(func.count())
        .select_from(WarehouseTask)
        .where(
            WarehouseTask.task_type == "PUTAWAY",
            WarehouseTask.status == "OPEN",
        ),
    )
    issue_tasks_open = _scalar_int(
        db,
        select(func.count())
        .select_from(WarehouseTask)
        .where(
            WarehouseTask.task_type != "PUTAWAY",
            WarehouseTask.status == "OPEN",
        ),
    )
    transfer_documents_open = _scalar_int(
        db,
        select(func.count())
        .select_from(WarehouseDocument)
        .where(
            WarehouseDocument.document_type.in_(TRANSFER_DOCUMENT_TYPES),
            WarehouseDocument.status == "OPEN",
        ),
    )
    return_documents_open = _scalar_int(
        db,
        select(func.count())
        .select_from(WarehouseDocument)
        .where(
            WarehouseDocument.document_type.in_(RETURN_DOCUMENT_TYPES),
            WarehouseDocument.status == "OPEN",
        ),
    )
    inventory_counts_open = _scalar_int(
        db,
        select(func.count())
        .select_from(PhysicalInventoryDocument)
        .where(PhysicalInventoryDocument.status == "OPEN"),
    )

    return WorkspaceDashboardSummary(
        generated_at=datetime.now(UTC),
        hierarchy=WorkspaceDashboardHierarchySummary(
            warehouses_total=warehouses_total,
            warehouses_active=warehouses_active,
            storage_locations_total=storage_locations_total,
            storage_locations_active=storage_locations_active,
            storage_types_total=storage_types_total,
            storage_types_active=storage_types_active,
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
            goods_receipts_total=goods_receipts_total,
            open_goods_receipts_total=open_goods_receipts_total,
            putaway_tasks_open=putaway_tasks_open,
            issue_tasks_open=issue_tasks_open,
            transfer_documents_open=transfer_documents_open,
            return_documents_open=return_documents_open,
            inventory_counts_open=inventory_counts_open,
        ),
    )


@router.get("/summary", response_model=WorkspaceDashboardSummary)
def get_dashboard_summary(
    current: Annotated[CurrentUser, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> WorkspaceDashboardSummary:
    _ = current
    return build_workspace_dashboard_summary(db)
