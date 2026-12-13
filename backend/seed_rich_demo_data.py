"""
Idempotent rich demo data seeder for WMS.
Feeds realistic, interconnected records into all operational sections without
truncating existing master data or existing transactions.
"""
from __future__ import annotations

import sys
import uuid
from datetime import date, datetime, timedelta, timezone
from decimal import Decimal
from pathlib import Path

backend_dir = Path(__file__).resolve().parent
sys.path.insert(0, str(backend_dir))

from sqlalchemy import select
from db.session import SessionLocal
import db.models  # noqa: F401 - register all SQLAlchemy models

from modules.platform.bin.model import Bin
from modules.platform.org_units.model import OrgUnit
from modules.platform.storage_location.model import StorageLocation
from modules.platform.users.model import User
from modules.platform.warehouse.model import Warehouse
from modules.warehouse.model import (
    Material,
    MaterialBatch,
    MovementType,
    PhysicalInventoryDocument,
    PhysicalInventoryItem,
    QualityInspection,
    Supplier,
    WarehouseDocument,
    WarehouseDocumentItem,
    WarehouseLabel,
    WarehouseTask,
)
from modules.warehouse.transfer_order_model import TransferOrder
from modules.warehouse.orders.model import WarehouseOrder, WarehouseOrderItem
from modules.warehouse.reservations.model import WarehouseReservation, WarehouseReservationItem


def seed_rich_demo_data() -> None:
    db = SessionLocal()
    try:
        now = datetime.now(timezone.utc)
        today = date.today()

        plants = db.scalars(select(OrgUnit).order_by(OrgUnit.id.asc())).all()
        warehouses = db.scalars(select(Warehouse).order_by(Warehouse.warehouse_code.asc())).all()
        materials = db.scalars(select(Material).order_by(Material.material_code.asc())).all()
        suppliers = db.scalars(select(Supplier).order_by(Supplier.supplier_code.asc())).all()
        users = db.scalars(select(User).order_by(User.id.asc())).all()
        movement_types = {
            mt.movement_code: mt
            for mt in db.scalars(select(MovementType)).all()
        }

        if not plants or not warehouses or not materials or not users:
            raise RuntimeError("Base master data missing. Run reset_and_seed.py first.")

        actor_id = users[0].id
        wh_bins: dict[uuid.UUID, list[Bin]] = {}
        for wh in warehouses:
            sl_ids = db.scalars(
                select(StorageLocation.id).where(StorageLocation.warehouse_id == wh.id)
            ).all()
            bins = db.scalars(
                select(Bin).where(Bin.storage_location_id.in_(sl_ids)).order_by(Bin.bin_code.asc()).limit(40)
            ).all() if sl_ids else []
            wh_bins[wh.id] = bins

        batches_by_mat: dict[uuid.UUID, list[MaterialBatch]] = {}
        for b in db.scalars(select(MaterialBatch)).all():
            batches_by_mat.setdefault(b.material_id, []).append(b)

        mt_gr = movement_types.get("WMSD-101")
        mt_iss = movement_types.get("WMSD-201")
        mt_ret = movement_types.get("WMSD-122")
        mt_trf = movement_types.get("WMSD-311")
        mt_ptrf = movement_types.get("WMSD-351")

        counts = {
            "gr_docs": 0,
            "putaway_tasks": 0,
            "labels": 0,
            "qi": 0,
            "orders": 0,
            "reservations": 0,
            "issue_return_docs": 0,
            "transfer_docs": 0,
            "transfer_orders": 0,
            "pi_docs": 0,
        }

        # ------------------------------------------------------------------
        # 1. Goods Receipts (GRN) + Items + Putaway Tasks + Labels + QI
        # ------------------------------------------------------------------
        gr_statuses = [
            "OPEN", "OPEN", "OPEN",
            "IN_PROGRESS", "IN_PROGRESS", "IN_PROGRESS",
            "COMPLETED", "COMPLETED", "COMPLETED",
            "CLOSED", "CLOSED", "CLOSED",
        ]
        for idx, gr_status in enumerate(gr_statuses, start=1):
            doc_no = f"GR-2026-{1000 + idx:04d}"
            existing = db.scalar(select(WarehouseDocument).where(WarehouseDocument.document_no == doc_no))
            if existing:
                continue

            wh = warehouses[idx % len(warehouses)]
            bins = wh_bins.get(wh.id) or []
            if len(bins) < 2:
                continue
            sup = suppliers[idx % len(suppliers)] if suppliers else None
            post_dt = today - timedelta(days=(14 - idx))

            doc = WarehouseDocument(
                id=uuid.uuid4(),
                document_no=doc_no,
                document_type="GOODS_RECEIPT",
                status=gr_status,
                plant_id=wh.plant_id,
                warehouse_id=wh.id,
                source_system="MANUAL",
                external_reference_no=f"PO-2026-{500 + idx:04d}",
                posting_date=post_dt,
                document_date=post_dt,
                supplier_id=sup.id if sup else None,
                requested_by_user_id=actor_id,
                remarks=f"Goods receipt batch {idx} for {wh.warehouse_code}",
                meta_json={"seeded": True, "po_reference_no": f"PO-2026-{500 + idx:04d}"},
            )
            db.add(doc)
            db.flush()
            counts["gr_docs"] += 1

            for line_no in (1, 2):
                mat = materials[(idx * 2 + line_no) % len(materials)]
                batch = (batches_by_mat.get(mat.id) or [None])[0]
                qty = Decimal(str(25 * (line_no + (idx % 4))))
                is_done = gr_status in ("COMPLETED", "CLOSED")
                is_prog = gr_status == "IN_PROGRESS" and line_no == 1
                proc_qty = qty if (is_done or is_prog) else Decimal("0")
                open_qty = qty - proc_qty
                item_status = "COMPLETED" if open_qty == 0 else ("IN_PROGRESS" if proc_qty > 0 else "OPEN")
                to_bin = bins[(idx * 2 + line_no) % len(bins)]

                item = WarehouseDocumentItem(
                    id=uuid.uuid4(),
                    document_id=doc.id,
                    line_no=line_no,
                    material_id=mat.id,
                    batch_id=batch.id if batch else None,
                    to_bin_id=to_bin.id,
                    quantity=qty,
                    open_quantity=open_qty,
                    processed_quantity=proc_qty,
                    uom=mat.base_uom or "EA",
                    movement_type_id=mt_gr.id if mt_gr else None,
                    status=item_status,
                    item_text=f"Receipt line {line_no} - {mat.material_name}",
                )
                db.add(item)
                db.flush()

                # Putaway task
                task_no = f"PTW-2026-{idx:03d}-{line_no}"
                if not db.scalar(select(WarehouseTask).where(WarehouseTask.task_no == task_no)):
                    task = WarehouseTask(
                        id=uuid.uuid4(),
                        task_no=task_no,
                        task_type="PUTAWAY",
                        status=item_status,
                        document_id=doc.id,
                        document_item_id=item.id,
                        warehouse_id=wh.id,
                        from_bin_id=bins[0].id,
                        to_bin_id=to_bin.id,
                        material_id=mat.id,
                        batch_id=batch.id if batch else None,
                        planned_qty=qty,
                        confirmed_qty=proc_qty,
                        uom=mat.base_uom or "EA",
                        assigned_to_user_id=actor_id,
                        priority="NORMAL",
                        confirmed_at=now - timedelta(days=max(0, 12 - idx)) if item_status == "COMPLETED" else None,
                        confirmed_by_user_id=actor_id if item_status == "COMPLETED" else None,
                    )
                    db.add(task)
                    counts["putaway_tasks"] += 1

                # Warehouse Label (for Label Print & Label Reprint)
                label_no = f"LBL-2026-{idx:03d}-{line_no}"
                if not db.scalar(select(WarehouseLabel).where(WarehouseLabel.label_no == label_no)):
                    printed = gr_status != "OPEN" or line_no == 1
                    lbl = WarehouseLabel(
                        id=uuid.uuid4(),
                        label_no=label_no,
                        document_id=doc.id,
                        document_item_id=item.id,
                        material_id=mat.id,
                        batch_id=batch.id if batch else None,
                        quantity=qty,
                        uom=mat.base_uom or "EA",
                        print_count=2 if gr_status == "CLOSED" else (1 if printed else 0),
                        last_printed_at=now - timedelta(hours=idx * 3) if printed else None,
                        last_printed_by_user_id=actor_id if printed else None,
                        last_reprint_reason="Damaged barcode label" if gr_status == "CLOSED" else None,
                        status="PRINTED" if printed else "PENDING",
                        current_bin_id=to_bin.id,
                        qr_payload={
                            "label_no": label_no,
                            "material_code": mat.material_code,
                            "document_no": doc_no,
                            "qty": float(qty),
                        },
                    )
                    db.add(lbl)
                    counts["labels"] += 1

                # Quality Inspection
                qi_no = f"QI-2026-{idx:03d}-{line_no}"
                if not db.scalar(select(QualityInspection).where(QualityInspection.inspection_no == qi_no)):
                    qi_cycle = (idx + line_no) % 4
                    if qi_cycle == 0:
                        qi_status, acc, rej = "PENDING", Decimal("0"), Decimal("0")
                    elif qi_cycle == 1:
                        qi_status, acc, rej = "PASSED", qty, Decimal("0")
                    elif qi_cycle == 2:
                        rej = Decimal("5")
                        acc = max(Decimal("0"), qty - rej)
                        qi_status = "PARTIALLY_ACCEPTED"
                    else:
                        qi_status, acc, rej = "FAILED", Decimal("0"), qty

                    qi = QualityInspection(
                        id=uuid.uuid4(),
                        inspection_no=qi_no,
                        document_id=doc.id,
                        document_item_id=item.id,
                        plant_id=wh.plant_id,
                        warehouse_id=wh.id,
                        supplier_id=sup.id if sup else None,
                        material_id=mat.id,
                        batch_id=batch.id if batch else None,
                        received_qty=qty,
                        accepted_qty=acc,
                        rejected_qty=rej,
                        uom=mat.base_uom or "EA",
                        status=qi_status,
                        rejection_reason="Packaging seal damage" if rej > 0 else None,
                        inspected_by_user_id=actor_id if qi_status != "PENDING" else None,
                        inspected_at=now - timedelta(days=max(0, 10 - idx)) if qi_status != "PENDING" else None,
                        remarks=f"QC check for {doc_no} line {line_no}",
                    )
                    db.add(qi)
                    counts["qi"] += 1

        # ------------------------------------------------------------------
        # 2. Additional Warehouse Orders (ISSUE & RETURN across statuses)
        # ------------------------------------------------------------------
        for idx in range(1, 13):
            ord_no = f"ORD-2026-{4000 + idx:04d}"
            if db.scalar(select(WarehouseOrder).where(WarehouseOrder.order_number == ord_no)):
                continue
            wh = warehouses[idx % len(warehouses)]
            proc_type = "RETURN" if idx % 3 == 0 else "ISSUE"
            status = ["OPEN", "IN_PROGRESS", "CLOSED"][idx % 3]
            wo = WarehouseOrder(
                id=uuid.uuid4(),
                order_number=ord_no,
                order_date=today - timedelta(days=idx),
                plant_id=wh.plant_id,
                warehouse_id=wh.id,
                external_reference_no=f"ERP-ORD-{4000 + idx}",
                process_type=proc_type,
                status=status,
                is_active=True,
                remarks=f"Production {proc_type.lower()} order {ord_no}",
            )
            db.add(wo)
            db.flush()
            for line_no in (1, 2):
                mat = materials[(idx + line_no * 3) % len(materials)]
                req_qty = Decimal(str(20 * line_no))
                iss_qty = req_qty if status == "CLOSED" else (Decimal("10") if status == "IN_PROGRESS" else Decimal("0"))
                ret_qty = Decimal("5") if (proc_type == "RETURN" and status == "CLOSED") else Decimal("0")
                open_qty = max(Decimal("0"), req_qty - iss_qty)
                db.add(
                    WarehouseOrderItem(
                        id=uuid.uuid4(),
                        warehouse_order_id=wo.id,
                        line_no=line_no,
                        material_id=mat.id,
                        quantity=req_qty,
                        issued_quantity=iss_qty,
                        returned_quantity=ret_qty,
                        open_quantity=open_qty,
                        uom=mat.base_uom or "EA",
                    )
                )
            counts["orders"] += 1

        # ------------------------------------------------------------------
        # 3. Additional Warehouse Reservations (ISSUE & RETURN)
        # ------------------------------------------------------------------
        for idx in range(1, 13):
            res_no = f"RES-2026-{4000 + idx:04d}"
            if db.scalar(select(WarehouseReservation).where(WarehouseReservation.reservation_number == res_no)):
                continue
            wh = warehouses[idx % len(warehouses)]
            proc_type = "RETURN" if idx % 3 == 0 else "ISSUE"
            status = ["OPEN", "IN_PROGRESS", "CLOSED"][idx % 3]
            wr = WarehouseReservation(
                id=uuid.uuid4(),
                reservation_number=res_no,
                reservation_date=today - timedelta(days=idx),
                plant_id=wh.plant_id,
                warehouse_id=wh.id,
                external_reference_no=f"ERP-RES-{4000 + idx}",
                process_type=proc_type,
                status=status,
                is_active=True,
                remarks=f"Material {proc_type.lower()} reservation {res_no}",
            )
            db.add(wr)
            db.flush()
            for line_no in (1, 2):
                mat = materials[(idx * 3 + line_no) % len(materials)]
                req_qty = Decimal(str(15 * line_no))
                iss_qty = req_qty if status == "CLOSED" else (Decimal("5") if status == "IN_PROGRESS" else Decimal("0"))
                ret_qty = Decimal("3") if (proc_type == "RETURN" and status == "CLOSED") else Decimal("0")
                open_qty = max(Decimal("0"), req_qty - iss_qty)
                db.add(
                    WarehouseReservationItem(
                        id=uuid.uuid4(),
                        warehouse_reservation_id=wr.id,
                        line_no=line_no,
                        material_id=mat.id,
                        quantity=req_qty,
                        issued_quantity=iss_qty,
                        returned_quantity=ret_qty,
                        open_quantity=open_qty,
                        uom=mat.base_uom or "EA",
                    )
                )
            counts["reservations"] += 1

        # ------------------------------------------------------------------
        # 4. Issue & Return Warehouse Documents
        # ------------------------------------------------------------------
        ir_specs = [
            ("WMSD-ISS-", "ISSUE_ORDER", mt_iss),
            ("WMSD-ISR-", "ISSUE_RESERVATION", mt_iss),
            ("WMSD-RET-", "RETURN_ORDER", mt_ret),
            ("WMSD-RSR-", "RETURN_RESERVATION", mt_ret),
        ]
        for s_idx, (prefix, doc_type, mt) in enumerate(ir_specs):
            for n in range(1, 5):
                doc_no = f"{prefix}{100 + n:04d}"
                if db.scalar(select(WarehouseDocument).where(WarehouseDocument.document_no == doc_no)):
                    continue
                wh = warehouses[(s_idx + n) % len(warehouses)]
                bins = wh_bins.get(wh.id) or []
                if not bins:
                    continue
                status = ["OPEN", "IN_PROGRESS", "COMPLETED", "CLOSED"][(n - 1) % 4]
                doc = WarehouseDocument(
                    id=uuid.uuid4(),
                    document_no=doc_no,
                    document_type=doc_type,
                    status=status,
                    plant_id=wh.plant_id,
                    warehouse_id=wh.id,
                    source_system="MANUAL",
                    external_reference_no=f"REF-{prefix.strip('-')}-{100 + n}",
                    posting_date=today - timedelta(days=n),
                    document_date=today - timedelta(days=n),
                    requested_by_user_id=actor_id,
                    remarks=f"Demo {doc_type.replace('_', ' ').title()} {doc_no}",
                )
                db.add(doc)
                db.flush()
                mat = materials[(s_idx * 4 + n) % len(materials)]
                qty = Decimal("20")
                proc = qty if status in ("COMPLETED", "CLOSED") else (Decimal("8") if status == "IN_PROGRESS" else Decimal("0"))
                db.add(
                    WarehouseDocumentItem(
                        id=uuid.uuid4(),
                        document_id=doc.id,
                        line_no=1,
                        material_id=mat.id,
                        from_bin_id=bins[0].id,
                        to_bin_id=bins[min(1, len(bins) - 1)].id,
                        quantity=qty,
                        open_quantity=qty - proc,
                        processed_quantity=proc,
                        uom=mat.base_uom or "EA",
                        movement_type_id=mt.id if mt else None,
                        status="COMPLETED" if proc == qty else ("IN_PROGRESS" if proc > 0 else "OPEN"),
                    )
                )
                counts["issue_return_docs"] += 1

        # ------------------------------------------------------------------
        # 5. Transfer Documents & Transfer Orders (Bin / SL / WH / Plant)
        # ------------------------------------------------------------------
        trf_types = [
            ("TRF-BIN-", "TRANSFER_BIN", mt_trf),
            ("TRF-SL-", "TRANSFER_SL", mt_trf),
            ("TRF-WH-", "TRANSFER_WAREHOUSE", mt_trf),
            ("TRF-PLT-", "TRANSFER_PLANT", mt_ptrf),
        ]
        for t_idx, (prefix, doc_type, mt) in enumerate(trf_types):
            for n in range(1, 5):
                doc_no = f"{prefix}2026-{n:04d}"
                if db.scalar(select(WarehouseDocument).where(WarehouseDocument.document_no == doc_no)):
                    continue
                src_wh = warehouses[(t_idx + n) % len(warehouses)]
                dst_wh = warehouses[(t_idx + n + 1) % len(warehouses)]
                src_bins = wh_bins.get(src_wh.id) or []
                dst_bins = wh_bins.get(dst_wh.id) or src_bins
                if not src_bins or not dst_bins:
                    continue
                status = ["OPEN", "IN_PROGRESS", "COMPLETED", "COMPLETED"][(n - 1) % 4]
                doc = WarehouseDocument(
                    id=uuid.uuid4(),
                    document_no=doc_no,
                    document_type=doc_type,
                    status=status,
                    plant_id=src_wh.plant_id,
                    warehouse_id=src_wh.id,
                    source_system="MANUAL",
                    posting_date=today - timedelta(days=n),
                    document_date=today - timedelta(days=n),
                    requested_by_user_id=actor_id,
                    remarks=f"Demo {doc_type.replace('_', ' ').title()} from {src_wh.warehouse_code} to {dst_wh.warehouse_code}",
                )
                db.add(doc)
                db.flush()
                mat = materials[(t_idx * 5 + n) % len(materials)]
                qty = Decimal("15")
                proc = qty if status == "COMPLETED" else (Decimal("5") if status == "IN_PROGRESS" else Decimal("0"))
                db.add(
                    WarehouseDocumentItem(
                        id=uuid.uuid4(),
                        document_id=doc.id,
                        line_no=1,
                        material_id=mat.id,
                        from_bin_id=src_bins[0].id,
                        to_bin_id=dst_bins[min(2, len(dst_bins) - 1)].id,
                        from_plant_id=src_wh.plant_id,
                        to_plant_id=dst_wh.plant_id,
                        quantity=qty,
                        open_quantity=qty - proc,
                        processed_quantity=proc,
                        uom=mat.base_uom or "EA",
                        movement_type_id=mt.id if mt else None,
                        status=status,
                    )
                )
                counts["transfer_docs"] += 1

        # Transfer Orders (Warehouse & Plant Transfer Orders)
        for n in range(1, 9):
            is_plant = n > 4
            order_no = f"{'PTO' if is_plant else 'WTO'}-2026-{n:04d}"
            if db.scalar(select(TransferOrder).where(TransferOrder.order_no == order_no)):
                continue
            src_wh = warehouses[n % len(warehouses)]
            dst_wh = warehouses[(n + 1) % len(warehouses)]
            mat = materials[n % len(materials)]
            status = ["OPEN", "IN_PROGRESS", "COMPLETED", "OPEN"][(n - 1) % 4]
            to = TransferOrder(
                id=uuid.uuid4(),
                order_no=order_no,
                transfer_type="PLANT_TRANSFER" if is_plant else "WAREHOUSE_TRANSFER",
                status=status,
                source_warehouse_id=src_wh.id,
                destination_warehouse_id=dst_wh.id,
                created_by_user_id=actor_id,
                data={
                    "source_warehouse_code": src_wh.warehouse_code,
                    "destination_warehouse_code": dst_wh.warehouse_code,
                    "remarks": f"Scheduled {'plant' if is_plant else 'warehouse'} transfer {order_no}",
                    "items": [
                        {
                            "material_code": mat.material_code,
                            "material_name": mat.material_name,
                            "quantity": 30,
                            "uom": mat.base_uom or "EA",
                        }
                    ],
                },
            )
            db.add(to)
            counts["transfer_orders"] += 1

        # ------------------------------------------------------------------
        # 6. Physical Inventory Documents & Items
        # ------------------------------------------------------------------
        pi_statuses = ["DRAFT", "OPEN", "IN_PROGRESS", "COMPLETED", "CLOSED", "OPEN", "IN_PROGRESS", "COMPLETED"]
        for idx, pi_status in enumerate(pi_statuses, start=1):
            pi_no = f"PI-2026-{idx:04d}"
            if db.scalar(select(PhysicalInventoryDocument).where(PhysicalInventoryDocument.pi_no == pi_no)):
                continue
            wh = warehouses[idx % len(warehouses)]
            bins = wh_bins.get(wh.id) or []
            if len(bins) < 2:
                continue
            pi_doc = PhysicalInventoryDocument(
                id=uuid.uuid4(),
                pi_no=pi_no,
                plant_id=wh.plant_id,
                warehouse_id=wh.id,
                status=pi_status,
                freeze_book_qty=True,
                count_due_date=today + timedelta(days=7 - idx),
                created_by_user_id=actor_id,
                verified_by_user_id=actor_id if pi_status in ("COMPLETED", "CLOSED") else None,
                approved_by_user_id=actor_id if pi_status == "CLOSED" else None,
                approved_at=now - timedelta(days=1) if pi_status == "CLOSED" else None,
                posted_by_user_id=actor_id if pi_status == "CLOSED" else None,
                posted_at=now - timedelta(days=1) if pi_status == "CLOSED" else None,
                remarks=f"Cycle count {pi_no} for {wh.warehouse_code}",
            )
            db.add(pi_doc)
            db.flush()
            for b_idx in range(2):
                mat = materials[(idx * 2 + b_idx) % len(materials)]
                book = Decimal("50")
                counted = Decimal("50") if b_idx == 0 else Decimal("48")
                is_counted = pi_status in ("IN_PROGRESS", "COMPLETED", "CLOSED")
                variance = (counted - book) if is_counted else None
                db.add(
                    PhysicalInventoryItem(
                        id=uuid.uuid4(),
                        document_id=pi_doc.id,
                        bin_id=bins[b_idx].id,
                        material_id=mat.id,
                        book_qty=book,
                        counted_qty=counted if is_counted else None,
                        variance_qty=variance,
                        uom=mat.base_uom or "EA",
                        count_status="COUNTED" if is_counted else "PENDING",
                        counted_by_user_id=actor_id if is_counted else None,
                        counted_at=now - timedelta(hours=idx * 2) if is_counted else None,
                        system_quantity=book,
                        first_physical_quantity=counted if is_counted else None,
                        final_physical_quantity=counted if pi_status in ("COMPLETED", "CLOSED") else None,
                        difference=variance,
                        recount_required=bool(is_counted and variance and variance != 0),
                        recount_status="PENDING" if (is_counted and variance and variance != 0) else "NONE",
                        is_discrepancy=bool(is_counted and variance and variance != 0),
                    )
                )
            counts["pi_docs"] += 1

        db.commit()
        print("Rich demo data seeded successfully:")
        for key, val in counts.items():
            print(f"  + {key:20s}: {val}")
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()


if __name__ == "__main__":
    seed_rich_demo_data()
