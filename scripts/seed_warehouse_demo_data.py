#!/usr/bin/env python3
"""Seed warehouse demo data for local development.

Run from the project root::

    ./env/bin/python scripts/seed_warehouse_demo_data.py

The script is idempotent for its own records: it deletes and recreates only
rows that use the ``WMSD-`` demo prefix. User accounts and roles are not touched.
"""

from __future__ import annotations

import argparse
import sys
import uuid
from datetime import UTC, date, datetime, timedelta
from decimal import Decimal
from pathlib import Path

from sqlalchemy import delete, or_, select
from sqlalchemy.orm import Session

_BACKEND_ROOT = Path(__file__).resolve().parents[1] / "backend"
if str(_BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(_BACKEND_ROOT))

from db.session import SessionLocal
from modules.platform.bin.model import Bin
from modules.platform.org_units.model import OrgUnit
from modules.platform.purchase_orders.model import PurchaseOrder, PurchaseOrderItem
from modules.platform.storage_location.model import StorageLocation
from modules.platform.storage_type.model import StorageType
from modules.platform.users.model import User
from modules.platform.warehouse.model import Warehouse
from modules.warehouse.model import (
    InventoryQuant,
    InventoryTransaction,
    Material,
    MaterialBatch,
    MovementType,
    PhysicalInventoryDocument,
    PhysicalInventoryItem,
    StorageUnit,
    Supplier,
    WarehouseCodeScanHistory,
    WarehouseDocument,
    WarehouseDocumentItem,
    WarehouseLabel,
    WarehouseLabelEvent,
    WarehouseTask,
    WarehouseTaskScan,
)
from modules.warehouse.orders.model import WarehouseOrder, WarehouseOrderItem
from modules.warehouse.reservations.model import WarehouseReservation, WarehouseReservationItem


SEED_PREFIX = "WMSD-"
SEED_PO_PREFIX = "PO-WMSD-"
SEED_SOURCE = "warehouse_demo"
LOCAL_PLANT_CODE = "TAKEDA"
REMOTE_PLANT_CODE = "WMSD-PLANT2"

MINIMAL_MATERIAL_SPECS: tuple[tuple[str, str, str, bool, bool, str], ...] = (
    ("WMSD-MAT-001", "Demo Raw Material A", "EA", True, False, "RAW"),
    ("WMSD-MAT-002", "Demo Finished Good B", "EA", False, False, "FG"),
    ("WMSD-MAT-003", "Demo Packaging Material C", "EA", True, False, "PKG"),
    ("WMSD-MAT-004", "Demo Semi-finished Component D", "EA", False, False, "SFG"),
    ("WMSD-MAT-005", "Demo Consumable Supply E", "EA", True, False, "CON"),
)

MINIMAL_BATCH_SPECS: tuple[tuple[str, str, str, int, int], ...] = (
    ("WMSD-BATCH-001", "WMSD-MAT-001", "VB-001", 30, 180),
    ("WMSD-BATCH-003", "WMSD-MAT-003", "VB-003", 45, 365),
    ("WMSD-BATCH-005", "WMSD-MAT-005", "VB-005", 7, 90),
)

DEMO_ISSUE_ORDER_NUMBER = "WMSD-WO-ISS-0001"
DEMO_RETURN_ORDER_NUMBER = "WMSD-WO-RET-0001"
DEMO_ISSUE_RESERVATION_NUMBER = "WMSD-RSV-ISS-0001"
DEMO_RETURN_RESERVATION_NUMBER = "WMSD-RSV-RET-0001"

MINIMAL_GOODS_RECEIPT_SPECS: tuple[tuple[str, str, str, str | None, str], ...] = (
    ("WMSD-GR-0001", "WMSD-MAT-001", "40", "WMSD-BATCH-001", "Posted goods receipt for raw material"),
    ("WMSD-GR-0002", "WMSD-MAT-002", "18", None, "Posted goods receipt for finished good"),
    ("WMSD-GR-0003", "WMSD-MAT-003", "30", "WMSD-BATCH-003", "Posted goods receipt for packaging material"),
    ("WMSD-GR-0004", "WMSD-MAT-004", "12", None, "Posted goods receipt for semi-finished component"),
    ("WMSD-GR-0005", "WMSD-MAT-005", "50", "WMSD-BATCH-005", "Posted goods receipt for consumable supply"),
    ("WMSD-GR-0006", "WMSD-MAT-001", "25", "WMSD-BATCH-001", "Label print queue demo - raw material"),
    ("WMSD-GR-0007", "WMSD-MAT-002", "15", None, "Label print queue demo - finished good"),
    ("WMSD-GR-0008", "WMSD-MAT-004", "20", None, "Label print queue demo - semi-finished"),
    ("WMSD-GR-0009", "WMSD-MAT-003", "22", "WMSD-BATCH-003", "Already printed - hidden from label print list"),
)

# Goods receipts in this set get an active warehouse label during seeding.
PRINTED_LABEL_GOODS_RECEIPT_NOS = frozenset({"WMSD-GR-0009"})

# bin_code, bin_name, storage_type_code, storage_type_name
MINIMAL_EMPTY_BIN_SPECS: tuple[tuple[str, str, str, str], ...] = (
    ("WMSD-GR-01", "GR Staging Bin 01", "WMSD-GR", "GR Staging"),
    ("WMSD-RACK-01", "Rack Bin 01", "WMSD-RACK", "Rack Storage"),
    ("WMSD-RACK-02", "Rack Bin 02", "WMSD-RACK", "Rack Storage"),
    ("WMSD-RACK-03", "Rack Bin 03", "WMSD-RACK", "Rack Storage"),
    ("WMSD-PICK-01", "Pick Bin 01", "WMSD-PICK", "Pick Face"),
    ("WMSD-PICK-02", "Pick Bin 02", "WMSD-PICK", "Pick Face"),
    ("WMSD-RET-01", "Returns Bin 01", "WMSD-RET", "Returns Zone"),
)


def _now() -> datetime:
    return datetime.now(UTC)


def _seed_meta(**extra: object) -> dict[str, object]:
    payload: dict[str, object] = {"seed_source": SEED_SOURCE}
    payload.update(extra)
    return payload


def _first_user(db: Session, *emails: str) -> User | None:
    for email in emails:
        user = db.scalar(select(User).where(User.email == email.strip().lower()))
        if user is not None:
            return user
    return db.scalars(select(User).where(User.is_active.is_(True)).order_by(User.id.asc())).first()


def _get_or_create_plant(db: Session, code: str, name: str) -> OrgUnit:
    plant = db.scalar(select(OrgUnit).where(OrgUnit.type == "PLANT", OrgUnit.code == code))
    if plant is not None:
        if plant.name != name:
            plant.name = name
        return plant
    plant = OrgUnit(name=name, code=code, type="PLANT", parent_id=None)
    db.add(plant)
    db.flush()
    return plant


def _purge_warehouse_masters(db: Session) -> dict[str, int]:
    order_ids = list(
        db.scalars(select(WarehouseOrder.id).where(WarehouseOrder.order_number.like(f"{SEED_PREFIX}%"))).all()
    )
    reservation_ids = list(
        db.scalars(
            select(WarehouseReservation.id).where(WarehouseReservation.reservation_number.like(f"{SEED_PREFIX}%"))
        ).all()
    )

    counts = {
        "warehouse_order_items": 0,
        "warehouse_orders": 0,
        "warehouse_reservation_items": 0,
        "warehouse_reservations": 0,
    }
    if order_ids:
        counts["warehouse_order_items"] = (
            db.execute(delete(WarehouseOrderItem).where(WarehouseOrderItem.warehouse_order_id.in_(order_ids))).rowcount
            or 0
        )
        counts["warehouse_orders"] = (
            db.execute(delete(WarehouseOrder).where(WarehouseOrder.id.in_(order_ids))).rowcount or 0
        )
    if reservation_ids:
        counts["warehouse_reservation_items"] = (
            db.execute(
                delete(WarehouseReservationItem).where(
                    WarehouseReservationItem.warehouse_reservation_id.in_(reservation_ids)
                )
            ).rowcount
            or 0
        )
        counts["warehouse_reservations"] = (
            db.execute(delete(WarehouseReservation).where(WarehouseReservation.id.in_(reservation_ids))).rowcount or 0
        )
    return counts


def _purge_all_warehouse_operational_data(db: Session) -> dict[str, int]:
    """Remove all warehouse transactions/tasks while keeping user accounts."""
    return {
        "warehouse_task_scans": db.execute(delete(WarehouseTaskScan)).rowcount or 0,
        "warehouse_tasks": db.execute(delete(WarehouseTask)).rowcount or 0,
        "warehouse_label_events": db.execute(delete(WarehouseLabelEvent)).rowcount or 0,
        "warehouse_labels": db.execute(delete(WarehouseLabel)).rowcount or 0,
        "warehouse_code_scan_history": db.execute(delete(WarehouseCodeScanHistory)).rowcount or 0,
        "physical_inventory_items": db.execute(delete(PhysicalInventoryItem)).rowcount or 0,
        "physical_inventory_documents": db.execute(delete(PhysicalInventoryDocument)).rowcount or 0,
        "warehouse_document_items": db.execute(delete(WarehouseDocumentItem)).rowcount or 0,
        "warehouse_documents": db.execute(delete(WarehouseDocument)).rowcount or 0,
        "inventory_transactions": db.execute(delete(InventoryTransaction)).rowcount or 0,
        "inventory_quants": db.execute(delete(InventoryQuant)).rowcount or 0,
        "storage_units": db.execute(delete(StorageUnit)).rowcount or 0,
        "warehouse_order_items": db.execute(delete(WarehouseOrderItem)).rowcount or 0,
        "warehouse_orders": db.execute(delete(WarehouseOrder)).rowcount or 0,
        "warehouse_reservation_items": db.execute(delete(WarehouseReservationItem)).rowcount or 0,
        "warehouse_reservations": db.execute(delete(WarehouseReservation)).rowcount or 0,
        "purchase_order_items": db.execute(delete(PurchaseOrderItem)).rowcount or 0,
        "purchase_orders": db.execute(delete(PurchaseOrder)).rowcount or 0,
        "material_batches": db.execute(delete(MaterialBatch)).rowcount or 0,
        "materials": db.execute(delete(Material)).rowcount or 0,
    }


def _purge_seed_data(db: Session) -> dict[str, int]:
    counts = _purge_all_warehouse_operational_data(db)
    counts.update(_purge_warehouse_masters(db))
    counts.update(
        {
            "plants": 0,
            "warehouses": 0,
            "storage_locations": 0,
            "storage_types": 0,
            "bins": 0,
            "suppliers": 0,
            "movement_types": 0,
        }
    )

    seeded_plant_ids = list(
        db.scalars(
            select(OrgUnit.id).where(OrgUnit.type == "PLANT", OrgUnit.code.like(f"{SEED_PREFIX}%"))
        ).all()
    )
    seeded_warehouse_conditions = [Warehouse.warehouse_code.like(f"{SEED_PREFIX}%")]
    if seeded_plant_ids:
        seeded_warehouse_conditions.append(Warehouse.plant_id.in_(seeded_plant_ids))
    seeded_warehouse_condition = seeded_warehouse_conditions[0]
    for extra in seeded_warehouse_conditions[1:]:
        seeded_warehouse_condition = seeded_warehouse_condition | extra
    seeded_warehouse_ids = list(
        db.scalars(select(Warehouse.id).where(seeded_warehouse_condition)).all()
    )

    storage_location_conditions = [
        StorageLocation.storage_location_code.like(f"{SEED_PREFIX}%")
    ]
    if seeded_warehouse_ids:
        storage_location_conditions.append(
            StorageLocation.warehouse_id.in_(seeded_warehouse_ids)
        )
    seeded_storage_location_ids = list(
        db.scalars(
            select(StorageLocation.id).where(or_(*storage_location_conditions))
        ).all()
    )

    storage_type_conditions = [
        StorageType.storage_type_code.like(f"{SEED_PREFIX}%")
    ]
    if seeded_storage_location_ids:
        storage_type_conditions.append(
            StorageType.storage_location_id.in_(seeded_storage_location_ids)
        )
    seeded_storage_type_ids = list(
        db.scalars(
            select(StorageType.id).where(or_(*storage_type_conditions))
        ).all()
    )

    bin_conditions = [Bin.bin_code.like(f"{SEED_PREFIX}%")]
    if seeded_storage_type_ids:
        bin_conditions.append(Bin.storage_type_id.in_(seeded_storage_type_ids))
    seeded_bin_ids = list(
        db.scalars(select(Bin.id).where(or_(*bin_conditions))).all()
    )

    counts["suppliers"] = db.execute(
        delete(Supplier).where(Supplier.supplier_code.like(f"{SEED_PREFIX}%"))
    ).rowcount or 0
    counts["movement_types"] = db.execute(
        delete(MovementType).where(MovementType.movement_code.like(f"{SEED_PREFIX}%"))
    ).rowcount or 0
    if seeded_bin_ids:
        counts["bins"] = db.execute(
            delete(Bin).where(Bin.id.in_(seeded_bin_ids))
        ).rowcount or 0
    if seeded_storage_type_ids:
        counts["storage_types"] = db.execute(
            delete(StorageType).where(StorageType.id.in_(seeded_storage_type_ids))
        ).rowcount or 0
    if seeded_storage_location_ids:
        counts["storage_locations"] = db.execute(
            delete(StorageLocation).where(
                StorageLocation.id.in_(seeded_storage_location_ids)
            )
        ).rowcount or 0
    if seeded_warehouse_ids:
        counts["warehouses"] = db.execute(
            delete(Warehouse).where(Warehouse.id.in_(seeded_warehouse_ids))
        ).rowcount or 0
    if seeded_plant_ids:
        counts["plants"] = db.execute(delete(OrgUnit).where(OrgUnit.id.in_(seeded_plant_ids))).rowcount or 0

    db.commit()
    return counts


def _create_warehouse_hierarchy(db: Session, plant: OrgUnit) -> dict[str, object]:
    warehouse = Warehouse(
        warehouse_code="WMSD-WH1",
        warehouse_name="Warehouse Demo Main",
        description="Warehouse demo hierarchy",
        plant_id=plant.id,
        is_active=True,
    )
    db.add(warehouse)
    db.flush()

    storage_location = StorageLocation(
        storage_location_code="WMSD-SL1",
        storage_location_name="Demo Storage Location",
        description="Primary storage location for warehouse demo",
        warehouse_id=warehouse.id,
        is_active=True,
    )
    db.add(storage_location)
    db.flush()

    storage_types: dict[str, StorageType] = {}
    for code, name in [
        ("WMSD-GR", "GR Staging"),
        ("WMSD-RACK", "Rack Storage"),
        ("WMSD-PICK", "Pick Face"),
        ("WMSD-RET", "Returns Zone"),
    ]:
        row = StorageType(
            storage_type_code=code,
            storage_type_name=name,
            description=f"{name} for warehouse demo",
            storage_location_id=storage_location.id,
            is_active=True,
        )
        db.add(row)
        db.flush()
        storage_types[code] = row

    bins: dict[str, Bin] = {}
    for code, name, storage_type_code in [
        ("WMSD-GR-01", "GR Staging Bin 01", "WMSD-GR"),
        ("WMSD-RACK-01", "Rack Bin 01", "WMSD-RACK"),
        ("WMSD-RACK-02", "Rack Bin 02", "WMSD-RACK"),
        ("WMSD-RACK-03", "Rack Bin 03", "WMSD-RACK"),
        ("WMSD-PICK-01", "Pick Bin 01", "WMSD-PICK"),
        ("WMSD-PICK-02", "Pick Bin 02", "WMSD-PICK"),
        ("WMSD-RET-01", "Returns Bin 01", "WMSD-RET"),
    ]:
        row = Bin(
            bin_code=code,
            bin_name=name,
            description=f"{name} for warehouse demo",
            storage_type_id=storage_types[storage_type_code].id,
            is_active=True,
        )
        db.add(row)
        db.flush()
        bins[code] = row

    storage_location_staging = StorageLocation(
        storage_location_code="WMSD-SL-STG",
        storage_location_name="Staging Storage Location",
        description="Secondary storage location for warehouse demo transfers",
        warehouse_id=warehouse.id,
        is_active=True,
    )
    db.add(storage_location_staging)
    db.flush()

    staging_storage_type = StorageType(
        storage_type_code="WMSD-STG",
        storage_type_name="Staging Zone",
        description="Staging zone for storage location transfer demo",
        storage_location_id=storage_location_staging.id,
        is_active=True,
    )
    db.add(staging_storage_type)
    db.flush()

    staging_bin = Bin(
        bin_code="WMSD-STG-01",
        bin_name="Staging Bin 01",
        description="Staging bin for storage location transfer demo",
        storage_type_id=staging_storage_type.id,
        is_active=True,
    )
    db.add(staging_bin)
    db.flush()
    bins["WMSD-STG-01"] = staging_bin

    return {
        "warehouse": warehouse,
        "storage_location": storage_location,
        "storage_location_staging": storage_location_staging,
        "storage_types": storage_types,
        "bins": bins,
    }


def _create_bins_for_storage_location(
    db: Session,
    *,
    storage_location: StorageLocation,
    specs: tuple[tuple[str, str, str, str], ...] = MINIMAL_EMPTY_BIN_SPECS,
) -> dict[str, Bin]:
    storage_types: dict[str, StorageType] = {}
    bins: dict[str, Bin] = {}

    for bin_code, bin_name, storage_type_code, storage_type_name in specs:
        storage_type = storage_types.get(storage_type_code)
        if storage_type is None:
            storage_type = db.scalar(
                select(StorageType).where(StorageType.storage_type_code == storage_type_code)
            )
            if storage_type is None:
                storage_type = StorageType(
                    storage_type_code=storage_type_code,
                    storage_type_name=storage_type_name,
                    description=f"{storage_type_name} for warehouse demo",
                    storage_location_id=storage_location.id,
                    is_active=True,
                )
                db.add(storage_type)
                db.flush()
            storage_types[storage_type_code] = storage_type

        row = Bin(
            bin_code=bin_code,
            bin_name=bin_name,
            description=f"{bin_name} for warehouse demo",
            storage_type_id=storage_type.id,
            is_active=True,
        )
        db.add(row)
        db.flush()
        bins[bin_code] = row

    return bins


def _create_minimal_hierarchy(db: Session, plant: OrgUnit) -> dict[str, object]:
    warehouse = Warehouse(
        warehouse_code="WMSD-WH1",
        warehouse_name="Warehouse Demo Main",
        description="Minimal warehouse hierarchy for demo GR posting",
        plant_id=plant.id,
        is_active=True,
    )
    db.add(warehouse)
    db.flush()

    storage_location = StorageLocation(
        storage_location_code="WMSD-SL1",
        storage_location_name="Demo Storage Location",
        description="Primary storage location for warehouse demo",
        warehouse_id=warehouse.id,
        is_active=True,
    )
    db.add(storage_location)
    db.flush()

    bins = _create_bins_for_storage_location(db, storage_location=storage_location)
    storage_types = {
        code: db.scalar(select(StorageType).where(StorageType.storage_type_code == code))
        for code in {spec[2] for spec in MINIMAL_EMPTY_BIN_SPECS}
    }

    return {
        "warehouse": warehouse,
        "storage_location": storage_location,
        "storage_types": {code: storage_type for code, storage_type in storage_types.items() if storage_type},
        "bins": bins,
    }


def _create_minimal_reference_data(db: Session) -> dict[str, object]:
    materials: dict[str, Material] = {}
    for code, name, base_uom, batch_managed, serial_managed, group in MINIMAL_MATERIAL_SPECS:
        row = Material(
            material_code=code,
            material_name=name,
            material_description=f"{name} seeded for warehouse demo",
            base_uom=base_uom,
            material_group=group,
            is_batch_managed=batch_managed,
            is_serial_managed=serial_managed,
            is_active=True,
        )
        db.add(row)
        db.flush()
        materials[code] = row

    batches: dict[str, MaterialBatch] = {}
    for code, material_code, vendor_batch_code, mfg_days_ago, exp_days_ahead in MINIMAL_BATCH_SPECS:
        row = MaterialBatch(
            material_id=materials[material_code].id,
            batch_code=code,
            vendor_batch_code=vendor_batch_code,
            manufacturing_date=date.today() - timedelta(days=mfg_days_ago),
            expiry_date=date.today() + timedelta(days=exp_days_ahead),
            is_active=True,
        )
        db.add(row)
        db.flush()
        batches[code] = row

    supplier = Supplier(
        supplier_code="WMSD-SUP-001",
        supplier_name="Warehouse Demo Supplier",
        supplier_display="WMSD-SUP-001 - Warehouse Demo Supplier",
        is_active=True,
    )
    db.add(supplier)
    db.flush()

    from modules.warehouse.reference_data import DEFAULT_MOVEMENT_TYPES, ensure_default_movement_types

    ensure_default_movement_types(db)
    movement_types: dict[str, MovementType] = {}
    for code, *_rest in DEFAULT_MOVEMENT_TYPES:
        row = db.scalar(select(MovementType).where(MovementType.movement_code == code))
        if row is not None:
            movement_types[code] = row

    return {
        "materials": materials,
        "batches": batches,
        "supplier": supplier,
        "movement_types": movement_types,
    }


def _add_demo_printed_label(
    db: Session,
    *,
    document: WarehouseDocument,
    item: WarehouseDocumentItem,
    material: Material,
    batch: MaterialBatch | None,
    label_no: str,
    operator: User | None,
) -> WarehouseLabel:
    label = WarehouseLabel(
        label_no=label_no,
        document_id=document.id,
        document_item_id=item.id,
        storage_unit_id=None,
        material_id=material.id,
        batch_id=batch.id if batch is not None else None,
        quantity=item.quantity,
        uom=item.uom,
        print_count=1,
        last_printed_at=_now(),
        last_printed_by_user_id=operator.id if operator is not None else None,
        last_reprint_reason=None,
        status="ACTIVE",
        qr_payload=_seed_meta(
            label_no=label_no,
            document_no=document.document_no,
            line_no=item.line_no,
            material_code=material.material_code,
        ),
    )
    db.add(label)
    db.flush()
    return label


def _create_minimal_goods_receipts(
    db: Session,
    *,
    plant: OrgUnit,
    warehouse: Warehouse,
    supplier: Supplier,
    materials: dict[str, Material],
    batches: dict[str, MaterialBatch],
    movement_types: dict[str, MovementType],
    operator: User | None,
    approver: User | None,
) -> dict[str, object]:
    requested_by_user_id = operator.id if operator is not None else None
    approved_by_user_id = approver.id if approver is not None else None
    movement_type = movement_types["WMSD-101"]

    documents: list[WarehouseDocument] = []
    document_items: list[WarehouseDocumentItem] = []
    labels: list[WarehouseLabel] = []

    for index, (document_no, material_code, quantity, batch_code, remarks) in enumerate(
        MINIMAL_GOODS_RECEIPT_SPECS,
        start=1,
    ):
        document = _build_document(
            plant=plant,
            warehouse=warehouse,
            supplier=supplier,
            requested_by_user_id=requested_by_user_id,
            approved_by_user_id=approved_by_user_id,
            document_no=document_no,
            document_type="GOODS_RECEIPT",
            status="OPEN",
            remarks=remarks,
            external_reference_no=f"PO-WMSD-{index:04d}",
        )
        db.add(document)
        db.flush()
        documents.append(document)

        batch = batches[batch_code] if batch_code is not None else None
        material = materials[material_code]
        item = _build_document_item(
            document=document,
            line_no=1,
            material=material,
            batch=batch,
            movement_type=movement_type,
            quantity=quantity,
            open_quantity=quantity,
            processed_quantity="0",
            uom="EA",
            status="OPEN",
        )
        db.add(item)
        db.flush()
        document_items.append(item)

        if document_no in PRINTED_LABEL_GOODS_RECEIPT_NOS:
            labels.append(
                _add_demo_printed_label(
                    db,
                    document=document,
                    item=item,
                    material=material,
                    batch=batch,
                    label_no=f"WMSD-LBL-DEMO-{index:04d}",
                    operator=operator,
                )
            )

    return {
        "documents": documents,
        "document_items": document_items,
        "labels": labels,
    }


def seed_label_print_grs_only(db: Session) -> dict[str, object]:
    """Add label-print demo goods receipts without purging existing warehouse data."""
    plant = db.scalar(select(OrgUnit).where(OrgUnit.type == "PLANT", OrgUnit.code == LOCAL_PLANT_CODE))
    if plant is None:
        raise RuntimeError(f"Plant {LOCAL_PLANT_CODE} was not found. Run the main warehouse seed first.")

    warehouse = db.scalar(
        select(Warehouse).where(Warehouse.plant_id == plant.id, Warehouse.warehouse_code == "WMSD-WH1")
    )
    if warehouse is None:
        raise RuntimeError("Warehouse WMSD-WH1 was not found. Run the main warehouse seed first.")

    supplier = db.scalar(select(Supplier).where(Supplier.supplier_code == f"{SEED_PREFIX}SUP-001"))
    if supplier is None:
        raise RuntimeError("Demo supplier was not found. Run the main warehouse seed first.")

    materials = {
        row.material_code: row
        for row in db.scalars(select(Material).where(Material.material_code.like(f"{SEED_PREFIX}%"))).all()
    }
    batches = {
        row.batch_code: row
        for row in db.scalars(select(MaterialBatch).where(MaterialBatch.batch_code.like(f"{SEED_PREFIX}%"))).all()
    }
    movement_type = db.scalar(select(MovementType).where(MovementType.movement_code == "WMSD-101"))
    if movement_type is None:
        raise RuntimeError("Movement type WMSD-101 was not found. Run the main warehouse seed first.")

    operator = _first_user(db, "operator@demo.com")
    approver = _first_user(db, "plantmgr@demo.com", "supervisor@demo.com", "operator@demo.com")
    requested_by_user_id = operator.id if operator is not None else None
    approved_by_user_id = approver.id if approver is not None else None

    append_specs = MINIMAL_GOODS_RECEIPT_SPECS[5:]
    existing_nos = set(
        db.scalars(
            select(WarehouseDocument.document_no).where(
                WarehouseDocument.document_no.in_([spec[0] for spec in append_specs])
            )
        ).all()
    )

    created_documents: list[str] = []
    skipped_documents: list[str] = []
    printed_documents: list[str] = []
    labels_created = 0

    for index, (document_no, material_code, quantity, batch_code, remarks) in enumerate(append_specs, start=6):
        if document_no in existing_nos:
            skipped_documents.append(document_no)
            continue

        material = materials.get(material_code)
        if material is None:
            raise RuntimeError(f"Material {material_code} was not found. Run the main warehouse seed first.")

        document = _build_document(
            plant=plant,
            warehouse=warehouse,
            supplier=supplier,
            requested_by_user_id=requested_by_user_id,
            approved_by_user_id=approved_by_user_id,
            document_no=document_no,
            document_type="GOODS_RECEIPT",
            status="OPEN",
            remarks=remarks,
            external_reference_no=f"PO-WMSD-{index:04d}",
        )
        db.add(document)
        db.flush()

        batch = batches.get(batch_code) if batch_code is not None else None
        item = _build_document_item(
            document=document,
            line_no=1,
            material=material,
            batch=batch,
            movement_type=movement_type,
            quantity=quantity,
            open_quantity=quantity,
            processed_quantity="0",
            uom="EA",
            status="OPEN",
        )
        db.add(item)
        db.flush()

        if document_no in PRINTED_LABEL_GOODS_RECEIPT_NOS:
            _add_demo_printed_label(
                db,
                document=document,
                item=item,
                material=material,
                batch=batch,
                label_no=f"WMSD-LBL-DEMO-{index:04d}",
                operator=operator,
            )
            labels_created += 1
            printed_documents.append(document_no)
        else:
            created_documents.append(document_no)

    db.commit()

    return {
        "created_unprinted_goods_receipts": created_documents,
        "created_printed_goods_receipts": printed_documents,
        "skipped_existing_goods_receipts": skipped_documents,
        "warehouse_labels_created": labels_created,
        "label_print_queue_grs": created_documents,
        "hidden_from_label_print_grs": printed_documents,
    }


def _create_remote_demo_hierarchy(db: Session, plant: OrgUnit) -> dict[str, object]:
    warehouse = Warehouse(
        warehouse_code="WMSD-WH2",
        warehouse_name="Warehouse Demo Remote",
        description="Remote plant hierarchy for plant transfer demo",
        plant_id=plant.id,
        is_active=True,
    )
    db.add(warehouse)
    db.flush()

    storage_location = StorageLocation(
        storage_location_code="WMSD-SL2",
        storage_location_name="Remote Storage Location",
        description="Remote location for transfer receiving",
        warehouse_id=warehouse.id,
        is_active=True,
    )
    db.add(storage_location)
    db.flush()

    storage_types: dict[str, StorageType] = {}
    for code, name in [
        ("WMSD-RCV2", "Remote Receiving"),
        ("WMSD-STG2", "Remote Transfer Stage"),
    ]:
        row = StorageType(
            storage_type_code=code,
            storage_type_name=name,
            description=f"{name} for remote warehouse demo",
            storage_location_id=storage_location.id,
            is_active=True,
        )
        db.add(row)
        db.flush()
        storage_types[code] = row

    bins: dict[str, Bin] = {}
    for code, name, storage_type_code in [
        ("WMSD-RCV2-01", "Remote Receiving Bin 01", "WMSD-RCV2"),
        ("WMSD-STG2-01", "Remote Stage Bin 01", "WMSD-STG2"),
        ("WMSD-STG2-02", "Remote Stage Bin 02", "WMSD-STG2"),
    ]:
        row = Bin(
            bin_code=code,
            bin_name=name,
            description=f"{name} for remote warehouse demo",
            storage_type_id=storage_types[storage_type_code].id,
            is_active=True,
        )
        db.add(row)
        db.flush()
        bins[code] = row

    return {
        "warehouse": warehouse,
        "storage_location": storage_location,
        "storage_types": storage_types,
        "bins": bins,
    }


def _create_reference_data(
    db: Session,
    *,
    warehouse: Warehouse,
    bins: dict[str, Bin],
) -> dict[str, object]:
    materials: dict[str, Material] = {}
    for code, name, base_uom, batch_managed, serial_managed, group in [
        ("WMSD-MAT-001", "Demo Raw Material A", "EA", True, False, "RAW"),
        ("WMSD-MAT-002", "Demo Finished Good B", "EA", False, False, "FG"),
        ("WMSD-MAT-003", "Demo Packaging Material C", "EA", True, False, "PKG"),
        ("WMSD-MAT-004", "Demo Semi-finished Component D", "EA", True, False, "SFG"),
        ("WMSD-MAT-005", "Demo Consumable Supply E", "EA", False, False, "CON"),
        ("WMSD-MAT-006", "Demo Spare Part F", "EA", False, False, "SPARE"),
        ("WMSD-MAT-007", "Demo Chemical Additive G", "EA", True, False, "CHEM"),
        ("WMSD-MAT-008", "Demo Filter Media H", "EA", True, False, "FILTER"),
        ("WMSD-MAT-009", "Demo Label Stock I", "EA", False, False, "LABEL"),
        ("WMSD-MAT-010", "Demo Solvent Base J", "EA", True, False, "CHEM"),
        ("WMSD-MAT-011", "Demo Assembly Kit K", "EA", False, False, "KIT"),
        ("WMSD-MAT-012", "Demo Quality Sample L", "EA", True, False, "QC"),
    ]:
        row = Material(
            material_code=code,
            material_name=name,
            material_description=f"{name} seeded for warehouse demo",
            base_uom=base_uom,
            material_group=group,
            is_batch_managed=batch_managed,
            is_serial_managed=serial_managed,
            is_active=True,
        )
        db.add(row)
        db.flush()
        materials[code] = row

    batches: dict[str, MaterialBatch] = {}
    for code, material_code, vendor_batch_code, mfg_days_ago, exp_days_ahead in [
        ("WMSD-BATCH-001", "WMSD-MAT-001", "VB-001", 30, 180),
        ("WMSD-BATCH-002", "WMSD-MAT-001", "VB-002", 10, 240),
        ("WMSD-BATCH-003", "WMSD-MAT-003", "VB-003", 45, 365),
        ("WMSD-BATCH-004", "WMSD-MAT-004", "VB-004", 14, 120),
        ("WMSD-BATCH-005", "WMSD-MAT-007", "VB-005", 7, 90),
        ("WMSD-BATCH-006", "WMSD-MAT-008", "VB-006", 21, 200),
        ("WMSD-BATCH-007", "WMSD-MAT-010", "VB-007", 5, 150),
        ("WMSD-BATCH-008", "WMSD-MAT-012", "VB-008", 3, 60),
    ]:
        row = MaterialBatch(
            material_id=materials[material_code].id,
            batch_code=code,
            vendor_batch_code=vendor_batch_code,
            manufacturing_date=date.today() - timedelta(days=mfg_days_ago),
            expiry_date=date.today() + timedelta(days=exp_days_ahead),
            is_active=True,
        )
        db.add(row)
        db.flush()
        batches[code] = row

    supplier = Supplier(
        supplier_code="WMSD-SUP-001",
        supplier_name="Warehouse Demo Supplier",
        supplier_display="WMSD-SUP-001 - Warehouse Demo Supplier",
        is_active=True,
    )
    db.add(supplier)
    db.flush()

    movement_types: dict[str, MovementType] = {}
    for code, name, direction, reference_type in [
        ("WMSD-561", "Opening Balance", "IN", "OPENING"),
        ("WMSD-101", "Goods Receipt", "IN", "GOODS_RECEIPT"),
        ("WMSD-201", "Issue to Order", "OUT", "ISSUE"),
        ("WMSD-122", "Return Movement", "OUT", "RETURN"),
        ("WMSD-311", "Bin Transfer", "TRANSFER", "TRANSFER"),
        ("WMSD-351", "Plant Transfer", "TRANSFER", "TRANSFER"),
    ]:
        row = MovementType(
            movement_code=code,
            movement_name=name,
            direction=direction,
            reference_type=reference_type,
            is_active=True,
        )
        db.add(row)
        db.flush()
        movement_types[code] = row

    storage_units: dict[str, StorageUnit] = {}
    for code, unit_type, bin_code, status in [
        ("WMSD-SU-0001", "PALLET", "WMSD-GR-01", "CREATED"),
        ("WMSD-SU-0002", "PALLET", "WMSD-PICK-01", "STORED"),
        ("WMSD-SU-0003", "BOX", "WMSD-RACK-01", "STORED"),
        ("WMSD-SU-0004", "PALLET", "WMSD-GR-01", "CREATED"),
        ("WMSD-SU-0005", "PALLET", "WMSD-GR-01", "CREATED"),
        ("WMSD-SU-0006", "BOX", "WMSD-GR-01", "CREATED"),
    ]:
        row = StorageUnit(
            su_no=code,
            storage_unit_type=unit_type,
            warehouse_id=warehouse.id,
            current_bin_id=bins[bin_code].id,
            status=status,
            is_locked=False,
            last_inventory_date=date.today(),
        )
        db.add(row)
        db.flush()
        storage_units[code] = row

    return {
        "materials": materials,
        "batches": batches,
        "supplier": supplier,
        "movement_types": movement_types,
        "storage_units": storage_units,
    }


def _create_purchase_orders(
    db: Session,
    *,
    plant: OrgUnit,
    warehouse: Warehouse,
    supplier: Supplier,
    materials: dict[str, Material],
) -> list[PurchaseOrder]:
    purchase_orders = [
        PurchaseOrder(
            po_number="PO-WMSD-0001",
            po_date=date.today() - timedelta(days=2),
            plant_id=plant.id,
            warehouse_id=warehouse.id,
            supplier_id=supplier.id,
            status="RECEIVED",
            remarks="Seeded PO already received through WMSD-GR-0001",
            is_active=True,
        ),
        PurchaseOrder(
            po_number="PO-WMSD-0002",
            po_date=date.today() - timedelta(days=1),
            plant_id=plant.id,
            warehouse_id=warehouse.id,
            supplier_id=supplier.id,
            status="RECEIVED",
            remarks="Seeded PO already received through WMSD-GR-0002",
            is_active=True,
        ),
        PurchaseOrder(
            po_number="PO-WMSD-0003",
            po_date=date.today(),
            plant_id=plant.id,
            warehouse_id=warehouse.id,
            supplier_id=supplier.id,
            status="OPEN",
            remarks="Seeded open PO for manual GR creation testing",
            is_active=True,
        ),
    ]
    db.add_all(purchase_orders)
    db.flush()

    items = [
        PurchaseOrderItem(
            purchase_order_id=purchase_orders[0].id,
            line_no=10,
            material_id=materials["WMSD-MAT-001"].id,
            quantity=Decimal("40"),
            received_quantity=Decimal("40"),
            open_quantity=Decimal("0"),
            uom="EA",
            item_text="Received against GR 0001 line 10",
        ),
        PurchaseOrderItem(
            purchase_order_id=purchase_orders[0].id,
            line_no=20,
            material_id=materials["WMSD-MAT-003"].id,
            quantity=Decimal("30"),
            received_quantity=Decimal("30"),
            open_quantity=Decimal("0"),
            uom="EA",
            item_text="Received against GR 0001 line 20",
        ),
        PurchaseOrderItem(
            purchase_order_id=purchase_orders[1].id,
            line_no=10,
            material_id=materials["WMSD-MAT-002"].id,
            quantity=Decimal("18"),
            received_quantity=Decimal("18"),
            open_quantity=Decimal("0"),
            uom="EA",
            item_text="Received against GR 0002 line 10",
        ),
        PurchaseOrderItem(
            purchase_order_id=purchase_orders[2].id,
            line_no=10,
            material_id=materials["WMSD-MAT-001"].id,
            quantity=Decimal("22"),
            received_quantity=Decimal("0"),
            open_quantity=Decimal("22"),
            uom="EA",
            item_text="Open PO line for raw material",
        ),
        PurchaseOrderItem(
            purchase_order_id=purchase_orders[2].id,
            line_no=20,
            material_id=materials["WMSD-MAT-002"].id,
            quantity=Decimal("16"),
            received_quantity=Decimal("0"),
            open_quantity=Decimal("16"),
            uom="EA",
            item_text="Open PO line for finished good",
        ),
    ]
    db.add_all(items)
    db.flush()
    return purchase_orders


def _create_inventory(
    db: Session,
    *,
    plant: OrgUnit,
    warehouse: Warehouse,
    storage_location: StorageLocation,
    storage_types: dict[str, StorageType],
    bins: dict[str, Bin],
    materials: dict[str, Material],
    batches: dict[str, MaterialBatch],
    supplier: Supplier,
    storage_units: dict[str, StorageUnit],
) -> list[InventoryQuant]:
    quants = [
        InventoryQuant(
            plant_id=plant.id,
            warehouse_id=warehouse.id,
            storage_location_id=storage_location.id,
            storage_type_id=storage_types["WMSD-GR"].id,
            bin_id=bins["WMSD-GR-01"].id,
            material_id=materials["WMSD-MAT-001"].id,
            batch_id=batches["WMSD-BATCH-001"].id,
            storage_unit_id=storage_units["WMSD-SU-0001"].id,
            supplier_id=supplier.id,
            stock_category="UNRESTRICTED",
            special_stock_indicator=None,
            available_qty=Decimal("40"),
            allocated_qty=Decimal("0"),
            blocked_qty=Decimal("0"),
            uom="EA",
            last_inventory_date=date.today(),
        ),
        InventoryQuant(
            plant_id=plant.id,
            warehouse_id=warehouse.id,
            storage_location_id=storage_location.id,
            storage_type_id=storage_types["WMSD-PICK"].id,
            bin_id=bins["WMSD-PICK-01"].id,
            material_id=materials["WMSD-MAT-002"].id,
            batch_id=None,
            storage_unit_id=storage_units["WMSD-SU-0002"].id,
            supplier_id=None,
            stock_category="UNRESTRICTED",
            special_stock_indicator=None,
            available_qty=Decimal("95"),
            allocated_qty=Decimal("0"),
            blocked_qty=Decimal("0"),
            uom="EA",
            last_inventory_date=date.today(),
        ),
        InventoryQuant(
            plant_id=plant.id,
            warehouse_id=warehouse.id,
            storage_location_id=storage_location.id,
            storage_type_id=storage_types["WMSD-RACK"].id,
            bin_id=bins["WMSD-RACK-02"].id,
            material_id=materials["WMSD-MAT-003"].id,
            batch_id=batches["WMSD-BATCH-003"].id,
            storage_unit_id=None,
            supplier_id=supplier.id,
            stock_category="UNRESTRICTED",
            special_stock_indicator=None,
            available_qty=Decimal("30"),
            allocated_qty=Decimal("0"),
            blocked_qty=Decimal("0"),
            uom="EA",
            last_inventory_date=date.today(),
        ),
        InventoryQuant(
            plant_id=plant.id,
            warehouse_id=warehouse.id,
            storage_location_id=storage_location.id,
            storage_type_id=storage_types["WMSD-RACK"].id,
            bin_id=bins["WMSD-RACK-01"].id,
            material_id=materials["WMSD-MAT-001"].id,
            batch_id=batches["WMSD-BATCH-002"].id,
            storage_unit_id=storage_units["WMSD-SU-0003"].id,
            supplier_id=supplier.id,
            stock_category="UNRESTRICTED",
            special_stock_indicator=None,
            available_qty=Decimal("25"),
            allocated_qty=Decimal("0"),
            blocked_qty=Decimal("0"),
            uom="EA",
            last_inventory_date=date.today(),
        ),
        InventoryQuant(
            plant_id=plant.id,
            warehouse_id=warehouse.id,
            storage_location_id=storage_location.id,
            storage_type_id=storage_types["WMSD-GR"].id,
            bin_id=bins["WMSD-GR-01"].id,
            material_id=materials["WMSD-MAT-002"].id,
            batch_id=None,
            storage_unit_id=storage_units["WMSD-SU-0004"].id,
            supplier_id=None,
            stock_category="UNRESTRICTED",
            special_stock_indicator=None,
            available_qty=Decimal("18"),
            allocated_qty=Decimal("0"),
            blocked_qty=Decimal("0"),
            uom="EA",
            last_inventory_date=date.today(),
        ),
    ]
    db.add_all(quants)
    db.flush()
    return quants


def _build_document(
    *,
    plant: OrgUnit,
    warehouse: Warehouse,
    supplier: Supplier | None,
    requested_by_user_id: int | None,
    approved_by_user_id: int | None,
    document_no: str,
    document_type: str,
    status: str,
    remarks: str,
    external_reference_no: str | None = None,
) -> WarehouseDocument:
    return WarehouseDocument(
        document_no=document_no,
        document_type=document_type,
        status=status,
        plant_id=plant.id,
        warehouse_id=warehouse.id,
        source_system="DEMO",
        external_reference_no=external_reference_no,
        posting_date=date.today(),
        document_date=date.today(),
        supplier_id=supplier.id if supplier is not None else None,
        requested_by_user_id=requested_by_user_id,
        approved_by_user_id=approved_by_user_id,
        remarks=remarks,
        meta_json=_seed_meta(document_type=document_type),
    )


def _build_document_item(
    *,
    document: WarehouseDocument,
    line_no: int,
    material: Material,
    quantity: str,
    uom: str,
    status: str,
    processed_quantity: str = "0",
    open_quantity: str | None = None,
    batch: MaterialBatch | None = None,
    storage_unit: StorageUnit | None = None,
    from_bin: Bin | None = None,
    to_bin: Bin | None = None,
    from_plant: OrgUnit | None = None,
    to_plant: OrgUnit | None = None,
    movement_type: MovementType | None = None,
    item_text: str | None = None,
) -> WarehouseDocumentItem:
    target_qty = Decimal(open_quantity if open_quantity is not None else quantity)
    return WarehouseDocumentItem(
        document_id=document.id,
        line_no=line_no,
        material_id=material.id,
        batch_id=batch.id if batch is not None else None,
        storage_unit_id=storage_unit.id if storage_unit is not None else None,
        from_bin_id=from_bin.id if from_bin is not None else None,
        to_bin_id=to_bin.id if to_bin is not None else None,
        from_plant_id=from_plant.id if from_plant is not None else None,
        to_plant_id=to_plant.id if to_plant is not None else None,
        quantity=Decimal(quantity),
        open_quantity=target_qty,
        processed_quantity=Decimal(processed_quantity),
        uom=uom,
        movement_type_id=movement_type.id if movement_type is not None else None,
        external_item_ref=str(line_no * 10),
        item_text=item_text,
        status=status,
        meta_json=_seed_meta(line_no=line_no),
    )


def _create_documents_and_tasks(
    db: Session,
    *,
    plant: OrgUnit,
    remote_plant: OrgUnit,
    warehouse: Warehouse,
    supplier: Supplier,
    bins: dict[str, Bin],
    materials: dict[str, Material],
    batches: dict[str, MaterialBatch],
    movement_types: dict[str, MovementType],
    storage_units: dict[str, StorageUnit],
    operator: User | None,
    approver: User | None,
) -> dict[str, object]:
    requested_by_user_id = operator.id if operator is not None else None
    approved_by_user_id = approver.id if approver is not None else None

    documents: dict[str, WarehouseDocument] = {}
    for key, document in [
        (
            "gr",
            _build_document(
                plant=plant,
                warehouse=warehouse,
                supplier=supplier,
                requested_by_user_id=requested_by_user_id,
                approved_by_user_id=approved_by_user_id,
                document_no="WMSD-GR-0001",
                document_type="GOODS_RECEIPT",
                status="IN_PROGRESS",
                remarks="Seeded goods receipt with one pending and one completed putaway line",
                external_reference_no="PO-WMSD-0001",
            ),
        ),
        (
            "gr_secondary",
            _build_document(
                plant=plant,
                warehouse=warehouse,
                supplier=supplier,
                requested_by_user_id=requested_by_user_id,
                approved_by_user_id=approved_by_user_id,
                document_no="WMSD-GR-0002",
                document_type="GOODS_RECEIPT",
                status="OPEN",
                remarks="Second seeded goods receipt document posted against PO",
                external_reference_no="PO-WMSD-0002",
            ),
        ),
        (
            "gr_tertiary",
            _build_document(
                plant=plant,
                warehouse=warehouse,
                supplier=supplier,
                requested_by_user_id=requested_by_user_id,
                approved_by_user_id=approved_by_user_id,
                document_no="WMSD-GR-0003",
                document_type="GOODS_RECEIPT",
                status="IN_PROGRESS",
                remarks="Third goods receipt with repeat material and semi-finished line",
                external_reference_no="PO-WMSD-0003",
            ),
        ),
        (
            "gr_fourth",
            _build_document(
                plant=plant,
                warehouse=warehouse,
                supplier=supplier,
                requested_by_user_id=requested_by_user_id,
                approved_by_user_id=approved_by_user_id,
                document_no="WMSD-GR-0004",
                document_type="GOODS_RECEIPT",
                status="OPEN",
                remarks="Fourth goods receipt for semi-finished component",
                external_reference_no="PO-WMSD-0004",
            ),
        ),
        (
            "gr_fifth",
            _build_document(
                plant=plant,
                warehouse=warehouse,
                supplier=supplier,
                requested_by_user_id=requested_by_user_id,
                approved_by_user_id=approved_by_user_id,
                document_no="WMSD-GR-0005",
                document_type="GOODS_RECEIPT",
                status="COMPLETED",
                remarks="Completed goods receipt for consumables and finished goods",
                external_reference_no="PO-WMSD-0005",
            ),
        ),
        (
            "gr_sixth",
            _build_document(
                plant=plant,
                warehouse=warehouse,
                supplier=supplier,
                requested_by_user_id=requested_by_user_id,
                approved_by_user_id=approved_by_user_id,
                document_no="WMSD-GR-0006",
                document_type="GOODS_RECEIPT",
                status="OPEN",
                remarks="Posted goods receipt for spare part only",
                external_reference_no="PO-WMSD-0006",
            ),
        ),
        (
            "gr_seventh",
            _build_document(
                plant=plant,
                warehouse=warehouse,
                supplier=supplier,
                requested_by_user_id=requested_by_user_id,
                approved_by_user_id=approved_by_user_id,
                document_no="WMSD-GR-0007",
                document_type="GOODS_RECEIPT",
                status="OPEN",
                remarks="Posted goods receipt awaiting putaway",
                external_reference_no="PO-WMSD-0007",
            ),
        ),
        (
            "gr_eighth",
            _build_document(
                plant=plant,
                warehouse=warehouse,
                supplier=supplier,
                requested_by_user_id=requested_by_user_id,
                approved_by_user_id=approved_by_user_id,
                document_no="WMSD-GR-0008",
                document_type="GOODS_RECEIPT",
                status="OPEN",
                remarks="Posted goods receipt for filter media",
                external_reference_no="PO-WMSD-0008",
            ),
        ),
        (
            "gr_ninth",
            _build_document(
                plant=plant,
                warehouse=warehouse,
                supplier=supplier,
                requested_by_user_id=requested_by_user_id,
                approved_by_user_id=approved_by_user_id,
                document_no="WMSD-GR-0009",
                document_type="GOODS_RECEIPT",
                status="OPEN",
                remarks="Posted goods receipt for label stock",
                external_reference_no="PO-WMSD-0009",
            ),
        ),
        (
            "gr_tenth",
            _build_document(
                plant=plant,
                warehouse=warehouse,
                supplier=supplier,
                requested_by_user_id=requested_by_user_id,
                approved_by_user_id=approved_by_user_id,
                document_no="WMSD-GR-0010",
                document_type="GOODS_RECEIPT",
                status="OPEN",
                remarks="Posted goods receipt for solvent base",
                external_reference_no="PO-WMSD-0010",
            ),
        ),
        (
            "gr_eleventh",
            _build_document(
                plant=plant,
                warehouse=warehouse,
                supplier=supplier,
                requested_by_user_id=requested_by_user_id,
                approved_by_user_id=approved_by_user_id,
                document_no="WMSD-GR-0011",
                document_type="GOODS_RECEIPT",
                status="OPEN",
                remarks="Posted goods receipt for assembly kit",
                external_reference_no="PO-WMSD-0011",
            ),
        ),
        (
            "gr_twelfth",
            _build_document(
                plant=plant,
                warehouse=warehouse,
                supplier=supplier,
                requested_by_user_id=requested_by_user_id,
                approved_by_user_id=approved_by_user_id,
                document_no="WMSD-GR-0012",
                document_type="GOODS_RECEIPT",
                status="OPEN",
                remarks="Posted goods receipt for quality sample",
                external_reference_no="PO-WMSD-0012",
            ),
        ),
        (
            "issue_order",
            _build_document(
                plant=plant,
                warehouse=warehouse,
                supplier=None,
                requested_by_user_id=requested_by_user_id,
                approved_by_user_id=approved_by_user_id,
                document_no="WMSD-ISS-0001",
                document_type="ISSUE_ORDER",
                status="IN_PROGRESS",
                remarks="Seeded issue order with an in-progress pick task",
                external_reference_no=DEMO_ISSUE_ORDER_NUMBER,
            ),
        ),
        (
            "issue_reservation",
            _build_document(
                plant=plant,
                warehouse=warehouse,
                supplier=None,
                requested_by_user_id=requested_by_user_id,
                approved_by_user_id=approved_by_user_id,
                document_no="WMSD-ISR-0001",
                document_type="ISSUE_RESERVATION",
                status="OPEN",
                remarks="Seeded reservation issue awaiting task execution",
                external_reference_no=DEMO_ISSUE_RESERVATION_NUMBER,
            ),
        ),
        (
            "return_order",
            _build_document(
                plant=plant,
                warehouse=warehouse,
                supplier=None,
                requested_by_user_id=requested_by_user_id,
                approved_by_user_id=approved_by_user_id,
                document_no="WMSD-RET-0001",
                document_type="RETURN_ORDER",
                status="OPEN",
                remarks="Seeded order return document",
                external_reference_no=DEMO_RETURN_ORDER_NUMBER,
            ),
        ),
        (
            "return_reservation",
            _build_document(
                plant=plant,
                warehouse=warehouse,
                supplier=None,
                requested_by_user_id=requested_by_user_id,
                approved_by_user_id=approved_by_user_id,
                document_no="WMSD-RSR-0001",
                document_type="RETURN_RESERVATION",
                status="OPEN",
                remarks="Seeded reservation return document",
                external_reference_no=DEMO_RETURN_RESERVATION_NUMBER,
            ),
        ),
        (
            "supplier_return",
            _build_document(
                plant=plant,
                warehouse=warehouse,
                supplier=supplier,
                requested_by_user_id=requested_by_user_id,
                approved_by_user_id=approved_by_user_id,
                document_no="WMSD-SRET-0001",
                document_type="SUPPLIER_RETURN",
                status="OPEN",
                remarks="Seeded supplier return document",
            ),
        ),
        (
            "bin_transfer",
            _build_document(
                plant=plant,
                warehouse=warehouse,
                supplier=None,
                requested_by_user_id=requested_by_user_id,
                approved_by_user_id=approved_by_user_id,
                document_no="WMSD-BTR-0001",
                document_type="BIN_TRANSFER",
                status="OPEN",
                remarks="Seeded bin-to-bin transfer document",
            ),
        ),
        (
            "plant_transfer",
            _build_document(
                plant=plant,
                warehouse=warehouse,
                supplier=None,
                requested_by_user_id=requested_by_user_id,
                approved_by_user_id=approved_by_user_id,
                document_no="WMSD-PTR-0001",
                document_type="PLANT_TRANSFER",
                status="OPEN",
                remarks="Seeded plant transfer document",
            ),
        ),
        (
            "storage_location_transfer",
            _build_document(
                plant=plant,
                warehouse=warehouse,
                supplier=None,
                requested_by_user_id=requested_by_user_id,
                approved_by_user_id=approved_by_user_id,
                document_no="WMSD-SLT-0001",
                document_type="STORAGE_LOCATION_TRANSFER",
                status="COMPLETED",
                remarks="Seeded storage location transfer document",
            ),
        ),
    ]:
        db.add(document)
        db.flush()
        documents[key] = document

    document_items: dict[str, WarehouseDocumentItem] = {}
    for key, item in [
        (
            "gr_10",
            _build_document_item(
                document=documents["gr"],
                line_no=1,
                material=materials["WMSD-MAT-001"],
                batch=batches["WMSD-BATCH-001"],
                storage_unit=storage_units["WMSD-SU-0001"],
                movement_type=movement_types["WMSD-101"],
                quantity="40",
                open_quantity="40",
                processed_quantity="0",
                uom="EA",
                status="OPEN",
                item_text="Pending putaway pallet",
            ),
        ),
        (
            "gr_20",
            _build_document_item(
                document=documents["gr"],
                line_no=2,
                material=materials["WMSD-MAT-003"],
                batch=batches["WMSD-BATCH-003"],
                movement_type=movement_types["WMSD-101"],
                quantity="30",
                open_quantity="30",
                processed_quantity="30",
                uom="EA",
                status="COMPLETED",
                item_text="Completed putaway line",
            ),
        ),
        (
            "gr_secondary_10",
            _build_document_item(
                document=documents["gr_secondary"],
                line_no=1,
                material=materials["WMSD-MAT-002"],
                storage_unit=storage_units["WMSD-SU-0004"],
                movement_type=movement_types["WMSD-101"],
                quantity="18",
                open_quantity="18",
                processed_quantity="0",
                uom="EA",
                status="OPEN",
                item_text="Second GR line waiting for label print and putaway",
            ),
        ),
        (
            "gr_tertiary_10",
            _build_document_item(
                document=documents["gr_tertiary"],
                line_no=1,
                material=materials["WMSD-MAT-001"],
                batch=batches["WMSD-BATCH-002"],
                storage_unit=storage_units["WMSD-SU-0005"],
                movement_type=movement_types["WMSD-101"],
                quantity="22",
                open_quantity="22",
                processed_quantity="0",
                uom="EA",
                status="OPEN",
                item_text="Additional raw material receipt on follow-up PO",
            ),
        ),
        (
            "gr_tertiary_20",
            _build_document_item(
                document=documents["gr_tertiary"],
                line_no=2,
                material=materials["WMSD-MAT-004"],
                batch=batches["WMSD-BATCH-004"],
                storage_unit=storage_units["WMSD-SU-0006"],
                movement_type=movement_types["WMSD-101"],
                quantity="15",
                open_quantity="15",
                processed_quantity="0",
                uom="EA",
                status="OPEN",
                item_text="Semi-finished component awaiting putaway",
            ),
        ),
        (
            "gr_fourth_10",
            _build_document_item(
                document=documents["gr_fourth"],
                line_no=1,
                material=materials["WMSD-MAT-004"],
                batch=batches["WMSD-BATCH-004"],
                movement_type=movement_types["WMSD-101"],
                quantity="12",
                open_quantity="12",
                processed_quantity="12",
                uom="EA",
                status="COMPLETED",
                item_text="Completed semi-finished receipt",
            ),
        ),
        (
            "gr_fifth_10",
            _build_document_item(
                document=documents["gr_fifth"],
                line_no=1,
                material=materials["WMSD-MAT-005"],
                movement_type=movement_types["WMSD-101"],
                quantity="50",
                open_quantity="0",
                processed_quantity="50",
                uom="EA",
                status="COMPLETED",
                item_text="Consumable supply fully put away",
            ),
        ),
        (
            "gr_fifth_20",
            _build_document_item(
                document=documents["gr_fifth"],
                line_no=2,
                material=materials["WMSD-MAT-002"],
                movement_type=movement_types["WMSD-101"],
                quantity="8",
                open_quantity="0",
                processed_quantity="8",
                uom="EA",
                status="COMPLETED",
                item_text="Finished good top-up line",
            ),
        ),
        (
            "gr_sixth_10",
            _build_document_item(
                document=documents["gr_sixth"],
                line_no=1,
                material=materials["WMSD-MAT-006"],
                movement_type=movement_types["WMSD-101"],
                quantity="24",
                open_quantity="24",
                processed_quantity="0",
                uom="EA",
                status="OPEN",
            ),
        ),
        (
            "gr_seventh_10",
            _build_document_item(
                document=documents["gr_seventh"],
                line_no=1,
                material=materials["WMSD-MAT-007"],
                batch=batches["WMSD-BATCH-005"],
                movement_type=movement_types["WMSD-101"],
                quantity="36",
                open_quantity="36",
                processed_quantity="0",
                uom="EA",
                status="OPEN",
            ),
        ),
        (
            "gr_seventh_20",
            _build_document_item(
                document=documents["gr_seventh"],
                line_no=2,
                material=materials["WMSD-MAT-001"],
                batch=batches["WMSD-BATCH-001"],
                movement_type=movement_types["WMSD-101"],
                quantity="10",
                open_quantity="10",
                processed_quantity="0",
                uom="EA",
                status="OPEN",
            ),
        ),
        (
            "gr_eighth_10",
            _build_document_item(
                document=documents["gr_eighth"],
                line_no=1,
                material=materials["WMSD-MAT-008"],
                batch=batches["WMSD-BATCH-006"],
                movement_type=movement_types["WMSD-101"],
                quantity="20",
                open_quantity="20",
                processed_quantity="0",
                uom="EA",
                status="OPEN",
            ),
        ),
        (
            "gr_ninth_10",
            _build_document_item(
                document=documents["gr_ninth"],
                line_no=1,
                material=materials["WMSD-MAT-009"],
                movement_type=movement_types["WMSD-101"],
                quantity="100",
                open_quantity="100",
                processed_quantity="0",
                uom="EA",
                status="OPEN",
            ),
        ),
        (
            "gr_tenth_10",
            _build_document_item(
                document=documents["gr_tenth"],
                line_no=1,
                material=materials["WMSD-MAT-010"],
                batch=batches["WMSD-BATCH-007"],
                movement_type=movement_types["WMSD-101"],
                quantity="15",
                open_quantity="15",
                processed_quantity="0",
                uom="EA",
                status="OPEN",
            ),
        ),
        (
            "gr_eleventh_10",
            _build_document_item(
                document=documents["gr_eleventh"],
                line_no=1,
                material=materials["WMSD-MAT-011"],
                movement_type=movement_types["WMSD-101"],
                quantity="30",
                open_quantity="30",
                processed_quantity="0",
                uom="EA",
                status="OPEN",
            ),
        ),
        (
            "gr_twelfth_10",
            _build_document_item(
                document=documents["gr_twelfth"],
                line_no=1,
                material=materials["WMSD-MAT-012"],
                batch=batches["WMSD-BATCH-008"],
                movement_type=movement_types["WMSD-101"],
                quantity="5",
                open_quantity="5",
                processed_quantity="0",
                uom="EA",
                status="OPEN",
            ),
        ),
        (
            "issue_order_10",
            _build_document_item(
                document=documents["issue_order"],
                line_no=1,
                material=materials["WMSD-MAT-002"],
                storage_unit=storage_units["WMSD-SU-0002"],
                from_bin=bins["WMSD-PICK-01"],
                movement_type=movement_types["WMSD-201"],
                quantity="25",
                open_quantity="25",
                processed_quantity="10",
                uom="EA",
                status="IN_PROGRESS",
                item_text="Order issue line with partial pick",
            ),
        ),
        (
            "issue_reservation_10",
            _build_document_item(
                document=documents["issue_reservation"],
                line_no=1,
                material=materials["WMSD-MAT-001"],
                batch=batches["WMSD-BATCH-002"],
                storage_unit=storage_units["WMSD-SU-0003"],
                from_bin=bins["WMSD-RACK-01"],
                movement_type=movement_types["WMSD-201"],
                quantity="10",
                open_quantity="10",
                processed_quantity="0",
                uom="EA",
                status="OPEN",
                item_text="Reservation issue line awaiting pick",
            ),
        ),
        (
            "return_order_10",
            _build_document_item(
                document=documents["return_order"],
                line_no=1,
                material=materials["WMSD-MAT-002"],
                to_bin=bins["WMSD-RET-01"],
                movement_type=movement_types["WMSD-122"],
                quantity="5",
                open_quantity="5",
                processed_quantity="0",
                uom="EA",
                status="OPEN",
                item_text="Order return to returns zone",
            ),
        ),
        (
            "return_reservation_10",
            _build_document_item(
                document=documents["return_reservation"],
                line_no=1,
                material=materials["WMSD-MAT-001"],
                batch=batches["WMSD-BATCH-001"],
                to_bin=bins["WMSD-RET-01"],
                movement_type=movement_types["WMSD-122"],
                quantity="3",
                open_quantity="3",
                processed_quantity="0",
                uom="EA",
                status="OPEN",
                item_text="Reservation return line",
            ),
        ),
        (
            "supplier_return_10",
            _build_document_item(
                document=documents["supplier_return"],
                line_no=1,
                material=materials["WMSD-MAT-003"],
                batch=batches["WMSD-BATCH-003"],
                from_bin=bins["WMSD-RACK-02"],
                movement_type=movement_types["WMSD-122"],
                quantity="4",
                open_quantity="4",
                processed_quantity="0",
                uom="EA",
                status="OPEN",
                item_text="Supplier return line",
            ),
        ),
        (
            "bin_transfer_10",
            _build_document_item(
                document=documents["bin_transfer"],
                line_no=1,
                material=materials["WMSD-MAT-003"],
                batch=batches["WMSD-BATCH-003"],
                from_bin=bins["WMSD-RACK-02"],
                to_bin=bins["WMSD-RACK-03"],
                movement_type=movement_types["WMSD-311"],
                quantity="6",
                open_quantity="6",
                processed_quantity="0",
                uom="EA",
                status="OPEN",
                item_text="Bin transfer line",
            ),
        ),
        (
            "plant_transfer_10",
            _build_document_item(
                document=documents["plant_transfer"],
                line_no=1,
                material=materials["WMSD-MAT-002"],
                from_bin=bins["WMSD-PICK-01"],
                from_plant=plant,
                to_plant=remote_plant,
                movement_type=movement_types["WMSD-351"],
                quantity="12",
                open_quantity="12",
                processed_quantity="0",
                uom="EA",
                status="OPEN",
                item_text="Inter-plant transfer line",
            ),
        ),
        (
            "storage_location_transfer_10",
            _build_document_item(
                document=documents["storage_location_transfer"],
                line_no=1,
                material=materials["WMSD-MAT-002"],
                from_bin=bins["WMSD-PICK-01"],
                to_bin=bins["WMSD-STG-01"],
                movement_type=movement_types["WMSD-311"],
                quantity="8",
                open_quantity="0",
                processed_quantity="8",
                uom="EA",
                status="COMPLETED",
                item_text="Storage location transfer line",
            ),
        ),
    ]:
        db.add(item)
        db.flush()
        document_items[key] = item

    task_due_at = _now() + timedelta(days=1)
    confirmed_at = _now() - timedelta(hours=2)

    tasks = [
        WarehouseTask(
            task_no="WMSD-TASK-PUT-0001",
            task_type="PUTAWAY",
            status="OPEN",
            document_id=documents["gr"].id,
            document_item_id=document_items["gr_10"].id,
            warehouse_id=warehouse.id,
            from_bin_id=bins["WMSD-GR-01"].id,
            to_bin_id=None,
            material_id=materials["WMSD-MAT-001"].id,
            batch_id=batches["WMSD-BATCH-001"].id,
            storage_unit_id=storage_units["WMSD-SU-0001"].id,
            planned_qty=Decimal("40"),
            confirmed_qty=Decimal("0"),
            uom="EA",
            assigned_to_user_id=operator.id if operator is not None else None,
            priority="HIGH",
            due_at=task_due_at,
            confirmed_at=None,
            confirmed_by_user_id=None,
        ),
        WarehouseTask(
            task_no="WMSD-TASK-PICK-0001",
            task_type="PICK",
            status="IN_PROGRESS",
            document_id=documents["issue_order"].id,
            document_item_id=document_items["issue_order_10"].id,
            warehouse_id=warehouse.id,
            from_bin_id=bins["WMSD-PICK-01"].id,
            to_bin_id=None,
            material_id=materials["WMSD-MAT-002"].id,
            batch_id=None,
            storage_unit_id=storage_units["WMSD-SU-0002"].id,
            planned_qty=Decimal("25"),
            confirmed_qty=Decimal("10"),
            uom="EA",
            assigned_to_user_id=operator.id if operator is not None else None,
            priority="HIGH",
            due_at=task_due_at,
            confirmed_at=confirmed_at,
            confirmed_by_user_id=operator.id if operator is not None else None,
        ),
        WarehouseTask(
            task_no="WMSD-TASK-PICK-0002",
            task_type="PICK",
            status="OPEN",
            document_id=documents["issue_reservation"].id,
            document_item_id=document_items["issue_reservation_10"].id,
            warehouse_id=warehouse.id,
            from_bin_id=bins["WMSD-RACK-01"].id,
            to_bin_id=None,
            material_id=materials["WMSD-MAT-001"].id,
            batch_id=batches["WMSD-BATCH-002"].id,
            storage_unit_id=storage_units["WMSD-SU-0003"].id,
            planned_qty=Decimal("10"),
            confirmed_qty=Decimal("0"),
            uom="EA",
            assigned_to_user_id=operator.id if operator is not None else None,
            priority="MEDIUM",
            due_at=task_due_at,
            confirmed_at=None,
            confirmed_by_user_id=None,
        ),
        WarehouseTask(
            task_no="WMSD-TASK-PUT-0002",
            task_type="PUTAWAY",
            status="IN_PROGRESS",
            document_id=documents["gr_secondary"].id,
            document_item_id=document_items["gr_secondary_10"].id,
            warehouse_id=warehouse.id,
            from_bin_id=bins["WMSD-GR-01"].id,
            to_bin_id=bins["WMSD-RACK-01"].id,
            material_id=materials["WMSD-MAT-002"].id,
            batch_id=None,
            storage_unit_id=storage_units["WMSD-SU-0004"].id,
            planned_qty=Decimal("18"),
            confirmed_qty=Decimal("0"),
            uom="EA",
            assigned_to_user_id=operator.id if operator is not None else None,
            priority="MEDIUM",
            due_at=task_due_at,
            confirmed_at=None,
            confirmed_by_user_id=None,
        ),
    ]
    db.add_all(tasks)
    db.flush()

    scans = [
        WarehouseTaskScan(
            task_id=tasks[1].id,
            scan_type="SU",
            scan_value="WMSD-SU-0002",
            is_valid=True,
            message="Storage unit validated",
            scanned_by_user_id=operator.id if operator is not None else None,
        ),
        WarehouseTaskScan(
            task_id=tasks[1].id,
            scan_type="BIN",
            scan_value="WMSD-PICK-01",
            is_valid=True,
            message="Bin validated",
            scanned_by_user_id=operator.id if operator is not None else None,
        ),
    ]
    db.add_all(scans)

    labels = [
        WarehouseLabel(
            label_no="WMSD-LBL-0001",
            document_id=documents["gr"].id,
            document_item_id=document_items["gr_10"].id,
            storage_unit_id=storage_units["WMSD-SU-0001"].id,
            material_id=materials["WMSD-MAT-001"].id,
            batch_id=batches["WMSD-BATCH-001"].id,
            quantity=Decimal("40"),
            uom="EA",
            print_count=1,
            last_printed_at=_now(),
            last_printed_by_user_id=operator.id if operator is not None else None,
            last_reprint_reason=None,
            status="ACTIVE",
            qr_payload=_seed_meta(
                label_no="WMSD-LBL-0001",
                document_no=documents["gr"].document_no,
                line_no=1,
                material_code="WMSD-MAT-001",
            ),
        ),
        WarehouseLabel(
            label_no="WMSD-LBL-0002",
            document_id=documents["gr"].id,
            document_item_id=document_items["gr_20"].id,
            storage_unit_id=None,
            material_id=materials["WMSD-MAT-003"].id,
            batch_id=batches["WMSD-BATCH-003"].id,
            quantity=Decimal("30"),
            uom="EA",
            print_count=2,
            last_printed_at=_now(),
            last_printed_by_user_id=approver.id if approver is not None else None,
            last_reprint_reason="Damaged original demo label",
            status="ACTIVE",
            qr_payload=_seed_meta(
                label_no="WMSD-LBL-0002",
                document_no=documents["gr"].document_no,
                line_no=2,
                material_code="WMSD-MAT-003",
            ),
        ),
    ]
    db.add_all(labels)

    return {
        "documents": documents,
        "document_items": document_items,
        "tasks": tasks,
        "labels": labels,
    }


def _create_transactions(
    db: Session,
    *,
    plant: OrgUnit,
    warehouse: Warehouse,
    bins: dict[str, Bin],
    materials: dict[str, Material],
    batches: dict[str, MaterialBatch],
    movement_types: dict[str, MovementType],
    storage_units: dict[str, StorageUnit],
    documents: dict[str, WarehouseDocument],
    operator: User | None,
) -> list[InventoryTransaction]:
    performer_id = operator.id if operator is not None else None
    rows = [
        InventoryTransaction(
            transaction_no="WMSD-TXN-OPEN-0001",
            movement_type_id=movement_types["WMSD-561"].id,
            transaction_type="OPENING_STOCK",
            reference_document_type="GOODS_RECEIPT",
            reference_document_no=documents["gr"].document_no,
            reference_item_no="10",
            plant_id=plant.id,
            warehouse_id=warehouse.id,
            from_bin_id=None,
            to_bin_id=bins["WMSD-GR-01"].id,
            from_storage_unit_id=None,
            to_storage_unit_id=storage_units["WMSD-SU-0001"].id,
            material_id=materials["WMSD-MAT-001"].id,
            batch_id=batches["WMSD-BATCH-001"].id,
            quantity=Decimal("40"),
            uom="EA",
            posting_date=_now(),
            performed_by=performer_id,
            status="POSTED",
            remarks="Opening stock for pending putaway demo pallet",
        ),
        InventoryTransaction(
            transaction_no="WMSD-TXN-OPEN-0002",
            movement_type_id=movement_types["WMSD-561"].id,
            transaction_type="OPENING_STOCK",
            reference_document_type="SEED",
            reference_document_no="WMSD-STOCK-0002",
            reference_item_no="10",
            plant_id=plant.id,
            warehouse_id=warehouse.id,
            from_bin_id=None,
            to_bin_id=bins["WMSD-PICK-01"].id,
            from_storage_unit_id=None,
            to_storage_unit_id=storage_units["WMSD-SU-0002"].id,
            material_id=materials["WMSD-MAT-002"].id,
            batch_id=None,
            quantity=Decimal("105"),
            uom="EA",
            posting_date=_now(),
            performed_by=performer_id,
            status="POSTED",
            remarks="Opening stock before seeded pick confirmation",
        ),
        InventoryTransaction(
            transaction_no="WMSD-TXN-PICK-0001",
            movement_type_id=movement_types["WMSD-201"].id,
            transaction_type="PICK_CONFIRM",
            reference_document_type="ISSUE_ORDER",
            reference_document_no=documents["issue_order"].document_no,
            reference_item_no="10",
            plant_id=plant.id,
            warehouse_id=warehouse.id,
            from_bin_id=bins["WMSD-PICK-01"].id,
            to_bin_id=None,
            from_storage_unit_id=storage_units["WMSD-SU-0002"].id,
            to_storage_unit_id=None,
            material_id=materials["WMSD-MAT-002"].id,
            batch_id=None,
            quantity=Decimal("10"),
            uom="EA",
            posting_date=_now(),
            performed_by=performer_id,
            status="POSTED",
            remarks="Partial pick confirmation for seeded issue order",
        ),
        InventoryTransaction(
            transaction_no="WMSD-TXN-PUT-0001",
            movement_type_id=movement_types["WMSD-101"].id,
            transaction_type="PUTAWAY_CONFIRM",
            reference_document_type="GOODS_RECEIPT",
            reference_document_no=documents["gr"].document_no,
            reference_item_no="20",
            plant_id=plant.id,
            warehouse_id=warehouse.id,
            from_bin_id=bins["WMSD-GR-01"].id,
            to_bin_id=bins["WMSD-RACK-02"].id,
            from_storage_unit_id=None,
            to_storage_unit_id=None,
            material_id=materials["WMSD-MAT-003"].id,
            batch_id=batches["WMSD-BATCH-003"].id,
            quantity=Decimal("30"),
            uom="EA",
            posting_date=_now(),
            performed_by=performer_id,
            status="POSTED",
            remarks="Completed putaway for seeded goods receipt line",
        ),
        InventoryTransaction(
            transaction_no="WMSD-TXN-OPEN-0004",
            movement_type_id=movement_types["WMSD-561"].id,
            transaction_type="OPENING_STOCK",
            reference_document_type="SEED",
            reference_document_no="WMSD-STOCK-0004",
            reference_item_no="10",
            plant_id=plant.id,
            warehouse_id=warehouse.id,
            from_bin_id=None,
            to_bin_id=bins["WMSD-RACK-01"].id,
            from_storage_unit_id=None,
            to_storage_unit_id=storage_units["WMSD-SU-0003"].id,
            material_id=materials["WMSD-MAT-001"].id,
            batch_id=batches["WMSD-BATCH-002"].id,
            quantity=Decimal("25"),
            uom="EA",
            posting_date=_now(),
            performed_by=performer_id,
            status="POSTED",
            remarks="Opening stock for reservation issue demo",
        ),
        InventoryTransaction(
            transaction_no="WMSD-TXN-OPEN-0005",
            movement_type_id=movement_types["WMSD-561"].id,
            transaction_type="OPENING_STOCK",
            reference_document_type="GOODS_RECEIPT",
            reference_document_no=documents["gr_secondary"].document_no,
            reference_item_no="10",
            plant_id=plant.id,
            warehouse_id=warehouse.id,
            from_bin_id=None,
            to_bin_id=bins["WMSD-GR-01"].id,
            from_storage_unit_id=None,
            to_storage_unit_id=storage_units["WMSD-SU-0004"].id,
            material_id=materials["WMSD-MAT-002"].id,
            batch_id=None,
            quantity=Decimal("18"),
            uom="EA",
            posting_date=_now(),
            performed_by=performer_id,
            status="POSTED",
            remarks="Opening stock for second seeded GR document",
        ),
        InventoryTransaction(
            transaction_no="WMSD-TXN-BTR-0001",
            movement_type_id=movement_types["WMSD-311"].id,
            transaction_type="BIN_TRANSFER_CONFIRM",
            reference_document_type="BIN_TRANSFER",
            reference_document_no=documents["bin_transfer"].document_no,
            reference_item_no="1",
            plant_id=plant.id,
            warehouse_id=warehouse.id,
            from_bin_id=bins["WMSD-RACK-02"].id,
            to_bin_id=bins["WMSD-RACK-03"].id,
            from_storage_unit_id=None,
            to_storage_unit_id=None,
            material_id=materials["WMSD-MAT-003"].id,
            batch_id=batches["WMSD-BATCH-003"].id,
            quantity=Decimal("6"),
            uom="EA",
            posting_date=_now() - timedelta(hours=6),
            performed_by=performer_id,
            status="POSTED",
            remarks="Completed bin transfer for packaging material",
        ),
        InventoryTransaction(
            transaction_no="WMSD-TXN-BTR-0002",
            movement_type_id=movement_types["WMSD-311"].id,
            transaction_type="BIN_TRANSFER",
            reference_document_type="BIN_TRANSFER",
            reference_document_no="WMSD-BTR-DIRECT-01",
            reference_item_no="1",
            plant_id=plant.id,
            warehouse_id=warehouse.id,
            from_bin_id=bins["WMSD-RACK-01"].id,
            to_bin_id=bins["WMSD-RACK-03"].id,
            from_storage_unit_id=storage_units["WMSD-SU-0003"].id,
            to_storage_unit_id=storage_units["WMSD-SU-0003"].id,
            material_id=materials["WMSD-MAT-001"].id,
            batch_id=batches["WMSD-BATCH-002"].id,
            quantity=Decimal("5"),
            uom="EA",
            posting_date=_now() - timedelta(hours=5),
            performed_by=performer_id,
            status="POSTED",
            remarks="Document-free bin transfer for raw material A",
        ),
        InventoryTransaction(
            transaction_no="WMSD-TXN-SLT-0001",
            movement_type_id=movement_types["WMSD-311"].id,
            transaction_type="STORAGE_LOC_TRANSFER_CONFIRM",
            reference_document_type="STORAGE_LOCATION_TRANSFER",
            reference_document_no=documents["storage_location_transfer"].document_no,
            reference_item_no="1",
            plant_id=plant.id,
            warehouse_id=warehouse.id,
            from_bin_id=bins["WMSD-PICK-01"].id,
            to_bin_id=bins["WMSD-STG-01"].id,
            from_storage_unit_id=storage_units["WMSD-SU-0002"].id,
            to_storage_unit_id=storage_units["WMSD-SU-0002"].id,
            material_id=materials["WMSD-MAT-002"].id,
            batch_id=None,
            quantity=Decimal("8"),
            uom="EA",
            posting_date=_now() - timedelta(hours=4),
            performed_by=performer_id,
            status="POSTED",
            remarks="Storage location transfer to staging zone",
        ),
        InventoryTransaction(
            transaction_no="WMSD-TXN-PICK-0002",
            movement_type_id=movement_types["WMSD-201"].id,
            transaction_type="PICK_CONFIRM",
            reference_document_type="ISSUE_ORDER",
            reference_document_no=documents["issue_order"].document_no,
            reference_item_no="1",
            plant_id=plant.id,
            warehouse_id=warehouse.id,
            from_bin_id=bins["WMSD-RACK-01"].id,
            to_bin_id=None,
            from_storage_unit_id=storage_units["WMSD-SU-0003"].id,
            to_storage_unit_id=None,
            material_id=materials["WMSD-MAT-001"].id,
            batch_id=batches["WMSD-BATCH-002"].id,
            quantity=Decimal("8"),
            uom="EA",
            posting_date=_now() - timedelta(hours=3),
            performed_by=performer_id,
            status="POSTED",
            remarks="Issue order pick for raw material A",
        ),
        InventoryTransaction(
            transaction_no="WMSD-TXN-PICK-0003",
            movement_type_id=movement_types["WMSD-201"].id,
            transaction_type="PICK_CONFIRM",
            reference_document_type="ISSUE_RESERVATION",
            reference_document_no=documents["issue_reservation"].document_no,
            reference_item_no="1",
            plant_id=plant.id,
            warehouse_id=warehouse.id,
            from_bin_id=bins["WMSD-RACK-01"].id,
            to_bin_id=None,
            from_storage_unit_id=storage_units["WMSD-SU-0003"].id,
            to_storage_unit_id=None,
            material_id=materials["WMSD-MAT-001"].id,
            batch_id=batches["WMSD-BATCH-002"].id,
            quantity=Decimal("6"),
            uom="EA",
            posting_date=_now() - timedelta(hours=2, minutes=30),
            performed_by=performer_id,
            status="POSTED",
            remarks="Issue reservation pick for raw material A",
        ),
        InventoryTransaction(
            transaction_no="WMSD-TXN-RET-0001",
            movement_type_id=movement_types["WMSD-122"].id,
            transaction_type="RETURN_CONFIRM",
            reference_document_type="RETURN_ORDER",
            reference_document_no=documents["return_order"].document_no,
            reference_item_no="1",
            plant_id=plant.id,
            warehouse_id=warehouse.id,
            from_bin_id=None,
            to_bin_id=bins["WMSD-RET-01"].id,
            from_storage_unit_id=None,
            to_storage_unit_id=None,
            material_id=materials["WMSD-MAT-002"].id,
            batch_id=None,
            quantity=Decimal("5"),
            uom="EA",
            posting_date=_now() - timedelta(hours=2),
            performed_by=performer_id,
            status="POSTED",
            remarks="Return order confirmation for finished good B",
        ),
        InventoryTransaction(
            transaction_no="WMSD-TXN-RET-0002",
            movement_type_id=movement_types["WMSD-122"].id,
            transaction_type="RETURN_CONFIRM",
            reference_document_type="RETURN_ORDER",
            reference_document_no=documents["return_order"].document_no,
            reference_item_no="2",
            plant_id=plant.id,
            warehouse_id=warehouse.id,
            from_bin_id=None,
            to_bin_id=bins["WMSD-RACK-01"].id,
            from_storage_unit_id=None,
            to_storage_unit_id=storage_units["WMSD-SU-0003"].id,
            material_id=materials["WMSD-MAT-001"].id,
            batch_id=batches["WMSD-BATCH-002"].id,
            quantity=Decimal("4"),
            uom="EA",
            posting_date=_now() - timedelta(hours=1, minutes=45),
            performed_by=performer_id,
            status="POSTED",
            remarks="Return order confirmation for raw material A",
        ),
        InventoryTransaction(
            transaction_no="WMSD-TXN-RET-0003",
            movement_type_id=movement_types["WMSD-122"].id,
            transaction_type="RETURN_CONFIRM",
            reference_document_type="RETURN_RESERVATION",
            reference_document_no=documents["return_reservation"].document_no,
            reference_item_no="1",
            plant_id=plant.id,
            warehouse_id=warehouse.id,
            from_bin_id=None,
            to_bin_id=bins["WMSD-RACK-01"].id,
            from_storage_unit_id=None,
            to_storage_unit_id=storage_units["WMSD-SU-0003"].id,
            material_id=materials["WMSD-MAT-001"].id,
            batch_id=batches["WMSD-BATCH-002"].id,
            quantity=Decimal("3"),
            uom="EA",
            posting_date=_now() - timedelta(hours=1, minutes=30),
            performed_by=performer_id,
            status="POSTED",
            remarks="Return reservation confirmation for raw material A",
        ),
        InventoryTransaction(
            transaction_no="WMSD-TXN-RET-0004",
            movement_type_id=movement_types["WMSD-122"].id,
            transaction_type="RETURN_CONFIRM",
            reference_document_type="RETURN_RESERVATION",
            reference_document_no=documents["return_reservation"].document_no,
            reference_item_no="2",
            plant_id=plant.id,
            warehouse_id=warehouse.id,
            from_bin_id=None,
            to_bin_id=bins["WMSD-PICK-02"].id,
            from_storage_unit_id=None,
            to_storage_unit_id=None,
            material_id=materials["WMSD-MAT-002"].id,
            batch_id=None,
            quantity=Decimal("2"),
            uom="EA",
            posting_date=_now() - timedelta(hours=1),
            performed_by=performer_id,
            status="POSTED",
            remarks="Return reservation confirmation for finished good B",
        ),
    ]
    db.add_all(rows)
    return rows


def _create_physical_inventory(
    db: Session,
    *,
    plant: OrgUnit,
    warehouse: Warehouse,
    bins: dict[str, Bin],
    materials: dict[str, Material],
    batches: dict[str, MaterialBatch],
    storage_units: dict[str, StorageUnit],
    operator: User | None,
    approver: User | None,
) -> tuple[PhysicalInventoryDocument, list[PhysicalInventoryItem]]:
    counted_by_user_id = operator.id if operator is not None else None
    verified_by_user_id = approver.id if approver is not None else None

    document = PhysicalInventoryDocument(
        pi_no="WMSD-PI-0001",
        plant_id=plant.id,
        warehouse_id=warehouse.id,
        status="IN_PROGRESS",
        freeze_book_qty=True,
        count_due_date=date.today() + timedelta(days=2),
        created_by_user_id=counted_by_user_id,
        verified_by_user_id=None,
    )
    db.add(document)
    db.flush()

    items = [
        PhysicalInventoryItem(
            document_id=document.id,
            bin_id=bins["WMSD-RACK-02"].id,
            material_id=materials["WMSD-MAT-003"].id,
            batch_id=batches["WMSD-BATCH-003"].id,
            storage_unit_id=None,
            book_qty=Decimal("30"),
            counted_qty=Decimal("30"),
            variance_qty=Decimal("0"),
            uom="EA",
            count_status="VERIFIED",
            counted_by_user_id=counted_by_user_id,
            counted_at=_now() - timedelta(hours=4),
            verified_by_user_id=verified_by_user_id,
            verified_at=_now() - timedelta(hours=2),
            remarks="Matches book stock",
        ),
        PhysicalInventoryItem(
            document_id=document.id,
            bin_id=bins["WMSD-PICK-01"].id,
            material_id=materials["WMSD-MAT-002"].id,
            batch_id=None,
            storage_unit_id=storage_units["WMSD-SU-0002"].id,
            book_qty=Decimal("95"),
            counted_qty=Decimal("94"),
            variance_qty=Decimal("-1"),
            uom="EA",
            count_status="COUNTED",
            counted_by_user_id=counted_by_user_id,
            counted_at=_now() - timedelta(hours=1),
            verified_by_user_id=None,
            verified_at=None,
            remarks="One carton short in demo count",
        ),
        PhysicalInventoryItem(
            document_id=document.id,
            bin_id=bins["WMSD-GR-01"].id,
            material_id=materials["WMSD-MAT-001"].id,
            batch_id=batches["WMSD-BATCH-001"].id,
            storage_unit_id=storage_units["WMSD-SU-0001"].id,
            book_qty=Decimal("40"),
            counted_qty=None,
            variance_qty=None,
            uom="EA",
            count_status="OPEN",
            counted_by_user_id=None,
            counted_at=None,
            verified_by_user_id=None,
            verified_at=None,
            remarks=None,
        ),
        PhysicalInventoryItem(
            document_id=document.id,
            bin_id=bins["WMSD-RACK-01"].id,
            material_id=materials["WMSD-MAT-001"].id,
            batch_id=batches["WMSD-BATCH-002"].id,
            storage_unit_id=storage_units["WMSD-SU-0003"].id,
            book_qty=Decimal("25"),
            counted_qty=None,
            variance_qty=None,
            uom="EA",
            count_status="OPEN",
            counted_by_user_id=None,
            counted_at=None,
            verified_by_user_id=None,
            verified_at=None,
            remarks=None,
        ),
    ]
    db.add_all(items)
    return document, items


def _ensure_default_movement_types(db: Session) -> dict[str, MovementType]:
    from modules.warehouse.reference_data import DEFAULT_MOVEMENT_TYPES, ensure_default_movement_types

    ensure_default_movement_types(db)
    movement_types: dict[str, MovementType] = {}
    for code, *_rest in DEFAULT_MOVEMENT_TYPES:
        row = db.scalar(select(MovementType).where(MovementType.movement_code == code))
        if row is not None:
            movement_types[code] = row
    return movement_types


def _create_minimal_inventory_for_masters(
    db: Session,
    *,
    plant: OrgUnit,
    warehouse: Warehouse,
    storage_location: StorageLocation,
    storage_types: dict[str, StorageType],
    bins: dict[str, Bin],
    materials: dict[str, Material],
    batches: dict[str, MaterialBatch],
    supplier: Supplier,
) -> list[InventoryQuant]:
    specs: tuple[tuple[str, str, str | None, str, str], ...] = (
        ("WMSD-MAT-001", "WMSD-GR-01", "WMSD-BATCH-001", "WMSD-GR", "40"),
        ("WMSD-MAT-001", "WMSD-RACK-01", "WMSD-BATCH-001", "WMSD-RACK", "25"),
        ("WMSD-MAT-002", "WMSD-PICK-01", None, "WMSD-PICK", "95"),
        ("WMSD-MAT-002", "WMSD-PICK-02", None, "WMSD-PICK", "30"),
        ("WMSD-MAT-003", "WMSD-RACK-02", "WMSD-BATCH-003", "WMSD-RACK", "30"),
        ("WMSD-MAT-004", "WMSD-RACK-03", None, "WMSD-RACK", "12"),
        ("WMSD-MAT-005", "WMSD-RET-01", "WMSD-BATCH-005", "WMSD-RET", "20"),
    )

    quants: list[InventoryQuant] = []
    for material_code, bin_code, batch_code, storage_type_code, quantity in specs:
        batch = batches.get(batch_code) if batch_code is not None else None
        row = InventoryQuant(
            plant_id=plant.id,
            warehouse_id=warehouse.id,
            storage_location_id=storage_location.id,
            storage_type_id=storage_types[storage_type_code].id,
            bin_id=bins[bin_code].id,
            material_id=materials[material_code].id,
            batch_id=batch.id if batch is not None else None,
            storage_unit_id=None,
            supplier_id=supplier.id if material_code in {"WMSD-MAT-001", "WMSD-MAT-003", "WMSD-MAT-005"} else None,
            stock_category="UNRESTRICTED",
            special_stock_indicator=None,
            available_qty=Decimal(quantity),
            allocated_qty=Decimal("0"),
            blocked_qty=Decimal("0"),
            uom="EA",
            last_inventory_date=date.today(),
        )
        db.add(row)
        quants.append(row)

    db.flush()
    return quants


def _create_warehouse_master_demo_data(
    db: Session,
    *,
    plant: OrgUnit,
    warehouse: Warehouse,
    materials: dict[str, Material],
) -> dict[str, object]:
    _purge_warehouse_masters(db)

    issue_order = WarehouseOrder(
        order_number=DEMO_ISSUE_ORDER_NUMBER,
        order_date=date.today(),
        plant_id=plant.id,
        warehouse_id=warehouse.id,
        external_reference_no="DEMO-ISSUE-ORDER-01",
        process_type="ISSUE",
        status="OPEN",
        source_system="DEMO",
        remarks="Demo ISSUE order for scan-based issue testing (2 lines, stock in pick/rack bins).",
        is_active=True,
    )
    return_order = WarehouseOrder(
        order_number=DEMO_RETURN_ORDER_NUMBER,
        order_date=date.today(),
        plant_id=plant.id,
        warehouse_id=warehouse.id,
        external_reference_no="DEMO-RETURN-ORDER-01",
        process_type="RETURN",
        status="PARTIAL",
        source_system="DEMO",
        remarks="Demo RETURN order with issued quantities ready for scan-based return testing.",
        is_active=True,
    )
    issue_reservation = WarehouseReservation(
        reservation_number=DEMO_ISSUE_RESERVATION_NUMBER,
        reservation_date=date.today(),
        plant_id=plant.id,
        warehouse_id=warehouse.id,
        external_reference_no="DEMO-ISSUE-RSV-01",
        process_type="ISSUE",
        status="OPEN",
        source_system="DEMO",
        remarks="Demo ISSUE reservation for scan-based issue testing.",
        is_active=True,
    )
    return_reservation = WarehouseReservation(
        reservation_number=DEMO_RETURN_RESERVATION_NUMBER,
        reservation_date=date.today(),
        plant_id=plant.id,
        warehouse_id=warehouse.id,
        external_reference_no="DEMO-RETURN-RSV-01",
        process_type="RETURN",
        status="PARTIAL",
        source_system="DEMO",
        remarks="Demo RETURN reservation with issued quantities ready for scan-based return testing.",
        is_active=True,
    )
    db.add_all([issue_order, return_order, issue_reservation, return_reservation])
    db.flush()

    order_items = [
        WarehouseOrderItem(
            warehouse_order_id=issue_order.id,
            line_no=10,
            material_id=materials["WMSD-MAT-001"].id,
            quantity=Decimal("30"),
            issued_quantity=Decimal("0"),
            returned_quantity=Decimal("0"),
            open_quantity=Decimal("30"),
            uom="EA",
            item_text="Issue raw material A from WMSD-GR-01 or WMSD-RACK-01",
        ),
        WarehouseOrderItem(
            warehouse_order_id=issue_order.id,
            line_no=20,
            material_id=materials["WMSD-MAT-002"].id,
            quantity=Decimal("20"),
            issued_quantity=Decimal("0"),
            returned_quantity=Decimal("0"),
            open_quantity=Decimal("20"),
            uom="EA",
            item_text="Issue finished good B from WMSD-PICK-01 or WMSD-PICK-02",
        ),
        WarehouseOrderItem(
            warehouse_order_id=return_order.id,
            line_no=10,
            material_id=materials["WMSD-MAT-002"].id,
            quantity=Decimal("25"),
            issued_quantity=Decimal("20"),
            returned_quantity=Decimal("5"),
            open_quantity=Decimal("0"),
            uom="EA",
            item_text="Returnable finished good B (15 EA remaining)",
        ),
        WarehouseOrderItem(
            warehouse_order_id=return_order.id,
            line_no=20,
            material_id=materials["WMSD-MAT-001"].id,
            quantity=Decimal("15"),
            issued_quantity=Decimal("15"),
            returned_quantity=Decimal("0"),
            open_quantity=Decimal("0"),
            uom="EA",
            item_text="Returnable raw material A (15 EA remaining)",
        ),
    ]
    reservation_items = [
        WarehouseReservationItem(
            warehouse_reservation_id=issue_reservation.id,
            line_no=10,
            material_id=materials["WMSD-MAT-001"].id,
            quantity=Decimal("15"),
            issued_quantity=Decimal("0"),
            returned_quantity=Decimal("0"),
            open_quantity=Decimal("15"),
            uom="EA",
            item_text="Issue raw material A from rack/gr bins",
        ),
        WarehouseReservationItem(
            warehouse_reservation_id=issue_reservation.id,
            line_no=20,
            material_id=materials["WMSD-MAT-003"].id,
            quantity=Decimal("10"),
            issued_quantity=Decimal("0"),
            returned_quantity=Decimal("0"),
            open_quantity=Decimal("10"),
            uom="EA",
            item_text="Issue packaging material C from WMSD-RACK-02",
        ),
        WarehouseReservationItem(
            warehouse_reservation_id=return_reservation.id,
            line_no=10,
            material_id=materials["WMSD-MAT-003"].id,
            quantity=Decimal("12"),
            issued_quantity=Decimal("12"),
            returned_quantity=Decimal("2"),
            open_quantity=Decimal("0"),
            uom="EA",
            item_text="Returnable packaging material C (10 EA remaining)",
        ),
        WarehouseReservationItem(
            warehouse_reservation_id=return_reservation.id,
            line_no=20,
            material_id=materials["WMSD-MAT-002"].id,
            quantity=Decimal("8"),
            issued_quantity=Decimal("8"),
            returned_quantity=Decimal("0"),
            open_quantity=Decimal("0"),
            uom="EA",
            item_text="Returnable finished good B (8 EA remaining)",
        ),
    ]
    db.add_all(order_items)
    db.add_all(reservation_items)
    db.flush()

    return {
        "issue_order": issue_order,
        "return_order": return_order,
        "issue_reservation": issue_reservation,
        "return_reservation": return_reservation,
        "order_items": order_items,
        "reservation_items": reservation_items,
    }


def seed_warehouse_masters_only(db: Session) -> dict[str, object]:
    """Add inventory and warehouse order/reservation masters without purging other data."""
    plant = _get_or_create_plant(db, LOCAL_PLANT_CODE, "Takeda")
    warehouse = db.scalar(select(Warehouse).where(Warehouse.warehouse_code == "WMSD-WH1"))
    if warehouse is None:
        hierarchy = _create_minimal_hierarchy(db, plant)
        warehouse = hierarchy["warehouse"]
    else:
        hierarchy = {
            "warehouse": warehouse,
            "storage_location": db.scalar(
                select(StorageLocation).where(
                    StorageLocation.warehouse_id == warehouse.id,
                    StorageLocation.storage_location_code == "WMSD-SL1",
                )
            ),
            "bins": {
                row.bin_code: row
                for row in db.scalars(
                    select(Bin)
                    .join(StorageType, Bin.storage_type_id == StorageType.id)
                    .join(StorageLocation, StorageType.storage_location_id == StorageLocation.id)
                    .where(StorageLocation.warehouse_id == warehouse.id, Bin.bin_code.like(f"{SEED_PREFIX}%"))
                ).all()
            },
            "storage_types": {
                row.storage_type_code: row
                for row in db.scalars(
                    select(StorageType)
                    .join(StorageLocation, StorageType.storage_location_id == StorageLocation.id)
                    .where(StorageLocation.warehouse_id == warehouse.id, StorageType.storage_type_code.like(f"{SEED_PREFIX}%"))
                ).all()
            },
        }
        if hierarchy["storage_location"] is None:
            hierarchy = _create_minimal_hierarchy(db, plant)

    materials = {
        row.material_code: row
        for row in db.scalars(
            select(Material).where(Material.material_code.in_([spec[0] for spec in MINIMAL_MATERIAL_SPECS]))
        ).all()
    }
    if len(materials) < len(MINIMAL_MATERIAL_SPECS):
        reference = _create_minimal_reference_data(db)
        materials = reference["materials"]
        batches = reference["batches"]
        supplier = reference["supplier"]
    else:
        batches = {
            row.batch_code: row
            for row in db.scalars(select(MaterialBatch).where(MaterialBatch.batch_code.like(f"{SEED_PREFIX}%"))).all()
        }
        supplier = db.scalar(select(Supplier).where(Supplier.supplier_code == "WMSD-SUP-001"))
        if supplier is None:
            supplier = _create_minimal_reference_data(db)["supplier"]

    db.execute(delete(InventoryQuant).where(InventoryQuant.bin_id.in_([bin_row.id for bin_row in hierarchy["bins"].values()])))
    movement_types = _ensure_default_movement_types(db)
    inventory_quants = _create_minimal_inventory_for_masters(
        db,
        plant=plant,
        warehouse=hierarchy["warehouse"],
        storage_location=hierarchy["storage_location"],
        storage_types=hierarchy["storage_types"],
        bins=hierarchy["bins"],
        materials=materials,
        batches=batches,
        supplier=supplier,
    )
    masters = _create_warehouse_master_demo_data(
        db,
        plant=plant,
        warehouse=hierarchy["warehouse"],
        materials=materials,
    )
    db.commit()

    return {
        "inventory_quants": len(inventory_quants),
        "warehouse_orders": 2,
        "warehouse_reservations": 2,
        "movement_types": len(movement_types),
        "references": {
            "plant_code": plant.code,
            "warehouse_code": hierarchy["warehouse"].warehouse_code,
            "issue_order_number": DEMO_ISSUE_ORDER_NUMBER,
            "return_order_number": DEMO_RETURN_ORDER_NUMBER,
            "issue_reservation_number": DEMO_ISSUE_RESERVATION_NUMBER,
            "return_reservation_number": DEMO_RETURN_RESERVATION_NUMBER,
            "return_bin": "WMSD-RET-01",
        },
    }


def seed_warehouse_demo(db: Session) -> dict[str, object]:
    _purge_seed_data(db)

    plant = _get_or_create_plant(db, LOCAL_PLANT_CODE, "Takeda")
    operator = _first_user(db, "operator@demo.com")
    approver = _first_user(db, "plantmgr@demo.com", "supervisor@demo.com", "operator@demo.com")

    hierarchy = _create_minimal_hierarchy(db, plant)
    reference = _create_minimal_reference_data(db)
    goods_receipts = _create_minimal_goods_receipts(
        db,
        plant=plant,
        warehouse=hierarchy["warehouse"],
        supplier=reference["supplier"],
        materials=reference["materials"],
        batches=reference["batches"],
        movement_types=reference["movement_types"],
        operator=operator,
        approver=approver,
    )
    movement_types = _ensure_default_movement_types(db)
    inventory_quants = _create_minimal_inventory_for_masters(
        db,
        plant=plant,
        warehouse=hierarchy["warehouse"],
        storage_location=hierarchy["storage_location"],
        storage_types=hierarchy["storage_types"],
        bins=hierarchy["bins"],
        materials=reference["materials"],
        batches=reference["batches"],
        supplier=reference["supplier"],
    )
    masters = _create_warehouse_master_demo_data(
        db,
        plant=plant,
        warehouse=hierarchy["warehouse"],
        materials=reference["materials"],
    )

    db.commit()

    material_codes = [spec[0] for spec in MINIMAL_MATERIAL_SPECS]
    goods_receipt_nos = [spec[0] for spec in MINIMAL_GOODS_RECEIPT_SPECS]

    return {
        "plants_created_or_reused": 1,
        "warehouses": 1,
        "storage_locations": 1,
        "storage_types": len(hierarchy["storage_types"]),
        "bins": len(hierarchy["bins"]),
        "materials": len(reference["materials"]),
        "batches": len(reference["batches"]),
        "suppliers": 1,
        "purchase_orders": 0,
        "movement_types": len(reference["movement_types"]) + len(movement_types),
        "storage_units": 0,
        "inventory_quants": len(inventory_quants),
        "inventory_transactions": 0,
        "warehouse_documents": len(goods_receipts["documents"]),
        "warehouse_document_items": len(goods_receipts["document_items"]),
        "warehouse_tasks": 0,
        "warehouse_task_scans": 0,
        "warehouse_labels": len(goods_receipts["labels"]),
        "physical_inventory_documents": 0,
        "physical_inventory_items": 0,
        "warehouse_orders": 2,
        "warehouse_reservations": 2,
        "references": {
            "plant_code": plant.code,
            "warehouse_code": hierarchy["warehouse"].warehouse_code,
            "goods_receipts": goods_receipt_nos,
            "material_codes": material_codes,
            "issue_order_number": DEMO_ISSUE_ORDER_NUMBER,
            "return_order_number": DEMO_RETURN_ORDER_NUMBER,
            "issue_reservation_number": DEMO_ISSUE_RESERVATION_NUMBER,
            "return_reservation_number": DEMO_RETURN_RESERVATION_NUMBER,
            "issue_bins": {
                "WMSD-MAT-001": ["WMSD-GR-01", "WMSD-RACK-01"],
                "WMSD-MAT-002": ["WMSD-PICK-01", "WMSD-PICK-02"],
                "WMSD-MAT-003": ["WMSD-RACK-02"],
            },
            "return_bin": "WMSD-RET-01",
            "notes": [
                "Users and roles are not modified by this seed.",
                "Materials, posted goods receipts, warehouse stock, and demo masters are created.",
                "Use Issue Against Order/Reservation and Return Against Order/Reservation menus to test scan flows.",
            ],
        },
    }


def seed_empty_bins_only(db: Session) -> dict[str, object]:
    """Add demo bins without purging existing warehouse data."""
    plant = _get_or_create_plant(db, LOCAL_PLANT_CODE, "Takeda")

    warehouse = db.scalar(select(Warehouse).where(Warehouse.warehouse_code == "WMSD-WH1"))
    if warehouse is None:
        hierarchy = _create_minimal_hierarchy(db, plant)
        db.commit()
        return {
            "created_bins": list(hierarchy["bins"].keys()),
            "skipped_bins": [],
            "warehouse_code": hierarchy["warehouse"].warehouse_code,
            "note": "Created warehouse hierarchy with all demo bins.",
        }

    storage_location = db.scalar(
        select(StorageLocation).where(
            StorageLocation.warehouse_id == warehouse.id,
            StorageLocation.storage_location_code == "WMSD-SL1",
        )
    )
    if storage_location is None:
        storage_location = StorageLocation(
            storage_location_code="WMSD-SL1",
            storage_location_name="Demo Storage Location",
            description="Primary storage location for warehouse demo",
            warehouse_id=warehouse.id,
            is_active=True,
        )
        db.add(storage_location)
        db.flush()

    created: list[str] = []
    skipped: list[str] = []

    for bin_code, bin_name, storage_type_code, storage_type_name in MINIMAL_EMPTY_BIN_SPECS:
        existing = db.scalar(select(Bin).where(Bin.bin_code == bin_code))
        if existing is not None:
            skipped.append(bin_code)
            continue

        storage_type = db.scalar(
            select(StorageType).where(StorageType.storage_type_code == storage_type_code)
        )
        if storage_type is None:
            storage_type = StorageType(
                storage_type_code=storage_type_code,
                storage_type_name=storage_type_name,
                description=f"{storage_type_name} for warehouse demo",
                storage_location_id=storage_location.id,
                is_active=True,
            )
            db.add(storage_type)
            db.flush()

        row = Bin(
            bin_code=bin_code,
            bin_name=bin_name,
            description=f"{bin_name} for warehouse demo",
            storage_type_id=storage_type.id,
            is_active=True,
        )
        db.add(row)
        db.flush()
        created.append(bin_code)

    db.commit()
    return {
        "created_bins": created,
        "skipped_bins": skipped,
        "warehouse_code": warehouse.warehouse_code,
    }


def _seed_warehouse_demo_legacy(db: Session) -> dict[str, object]:
    _purge_seed_data(db)

    plant = _get_or_create_plant(db, LOCAL_PLANT_CODE, "Takeda")
    remote_plant = _get_or_create_plant(db, REMOTE_PLANT_CODE, "Warehouse Demo Remote Plant")

    operator = _first_user(db, "operator@demo.com")
    approver = _first_user(db, "plantmgr@demo.com", "approver@demo.com", "operator@demo.com")

    hierarchy = _create_warehouse_hierarchy(db, plant)
    remote_hierarchy = _create_remote_demo_hierarchy(db, remote_plant)
    reference = _create_reference_data(
        db,
        warehouse=hierarchy["warehouse"],
        bins=hierarchy["bins"],
    )
    purchase_orders = _create_purchase_orders(
        db,
        plant=plant,
        warehouse=hierarchy["warehouse"],
        supplier=reference["supplier"],
        materials=reference["materials"],
    )
    quants = _create_inventory(
        db,
        plant=plant,
        warehouse=hierarchy["warehouse"],
        storage_location=hierarchy["storage_location"],
        storage_types=hierarchy["storage_types"],
        bins=hierarchy["bins"],
        materials=reference["materials"],
        batches=reference["batches"],
        supplier=reference["supplier"],
        storage_units=reference["storage_units"],
    )
    documents_and_tasks = _create_documents_and_tasks(
        db,
        plant=plant,
        remote_plant=remote_plant,
        warehouse=hierarchy["warehouse"],
        supplier=reference["supplier"],
        bins=hierarchy["bins"],
        materials=reference["materials"],
        batches=reference["batches"],
        movement_types=reference["movement_types"],
        storage_units=reference["storage_units"],
        operator=operator,
        approver=approver,
    )
    transactions = _create_transactions(
        db,
        plant=plant,
        warehouse=hierarchy["warehouse"],
        bins=hierarchy["bins"],
        materials=reference["materials"],
        batches=reference["batches"],
        movement_types=reference["movement_types"],
        storage_units=reference["storage_units"],
        documents=documents_and_tasks["documents"],
        operator=operator,
    )
    pi_document, pi_items = _create_physical_inventory(
        db,
        plant=plant,
        warehouse=hierarchy["warehouse"],
        bins=hierarchy["bins"],
        materials=reference["materials"],
        batches=reference["batches"],
        storage_units=reference["storage_units"],
        operator=operator,
        approver=approver,
    )

    db.commit()

    return {
        "plants_created_or_reused": 2,
        "warehouses": 2,
        "storage_locations": 3,
        "storage_types": len(hierarchy["storage_types"]) + len(remote_hierarchy["storage_types"]),
        "bins": len(hierarchy["bins"]) + len(remote_hierarchy["bins"]),
        "materials": len(reference["materials"]),
        "batches": len(reference["batches"]),
        "suppliers": 1,
        "purchase_orders": len(purchase_orders),
        "movement_types": len(reference["movement_types"]),
        "storage_units": len(reference["storage_units"]),
        "inventory_quants": len(quants),
        "inventory_transactions": len(transactions),
        "warehouse_documents": len(documents_and_tasks["documents"]),
        "warehouse_document_items": len(documents_and_tasks["document_items"]),
        "warehouse_tasks": len(documents_and_tasks["tasks"]),
        "warehouse_task_scans": 2,
        "warehouse_labels": len(documents_and_tasks["labels"]),
        "physical_inventory_documents": 1,
        "physical_inventory_items": len(pi_items),
        "pi_document_id": str(pi_document.id),
        "references": {
            "plant_code": plant.code,
            "warehouse_code": hierarchy["warehouse"].warehouse_code,
            "remote_plant_code": remote_plant.code,
            "remote_warehouse_code": remote_hierarchy["warehouse"].warehouse_code,
            "goods_receipts": [
                "WMSD-GR-0001",
                "WMSD-GR-0002",
                "WMSD-GR-0003",
                "WMSD-GR-0004",
                "WMSD-GR-0005",
                "WMSD-GR-0006",
                "WMSD-GR-0007",
                "WMSD-GR-0008",
                "WMSD-GR-0009",
                "WMSD-GR-0010",
                "WMSD-GR-0011",
                "WMSD-GR-0012",
            ],
            "purchase_orders": [
                "PO-WMSD-0001",
                "PO-WMSD-0002",
                "PO-WMSD-0003",
                "PO-WMSD-0004",
                "PO-WMSD-0005",
                "PO-WMSD-0006",
                "PO-WMSD-0007",
                "PO-WMSD-0008",
                "PO-WMSD-0009",
                "PO-WMSD-0010",
                "PO-WMSD-0011",
                "PO-WMSD-0012",
            ],
            "label_numbers": ["WMSD-LBL-0001", "WMSD-LBL-0002"],
            "putaway_task_nos": ["WMSD-TASK-PUT-0001", "WMSD-TASK-PUT-0002"],
            "issue_document_nos": ["WMSD-ISS-0001", "WMSD-ISR-0001"],
            "return_document_nos": ["WMSD-RET-0001", "WMSD-RSR-0001", "WMSD-SRET-0001"],
            "transfer_document_nos": ["WMSD-BTR-0001", "WMSD-PTR-0001"],
            "physical_inventory_no": "WMSD-PI-0001",
            "material_codes": [
                "WMSD-MAT-001",
                "WMSD-MAT-002",
                "WMSD-MAT-003",
                "WMSD-MAT-004",
                "WMSD-MAT-005",
                "WMSD-MAT-006",
                "WMSD-MAT-007",
                "WMSD-MAT-008",
                "WMSD-MAT-009",
                "WMSD-MAT-010",
                "WMSD-MAT-011",
                "WMSD-MAT-012",
            ],
            "source_bins": {
                "goods_receipt": "WMSD-GR-01",
                "bin_transfer": "WMSD-RACK-02",
                "issue_order": "WMSD-PICK-01",
                "issue_reservation": "WMSD-RACK-01",
            },
            "target_bins": {
                "putaway_options": ["WMSD-RACK-03", "WMSD-PICK-02", "WMSD-RET-01"],
                "bin_transfer": "WMSD-RACK-03",
                "remote_transfer_stage": "WMSD-STG2-01",
            },
        },
    }


def main() -> int:
    parser = argparse.ArgumentParser(description="Seed warehouse demo data into the local database.")
    parser.add_argument(
        "--reset-only",
        action="store_true",
        help="Delete existing WMSD-* warehouse demo rows and exit without reseeding.",
    )
    parser.add_argument(
        "--empty-bins-only",
        action="store_true",
        help="Add demo empty bins to WMSD-WH1 without purging existing data.",
    )
    parser.add_argument(
        "--masters-only",
        action="store_true",
        help="Add demo inventory and warehouse order/reservation masters without purging existing data.",
    )
    parser.add_argument(
        "--label-print-grs-only",
        action="store_true",
        help="Add WMSD-GR-0006..0009 demo goods receipts for label-print testing without purging data.",
    )
    args = parser.parse_args()

    db = SessionLocal()
    try:
        if args.reset_only:
            counts = _purge_seed_data(db)
            print("Removed existing warehouse demo data:")
            for key, value in counts.items():
                print(f"  {key}: {value}")
            return 0

        if args.empty_bins_only:
            summary = seed_empty_bins_only(db)
            print("Empty bins seeded successfully:")
            for key, value in summary.items():
                print(f"  {key}: {value}")
            return 0

        if args.masters_only:
            summary = seed_warehouse_masters_only(db)
            print("Warehouse master demo data seeded successfully:")
            for key, value in summary.items():
                print(f"  {key}: {value}")
            return 0

        if args.label_print_grs_only:
            summary = seed_label_print_grs_only(db)
            print("Label print demo goods receipts seeded successfully:")
            for key, value in summary.items():
                print(f"  {key}: {value}")
            return 0

        summary = seed_warehouse_demo(db)
        print("Warehouse demo data seeded successfully:")
        for key, value in summary.items():
            print(f"  {key}: {value}")
        return 0
    finally:
        db.close()


if __name__ == "__main__":
    raise SystemExit(main())
