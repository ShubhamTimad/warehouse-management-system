from __future__ import annotations

import uuid
from datetime import datetime, timezone
from decimal import Decimal
from typing import TYPE_CHECKING

from sqlalchemy import func, select
from sqlalchemy.orm import selectinload

from modules.errors import NotFoundError
from modules.platform.bin.model import Bin
from modules.platform.org_units.model import OrgUnit
from modules.platform.storage_location.model import StorageLocation
from modules.platform.warehouse.model import Warehouse
from modules.warehouse.model import (
    MovementType,
    QualityInspection,
    Supplier,
    WarehouseDocument,
    WarehouseDocumentItem,
    WarehouseLabel,
)
from modules.warehouse.schema import (
    QualityInspectionBatchSubmitRequest,
    QualityInspectionRecordPublic,
    QualityInspectionSubmitRequest,
    SupplierReturnItemCreateRequest,
    SupplierReturnCreateRequest,
)

if TYPE_CHECKING:
    from modules.warehouse.service import WarehouseOpsService


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


def _get_or_create_qa_bin(service: WarehouseOpsService, warehouse_id: uuid.UUID, plant_id: int) -> Bin:
    """Finds or creates a dedicated QA-REJECT / Quarantine bin for the warehouse."""
    qa_bin = service._db.scalar(
        select(Bin)
        .join(StorageLocation, StorageLocation.id == Bin.storage_location_id)
        .where(
            StorageLocation.warehouse_id == warehouse_id,
            Bin.bin_code.in_(("QA-REJECT", "QUARANTINE", "REJECT", "BLOCKED")),
        )
    )
    if qa_bin is not None:
        return qa_bin

    # Find the default storage location for this warehouse
    storage_loc = service._db.scalar(
        select(StorageLocation).where(StorageLocation.warehouse_id == warehouse_id)
    )
    if storage_loc is None:
        # Auto-create default Quarantine / Quality Assurance SLoc for this warehouse
        storage_loc = StorageLocation(
            warehouse_id=warehouse_id,
            storage_location_code="SL-QA",
            storage_location_name="Quality Assurance SLoc",
            description="Auto-generated storage location for quality assurance",
            is_active=True,
        )
        service._db.add(storage_loc)
        service._db.flush()

    # Check if a bin with code 'QA-REJECT' already exists globally
    existing_global = service._db.scalar(
        select(Bin).where(Bin.bin_code == "QA-REJECT")
    )
    wh = service._db.get(Warehouse, warehouse_id)
    wh_code = wh.warehouse_code if wh else ""
    target_bin_code = "QA-REJECT" if existing_global is None else f"QA-REJECT-{wh_code}".upper()

    existing_loc_bin = service._db.scalar(
        select(Bin).where(
            Bin.storage_location_id == storage_loc.id,
            Bin.bin_code == target_bin_code,
        )
    )
    if existing_loc_bin is not None:
        return existing_loc_bin

    qa_bin = Bin(
        storage_location_id=storage_loc.id,
        bin_code=target_bin_code,
        bin_name="Quarantine / Quality Reject Bin",
        description="Auto-generated bin for QA rejections",
        is_active=True,
    )
    service._db.add(qa_bin)
    service._db.flush()
    return qa_bin


def serialize_quality_inspection(
    service: WarehouseOpsService,
    record: QualityInspection,
) -> QualityInspectionRecordPublic:
    doc = record.document
    doc_item = record.document_item
    mat = record.material
    supp = record.supplier
    plant = record.plant
    wh = record.warehouse
    batch = record.batch
    rej_bin = record.rejection_bin
    if rej_bin is None and record.rejection_bin_id is not None:
        rej_bin = service._db.get(Bin, record.rejection_bin_id)
    sret_doc = record.supplier_return_document
    if sret_doc is None and record.supplier_return_document_id is not None:
        sret_doc = service._db.get(WarehouseDocument, record.supplier_return_document_id)
    inspector = record.inspected_by

    po_no = None
    ref_no = None
    if doc is not None:
        if doc.meta_json and isinstance(doc.meta_json, dict):
            po_no = doc.meta_json.get("po_no")
            ref_no = doc.meta_json.get("reference_no")
        if not ref_no:
            ref_no = doc.external_reference_no

    return QualityInspectionRecordPublic(
        id=record.id,
        inspection_no=record.inspection_no,
        document_id=record.document_id,
        document_no=doc.document_no if doc else "",
        document_item_id=record.document_item_id,
        line_no=doc_item.line_no if doc_item else 10,
        plant_id=record.plant_id,
        plant_code=plant.code if plant else None,
        warehouse_id=record.warehouse_id,
        warehouse_code=wh.warehouse_code if wh else None,
        supplier_id=record.supplier_id,
        supplier_code=supp.supplier_code if supp else None,
        supplier_name=supp.supplier_name if supp else None,
        po_no=po_no,
        reference_no=ref_no,
        material_id=record.material_id,
        material_code=mat.material_code if mat else "",
        material_name=mat.material_name if mat else "",
        batch_id=record.batch_id,
        batch_code=batch.batch_code if batch else None,
        received_qty=record.received_qty,
        accepted_qty=record.accepted_qty,
        rejected_qty=record.rejected_qty,
        uom=record.uom,
        status=record.status,
        rejection_reason=record.rejection_reason,
        rejection_bin_id=record.rejection_bin_id,
        rejection_bin_code=rej_bin.bin_code if rej_bin else None,
        supplier_return_document_id=record.supplier_return_document_id,
        supplier_return_document_no=sret_doc.document_no if sret_doc else None,
        inspected_by_user_id=record.inspected_by_user_id,
        inspected_by_name=inspector.full_name or inspector.username if inspector else None,
        inspected_at=record.inspected_at,
        remarks=record.remarks,
        meta_json=record.meta_json,
        created_at=record.created_at,
        updated_at=record.updated_at,
    )


def get_or_generate_gr_inspection_no(
    service: WarehouseOpsService,
    document_id: uuid.UUID,
    *,
    cache: dict[uuid.UUID, str] | None = None,
) -> str:
    """Returns the single shared QI inspection_no for a Goods Receipt, generating one if none exists yet."""
    if cache is not None and document_id in cache:
        return cache[document_id]

    existing = service._db.scalar(
        select(QualityInspection.inspection_no)
        .where(QualityInspection.document_id == document_id)
        .order_by(QualityInspection.created_at.asc(), QualityInspection.inspection_no.asc())
    )
    inspection_no = existing or service._generate_number("QI")
    if cache is not None:
        cache[document_id] = inspection_no
    return inspection_no


def _sync_missing_quality_inspections(service: WarehouseOpsService) -> None:
    """Ensures all GOODS_RECEIPT items for QI-enabled warehouses have a corresponding QualityInspection record."""
    try:
        printed_item_ids = (
            select(WarehouseLabel.document_item_id)
            .where(
                WarehouseLabel.document_item_id.is_not(None),
                WarehouseLabel.status == "ACTIVE",
            )
            .distinct()
        )
        missing_items = list(
            service._db.scalars(
                select(WarehouseDocumentItem)
                .join(WarehouseDocument, WarehouseDocument.id == WarehouseDocumentItem.document_id)
                .join(Warehouse, Warehouse.id == WarehouseDocument.warehouse_id)
                .outerjoin(QualityInspection, QualityInspection.document_item_id == WarehouseDocumentItem.id)
                .options(selectinload(WarehouseDocumentItem.document))
                .where(
                    WarehouseDocument.document_type == "GOODS_RECEIPT",
                    Warehouse.is_quality_inspection_enabled.is_(True),
                    QualityInspection.id.is_(None),
                    WarehouseDocumentItem.id.not_in(printed_item_ids),
                )
            ).all()
        )
        if not missing_items:
            return

        inspection_no_cache: dict[uuid.UUID, str] = {}
        for item in missing_items:
            document = item.document
            if document is None or item.material_id is None:
                continue
            service._db.add(
                QualityInspection(
                    inspection_no=get_or_generate_gr_inspection_no(
                        service,
                        item.document_id,
                        cache=inspection_no_cache,
                    ),
                    document_id=item.document_id,
                    document_item_id=item.id,
                    plant_id=document.plant_id,
                    warehouse_id=document.warehouse_id,
                    supplier_id=document.supplier_id,
                    material_id=item.material_id,
                    batch_id=item.batch_id,
                    received_qty=item.quantity,
                    accepted_qty=Decimal("0"),
                    rejected_qty=Decimal("0"),
                    uom=item.uom or "EA",
                    status="PENDING",
                )
            )
        service._db.commit()
    except Exception:
        service._db.rollback()


def list_quality_inspections(
    service: WarehouseOpsService,
    *,
    status_filter: str | None = None,
    plant_id: int | None = None,
    warehouse_id: uuid.UUID | None = None,
    warehouse_code: str | None = None,
    document_no: str | None = None,
    material_code: str | None = None,
    offset: int = 0,
    limit: int = 200,
) -> list[QualityInspectionRecordPublic]:
    _sync_missing_quality_inspections(service)

    printed_item_ids = (
        select(WarehouseLabel.document_item_id)
        .where(
            WarehouseLabel.document_item_id.is_not(None),
            WarehouseLabel.status == "ACTIVE",
        )
        .distinct()
    )

    stmt = (
        select(QualityInspection)
        .join(Warehouse, Warehouse.id == QualityInspection.warehouse_id)
        .options(
            selectinload(QualityInspection.document),
            selectinload(QualityInspection.document_item),
            selectinload(QualityInspection.plant),
            selectinload(QualityInspection.warehouse),
            selectinload(QualityInspection.supplier),
            selectinload(QualityInspection.material),
            selectinload(QualityInspection.batch),
            selectinload(QualityInspection.rejection_bin),
            selectinload(QualityInspection.supplier_return_document),
            selectinload(QualityInspection.inspected_by),
        )
        .where(
            Warehouse.is_quality_inspection_enabled.is_(True),
            QualityInspection.document_item_id.not_in(printed_item_ids),
        )
        .order_by(QualityInspection.created_at.desc(), QualityInspection.inspection_no.desc())
        .offset(offset)
        .limit(limit)
    )

    if status_filter:
        normalized_status = status_filter.strip().upper()
        if normalized_status == "PENDING":
            stmt = stmt.where(QualityInspection.status == "PENDING")
        elif normalized_status == "COMPLETED":
            stmt = stmt.where(QualityInspection.status.in_(("ACCEPTED", "REJECTED", "PARTIAL_ACCEPTED")))
        elif normalized_status:
            stmt = stmt.where(QualityInspection.status == normalized_status)

    if plant_id:
        stmt = stmt.where(QualityInspection.plant_id == plant_id)
    if warehouse_id:
        stmt = stmt.where(QualityInspection.warehouse_id == warehouse_id)
    if warehouse_code and warehouse_code.strip():
        clean_wh = warehouse_code.strip().upper()
        stmt = stmt.where(func.upper(Warehouse.warehouse_code) == clean_wh)

    records = list(service._db.scalars(stmt).all())

    # In-memory post filtering for document_no and material_code if provided
    filtered = []
    for rec in records:
        if document_no and rec.document and document_no.lower() not in rec.document.document_no.lower():
            continue
        if material_code and rec.material and material_code.lower() not in rec.material.material_code.lower():
            continue
        filtered.append(serialize_quality_inspection(service, rec))

    return filtered


def get_quality_inspection(
    service: WarehouseOpsService,
    inspection_id: uuid.UUID,
) -> QualityInspectionRecordPublic:
    stmt = (
        select(QualityInspection)
        .options(
            selectinload(QualityInspection.document),
            selectinload(QualityInspection.document_item),
            selectinload(QualityInspection.plant),
            selectinload(QualityInspection.warehouse),
            selectinload(QualityInspection.supplier),
            selectinload(QualityInspection.material),
            selectinload(QualityInspection.batch),
            selectinload(QualityInspection.rejection_bin),
            selectinload(QualityInspection.supplier_return_document),
            selectinload(QualityInspection.inspected_by),
        )
        .where(QualityInspection.id == inspection_id)
    )
    record = service._db.scalar(stmt)
    if record is None:
        raise NotFoundError(f"Quality inspection {inspection_id} not found.")
    return serialize_quality_inspection(service, record)


def _load_inspection_with_relations(
    service: WarehouseOpsService,
    inspection_id: uuid.UUID,
) -> QualityInspection | None:
    stmt = (
        select(QualityInspection)
        .options(
            selectinload(QualityInspection.document),
            selectinload(QualityInspection.document_item),
            selectinload(QualityInspection.plant),
            selectinload(QualityInspection.warehouse),
            selectinload(QualityInspection.supplier),
            selectinload(QualityInspection.material),
            selectinload(QualityInspection.batch),
            selectinload(QualityInspection.rejection_bin),
            selectinload(QualityInspection.supplier_return_document),
            selectinload(QualityInspection.inspected_by),
        )
        .where(QualityInspection.id == inspection_id)
    )
    return service._db.scalar(stmt)


def _apply_inspection_decision(
    service: WarehouseOpsService,
    inspection: QualityInspection,
    *,
    accepted_qty: Decimal,
    rejected_qty: Decimal,
    rejection_reason: str | None,
    rejection_bin_code: str | None,
    remarks: str | None,
    checklist: list[dict] | None,
    certificate_of_analysis: bool,
    actor_user_id: int,
) -> tuple[Decimal, Bin | None]:
    """Validate and apply accepted/rejected quantities to one QualityInspection row."""
    from modules.warehouse.service import InvalidWarehouseOperationError

    if inspection.status != "PENDING":
        raise InvalidWarehouseOperationError(
            f"Quality inspection {inspection.inspection_no} is already processed with status {inspection.status}."
        )

    received_qty = Decimal(str(inspection.received_qty))
    if accepted_qty < 0 or rejected_qty < 0:
        raise InvalidWarehouseOperationError("Accepted and Rejected quantities must be greater than or equal to 0.")

    if (accepted_qty + rejected_qty) != received_qty:
        raise InvalidWarehouseOperationError(
            f"Sum of accepted ({accepted_qty}) and rejected ({rejected_qty}) quantities must equal received quantity ({received_qty})."
        )

    if rejected_qty > 0 and not (rejection_reason and rejection_reason.strip()):
        raise InvalidWarehouseOperationError("Rejection reason is required when rejected quantity is greater than 0.")

    if rejected_qty == 0:
        new_status = "ACCEPTED"
    elif accepted_qty == 0:
        new_status = "REJECTED"
    else:
        new_status = "PARTIAL_ACCEPTED"

    inspection.accepted_qty = accepted_qty
    inspection.rejected_qty = rejected_qty
    inspection.status = new_status
    inspection.rejection_reason = rejection_reason.strip() if rejection_reason else None
    inspection.remarks = remarks
    inspection.inspected_by_user_id = actor_user_id
    inspection.inspected_at = _utcnow()
    inspection.meta_json = {
        "checklist": checklist,
        "certificate_of_analysis": certificate_of_analysis,
    }

    rej_bin: Bin | None = None
    if rejected_qty > 0:
        requested_code = (rejection_bin_code or "").strip().upper()
        if requested_code and requested_code not in ("QA-REJECT", "QUARANTINE", "REJECT", "BLOCKED"):
            try:
                rej_bin = service._get_bin_by_code(rejection_bin_code)
            except Exception:
                rej_bin = _get_or_create_qa_bin(service, inspection.warehouse_id, inspection.plant_id)
        else:
            rej_bin = _get_or_create_qa_bin(service, inspection.warehouse_id, inspection.plant_id)
        inspection.rejection_bin_id = rej_bin.id

    if inspection.document_item:
        inspection.document_item.open_quantity = accepted_qty
        if inspection.document_item.meta_json is None:
            inspection.document_item.meta_json = {}
        inspection.document_item.meta_json["quality_inspection_id"] = str(inspection.id)
        inspection.document_item.meta_json["quality_status"] = new_status
        inspection.document_item.meta_json["accepted_qty"] = str(accepted_qty)
        inspection.document_item.meta_json["rejected_qty"] = str(rejected_qty)

    return rejected_qty, rej_bin


def _find_open_supplier_return_for_gr(
    service: WarehouseOpsService,
    *,
    document_id: uuid.UUID,
    gr_no: str | None,
    warehouse_id: uuid.UUID,
    supplier_id: uuid.UUID,
) -> WarehouseDocument | None:
    """Finds an existing OPEN SUPPLIER_RETURN document for the given Goods Receipt."""
    linked_doc = service._db.scalar(
        select(WarehouseDocument)
        .join(
            QualityInspection,
            QualityInspection.supplier_return_document_id == WarehouseDocument.id,
        )
        .options(selectinload(WarehouseDocument.items))
        .where(
            QualityInspection.document_id == document_id,
            WarehouseDocument.document_type == "SUPPLIER_RETURN",
            WarehouseDocument.status == "OPEN",
        )
        .order_by(WarehouseDocument.created_at.asc(), WarehouseDocument.document_no.asc())
    )
    if linked_doc is not None:
        return linked_doc

    if gr_no:
        return service._db.scalar(
            select(WarehouseDocument)
            .options(selectinload(WarehouseDocument.items))
            .where(
                WarehouseDocument.document_type == "SUPPLIER_RETURN",
                WarehouseDocument.status == "OPEN",
                WarehouseDocument.warehouse_id == warehouse_id,
                WarehouseDocument.supplier_id == supplier_id,
                WarehouseDocument.external_reference_no == f"RET-GR-{gr_no}",
            )
            .order_by(WarehouseDocument.created_at.asc(), WarehouseDocument.document_no.asc())
        )
    return None


def _build_sret_remarks(
    gr_no: str,
    qis: list[QualityInspection],
) -> str:
    reasons_summary = "; ".join(
        dict.fromkeys(
            (insp.rejection_reason or "Quality Rejection").strip()
            for insp in qis
        )
    )
    if len(qis) == 1:
        qi_label = qis[0].inspection_no
    else:
        qi_label = f"GR {gr_no} ({len(qis)} items)"
    return f"Auto-generated from {qi_label} rejection: {reasons_summary}"


def _create_consolidated_supplier_return(
    service: WarehouseOpsService,
    *,
    rejected_entries: list[tuple[QualityInspection, Decimal, Bin]],
    actor_user_id: int,
) -> None:
    """Creates or appends to a single OPEN SUPPLIER_RETURN document covering all rejected materials of a GR."""
    from modules.warehouse.services.returns import (
        _validate_return_movement,
        create_supplier_return_document,
    )

    if not rejected_entries:
        return
    lead = rejected_entries[0][0]
    if not lead.supplier_id:
        return

    supplier = lead.supplier or service._db.scalar(select(Supplier).where(Supplier.id == lead.supplier_id))
    plant = lead.plant or service._db.scalar(select(OrgUnit).where(OrgUnit.id == lead.plant_id))
    warehouse = lead.warehouse or service._db.scalar(select(Warehouse).where(Warehouse.id == lead.warehouse_id))
    if not (supplier and plant and warehouse):
        return

    gr_no = lead.document.document_no if lead.document else lead.inspection_no
    existing_sret = _find_open_supplier_return_for_gr(
        service,
        document_id=lead.document_id,
        gr_no=lead.document.document_no if lead.document else None,
        warehouse_id=warehouse.id,
        supplier_id=supplier.id,
    )

    if existing_sret is not None:
        try:
            movement_type = _validate_return_movement(
                service,
                "WMSD-122",
                operation_name="supplier return creation",
            )
            max_line_no = max(
                (int(item.line_no or 0) for item in (existing_sret.items or [])),
                default=0,
            )
            next_line_no = max_line_no + 10
            for insp, rej_qty, rej_bin in rejected_entries:
                if insp.material is None:
                    continue
                service._db.add(
                    WarehouseDocumentItem(
                        document_id=existing_sret.id,
                        line_no=next_line_no,
                        material_id=insp.material_id,
                        batch_id=insp.batch_id,
                        storage_unit_id=None,
                        from_bin_id=rej_bin.id,
                        to_bin_id=None,
                        from_plant_id=plant.id,
                        to_plant_id=None,
                        quantity=rej_qty,
                        open_quantity=rej_qty,
                        processed_quantity=Decimal("0"),
                        uom=insp.uom,
                        movement_type_id=movement_type.id,
                        external_item_ref=str(next_line_no),
                        item_text=f"Rejected in QI {insp.inspection_no}: {insp.rejection_reason or ''}",
                        status="OPEN",
                        meta_json={"created_via": "quality_inspection_consolidated"},
                    )
                )
                insp.supplier_return_document_id = existing_sret.id
                next_line_no += 10

            service._db.flush()
            all_linked_qis = list(
                service._db.scalars(
                    select(QualityInspection)
                    .where(QualityInspection.supplier_return_document_id == existing_sret.id)
                    .order_by(QualityInspection.inspection_no.asc())
                ).all()
            )
            if all_linked_qis:
                existing_sret.remarks = _build_sret_remarks(gr_no, all_linked_qis)
        except Exception as exc:
            print(f"WARN: Failed to append to supplier return {existing_sret.document_no}: {exc}")
        return

    sret_items: list[SupplierReturnItemCreateRequest] = []
    for insp, rej_qty, rej_bin in rejected_entries:
        if insp.material is None:
            continue
        sret_items.append(
            SupplierReturnItemCreateRequest(
                material_code=insp.material.material_code,
                batch_code=insp.batch.batch_code if insp.batch else None,
                su_no=None,
                from_bin_code=rej_bin.bin_code,
                quantity=rej_qty,
                uom=insp.uom,
                item_text=f"Rejected in QI {insp.inspection_no}: {insp.rejection_reason or ''}",
            )
        )

    if not sret_items:
        return

    qi_label = (
        lead.inspection_no
        if len(rejected_entries) == 1
        else f"GR {gr_no} ({len(rejected_entries)} items)"
    )
    sret_payload = SupplierReturnCreateRequest(
        document_no=service._generate_number("SRET"),
        plant_code=plant.code,
        warehouse_code=warehouse.warehouse_code,
        supplier_code=supplier.supplier_code,
        movement_code="WMSD-122",
        external_reference_no=f"RET-GR-{lead.document.document_no}" if lead.document else None,
        remarks=_build_sret_remarks(gr_no, [insp for insp, _, _ in rejected_entries]),
        items=sret_items,
    )
    try:
        sret_doc = create_supplier_return_document(
            service,
            sret_payload,
            actor_user_id=actor_user_id,
        )
        for insp, _, _ in rejected_entries:
            insp.supplier_return_document_id = sret_doc.id
    except Exception as exc:
        print(f"WARN: Failed to auto-create supplier return for {qi_label}: {exc}")


def consolidate_open_supplier_returns_by_gr(service: WarehouseOpsService) -> int:
    """Merge duplicate OPEN SUPPLIER_RETURN documents belonging to the same GR into one return order."""
    rows = list(
        service._db.scalars(
            select(QualityInspection)
            .options(
                selectinload(QualityInspection.document),
                selectinload(QualityInspection.supplier_return_document).selectinload(WarehouseDocument.items),
            )
            .where(QualityInspection.supplier_return_document_id.is_not(None))
            .order_by(QualityInspection.created_at.asc(), QualityInspection.inspection_no.asc())
        ).all()
    )

    by_gr: dict[uuid.UUID, list[QualityInspection]] = {}
    for qi in rows:
        doc = qi.supplier_return_document
        if doc is None or doc.document_type != "SUPPLIER_RETURN" or doc.status != "OPEN":
            continue
        if any(Decimal(str(it.processed_quantity or 0)) > 0 for it in (doc.items or [])):
            continue
        by_gr.setdefault(qi.document_id, []).append(qi)

    merged_docs = 0
    for _gr_id, group_qis in by_gr.items():
        docs_by_id: dict[uuid.UUID, WarehouseDocument] = {}
        for qi in group_qis:
            if qi.supplier_return_document is not None:
                docs_by_id[qi.supplier_return_document.id] = qi.supplier_return_document
        if len(docs_by_id) <= 1:
            continue

        ordered_docs = sorted(
            docs_by_id.values(),
            key=lambda d: (d.created_at or _utcnow(), d.document_no or ""),
        )
        primary_doc = ordered_docs[0]
        duplicate_docs = ordered_docs[1:]

        # Preserve existing primary items first, then append duplicate items with non-colliding line_no values.
        existing_primary = sorted(
            list(primary_doc.items or []),
            key=lambda it: (it.line_no or 0, it.created_at or _utcnow()),
        )
        next_line_no = max((int(it.line_no or 0) for it in existing_primary), default=0) + 10
        for dup in duplicate_docs:
            dup_items = sorted(
                list(dup.items or []),
                key=lambda it: (it.line_no or 0, it.created_at or _utcnow()),
            )
            for item in dup_items:
                item.line_no = next_line_no
                item.external_item_ref = str(next_line_no)
                item.document = primary_doc
                next_line_no += 10

        for qi in group_qis:
            qi.supplier_return_document_id = primary_doc.id

        gr_no = group_qis[0].document.document_no if group_qis[0].document else primary_doc.document_no
        primary_doc.remarks = _build_sret_remarks(gr_no, group_qis)

        service._db.flush()
        for dup in duplicate_docs:
            service._db.delete(dup)
            merged_docs += 1

    if merged_docs > 0:
        service._db.commit()
    return merged_docs


def submit_quality_inspection(
    service: WarehouseOpsService,
    inspection_id: uuid.UUID,
    payload: QualityInspectionSubmitRequest,
    *,
    actor_user_id: int,
) -> QualityInspectionRecordPublic:
    inspection = _load_inspection_with_relations(service, inspection_id)
    if inspection is None:
        raise NotFoundError(f"Quality inspection {inspection_id} not found.")

    rej_qty, rej_bin = _apply_inspection_decision(
        service,
        inspection,
        accepted_qty=Decimal(str(payload.accepted_qty)),
        rejected_qty=Decimal(str(payload.rejected_qty)),
        rejection_reason=payload.rejection_reason,
        rejection_bin_code=payload.rejection_bin_code,
        remarks=payload.remarks,
        checklist=payload.checklist,
        certificate_of_analysis=payload.certificate_of_analysis,
        actor_user_id=actor_user_id,
    )

    if rej_qty > 0 and rej_bin is not None and payload.auto_create_supplier_return:
        _create_consolidated_supplier_return(
            service,
            rejected_entries=[(inspection, rej_qty, rej_bin)],
            actor_user_id=actor_user_id,
        )

    service._db.flush()
    service._db.commit()

    return get_quality_inspection(service, inspection.id)


def submit_quality_inspection_batch(
    service: WarehouseOpsService,
    payload: QualityInspectionBatchSubmitRequest,
    *,
    actor_user_id: int,
) -> list[QualityInspectionRecordPublic]:
    """Submits inspection decisions for multiple line items of a GR and creates one consolidated Supplier Return."""
    from modules.warehouse.service import InvalidWarehouseOperationError

    inspections: list[QualityInspection] = []
    seen_ids: set[uuid.UUID] = set()
    document_ids: set[uuid.UUID] = set()

    for row in payload.items:
        if row.inspection_id in seen_ids:
            raise InvalidWarehouseOperationError("Duplicate inspection_id in batch submission.")
        seen_ids.add(row.inspection_id)
        insp = _load_inspection_with_relations(service, row.inspection_id)
        if insp is None:
            raise NotFoundError(f"Quality inspection {row.inspection_id} not found.")
        document_ids.add(insp.document_id)
        inspections.append(insp)

    if len(document_ids) > 1:
        raise InvalidWarehouseOperationError(
            "Batch quality inspection items must belong to the same Goods Receipt document."
        )

    rejected_entries: list[tuple[QualityInspection, Decimal, Bin]] = []
    for insp, row in zip(inspections, payload.items, strict=True):
        rej_qty, rej_bin = _apply_inspection_decision(
            service,
            insp,
            accepted_qty=Decimal(str(row.accepted_qty)),
            rejected_qty=Decimal(str(row.rejected_qty)),
            rejection_reason=row.rejection_reason,
            rejection_bin_code=row.rejection_bin_code,
            remarks=payload.remarks,
            checklist=payload.checklist,
            certificate_of_analysis=payload.certificate_of_analysis,
            actor_user_id=actor_user_id,
        )
        if rej_qty > 0 and rej_bin is not None:
            rejected_entries.append((insp, rej_qty, rej_bin))

    service._db.flush()

    if rejected_entries and payload.auto_create_supplier_return:
        _create_consolidated_supplier_return(
            service,
            rejected_entries=rejected_entries,
            actor_user_id=actor_user_id,
        )

    service._db.flush()
    service._db.commit()
    return [get_quality_inspection(service, insp.id) for insp in inspections]
