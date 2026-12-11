from __future__ import annotations

import uuid
from datetime import date
from decimal import Decimal

from sqlalchemy import Select, func, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, joinedload, selectinload

from modules.errors import ConflictError, NotFoundError
from modules.platform.org_units.model import OrgUnit
from modules.platform.warehouse.model import Warehouse
from modules.warehouse.model import Material
from modules.warehouse.orders.model import WarehouseOrder, WarehouseOrderItem
from modules.warehouse.model import MovementType, WarehouseDocument, WarehouseDocumentItem
from modules.warehouse.orders.schema import (
    WarehouseOrderCreate,
    WarehouseOrderFormMaterialPublic,
    WarehouseOrderFormOptionsPublic,
    WarehouseOrderFormPlantPublic,
    WarehouseOrderFormWarehousePublic,
    WarehouseOrderIssueCreate,
    WarehouseOrderItemPublic,
    WarehouseOrderPublic,
    WarehouseOrderReturnConfirm,
    WarehouseOrderReturnCreate,
)
from modules.warehouse.schema import ReturnConfirmRequest, WarehouseDocumentPublic
from modules.warehouse.service import WarehouseOpsService
from modules.platform.imports.validation import normalize_code


class WarehouseOrderService:
    def __init__(self, db: Session) -> None:
        self._db = db

    def _get_plant_by_code(self, plant_code: str) -> OrgUnit:
        normalized_code = normalize_code(plant_code)
        plant = self._db.scalar(
            select(OrgUnit).where(OrgUnit.type == "PLANT", OrgUnit.code == normalized_code)
        )
        if plant is None:
            raise NotFoundError("Plant", normalized_code)
        return plant

    def _get_warehouse_by_code(self, warehouse_code: str) -> Warehouse:
        normalized_code = normalize_code(warehouse_code)
        warehouse = self._db.scalar(
            select(Warehouse)
            .options(joinedload(Warehouse.plant))
            .where(Warehouse.warehouse_code == normalized_code)
        )
        if warehouse is None:
            raise NotFoundError("Warehouse", normalized_code)
        return warehouse

    def _get_material_by_code(self, material_code: str) -> Material | None:
        return self._db.scalar(select(Material).where(Material.material_code == normalize_code(material_code)))

    def _get_document_public(self, document_id: uuid.UUID) -> WarehouseDocumentPublic:
        doc = self._db.get(WarehouseDocument, document_id)
        if doc is None:
            raise NotFoundError("WarehouseDocument", str(document_id))
        from modules.warehouse.service import WarehouseOpsService
        return WarehouseOpsService(self._db)._serialize_document(doc)

    def _append_missing_issue_lines(
        self,
        document: WarehouseDocument,
        open_items,
        *,
        plant_id: int,
        movement_type_id,
        source_key: str,
        line_key: str,
    ) -> None:
        existing_materials = {item.material_id for item in document.items}
        added = False
        for item in sorted(open_items, key=lambda row: row.line_no):
            if item.material_id in existing_materials:
                continue
            self._db.add(
                WarehouseDocumentItem(
                    document_id=document.id,
                    line_no=item.line_no,
                    material_id=item.material_id,
                    quantity=item.open_quantity,
                    open_quantity=item.open_quantity,
                    processed_quantity=Decimal("0"),
                    uom=item.uom,
                    from_plant_id=plant_id,
                    movement_type_id=movement_type_id,
                    external_item_ref=str(item.line_no),
                    item_text=item.item_text,
                    status="OPEN",
                    meta_json={
                        source_key: str(item.id),
                        line_key: item.line_no,
                    },
                )
            )
            existing_materials.add(item.material_id)
            added = True
        if added:
            self._db.commit()

    def _ensure_order_number_available(self, order_number: str) -> None:
        existing = self._db.scalar(select(WarehouseOrder.id).where(WarehouseOrder.order_number == order_number))
        if existing is not None:
            raise ConflictError(f"Warehouse order {order_number} already exists.")

    def _next_prefixed_number(self, column, prefix: str) -> str:
        existing_values = self._db.scalars(
            select(column).where(column.like(f"{prefix}%"))
        ).all()
        max_value = 0
        for value in existing_values:
            suffix = str(value).removeprefix(prefix)
            if suffix.isdigit():
                max_value = max(max_value, int(suffix))
        return f"{prefix}{max_value + 1:04d}"

    def _generate_order_number(self) -> str:
        return self._next_prefixed_number(WarehouseOrder.order_number, "WMSD-ORD-")

    def _generate_issue_document_number(self) -> str:
        return self._next_prefixed_number(WarehouseDocument.document_no, "WMSD-ISS-")

    def _generate_return_document_number(self) -> str:
        return self._next_prefixed_number(WarehouseDocument.document_no, "WMSD-RET-")

    def _flush_new_document(
        self,
        *,
        explicit_document_no: str | None,
        generate_document_no,
        build_document,
    ) -> WarehouseDocument:
        if explicit_document_no:
            document_no = normalize_code(explicit_document_no)
            self._ensure_document_no_available(document_no)
            document = build_document(document_no)
            try:
                with self._db.begin_nested():
                    self._db.add(document)
                    self._db.flush()
            except IntegrityError as exc:
                raise ConflictError(f"Warehouse document {document_no} already exists.") from exc
            return document

        last_exc: IntegrityError | None = None
        for _ in range(10):
            document_no = generate_document_no()
            document = build_document(document_no)
            try:
                with self._db.begin_nested():
                    self._db.add(document)
                    self._db.flush()
                return document
            except IntegrityError as exc:
                last_exc = exc
        raise ConflictError("Unable to allocate a unique warehouse document number.") from last_exc

    def _returnable_quantity(self, item: WarehouseOrderItem) -> Decimal:
        return max(Decimal("0"), Decimal(item.issued_quantity) - Decimal(item.returned_quantity))

    def _resolve_return_movement_type(self, movement_code: str | None) -> MovementType | None:
        if movement_code:
            return self._get_movement_type_by_code(movement_code)

        for code in ("WMSD-122", "122"):
            movement = self._db.scalar(
                select(MovementType).where(MovementType.movement_code == normalize_code(code))
            )
            if movement is not None:
                return movement

        return self._db.scalar(
            select(MovementType)
            .where(MovementType.reference_type == "RETURN")
            .order_by(MovementType.movement_code.asc())
            .limit(1)
        )

    def _ensure_document_no_available(self, document_no: str) -> None:
        existing = self._db.scalar(select(WarehouseDocument.id).where(WarehouseDocument.document_no == document_no))
        if existing is not None:
            raise ConflictError(f"Warehouse document {document_no} already exists.")

    def _resolve_issue_movement_type(self, movement_code: str | None) -> MovementType | None:
        if movement_code:
            return self._get_movement_type_by_code(movement_code)

        for code in ("WMSD-201", "201"):
            movement = self._db.scalar(
                select(MovementType).where(MovementType.movement_code == normalize_code(code))
            )
            if movement is not None:
                return movement

        return self._db.scalar(
            select(MovementType)
            .where(MovementType.reference_type == "ISSUE", MovementType.direction == "OUT")
            .order_by(MovementType.movement_code.asc())
            .limit(1)
        )

    def _get_movement_type_by_code(self, movement_code: str) -> MovementType:
        normalized_code = normalize_code(movement_code)
        movement = self._db.scalar(select(MovementType).where(MovementType.movement_code == normalized_code))
        if movement is None and "-" not in normalized_code:
            movement = self._db.scalar(
                select(MovementType).where(MovementType.movement_code.like(f"%-{normalized_code}"))
            )
        if movement is None:
            raise NotFoundError("MovementType", normalized_code)
        return movement

    def _ensure_material(self, row) -> Material:
        material = self._get_material_by_code(row.material_code)
        if material is not None:
            if row.base_uom and material.base_uom != row.base_uom:
                raise ValueError(
                    f"base_uom {row.base_uom} does not match existing material base_uom {material.base_uom} for {material.material_code}"
                )
            return material
        base_uom = row.base_uom or row.uom
        if row.material_name is None:
            raise ValueError(f"material_name is required when material_code {row.material_code} does not exist.")
        material = Material(
            material_code=normalize_code(row.material_code),
            material_name=row.material_name,
            material_description=row.material_description,
            base_uom=base_uom,
            material_group=row.material_group,
            is_batch_managed=row.is_batch_managed or False,
            is_serial_managed=row.is_serial_managed or False,
            is_active=True,
        )
        self._db.add(material)
        self._db.flush()
        return material

    def _base_query(self) -> Select[tuple[WarehouseOrder]]:
        return (
            select(WarehouseOrder)
            .options(
                joinedload(WarehouseOrder.plant),
                joinedload(WarehouseOrder.warehouse),
                selectinload(WarehouseOrder.items).joinedload(WarehouseOrderItem.material),
                selectinload(WarehouseOrder.items).selectinload(WarehouseOrderItem.stock_reservations),
                selectinload(WarehouseOrder.stock_reservations),
            )
        )

    def _refresh_status(self, warehouse_order: WarehouseOrder) -> None:
        items = list(warehouse_order.items)
        if any(Decimal(item.issued_quantity or 0) > Decimal("0") for item in items):
            from modules.warehouse.orders.sync import _close_order_after_issue

            _close_order_after_issue(self._db, warehouse_order.id)
            return
        warehouse_order.status = self._display_status(warehouse_order)

    @staticmethod
    def _display_status(warehouse_order: WarehouseOrder) -> str:
        items = list(warehouse_order.items)
        if not items:
            return "OPEN"
        if any(Decimal(item.issued_quantity or 0) > Decimal("0") for item in items):
            return "CLOSED"
        if all(Decimal(item.open_quantity or 0) <= Decimal("0") for item in items):
            return "CLOSED"
        status = (warehouse_order.status or "OPEN").upper()
        if status in {"PARTIAL", "IN_PROGRESS"}:
            return "OPEN"
        return status

    def _serialize_item(self, item: WarehouseOrderItem) -> WarehouseOrderItemPublic:
        issued = Decimal(item.issued_quantity or 0)
        returned = Decimal(item.returned_quantity or 0)
        net_issued = max(Decimal("0"), issued - returned)
        open_qty = max(Decimal("0"), Decimal(item.open_quantity or 0))
        avail_reissue = min(returned, open_qty)
        reserved_qty = sum(
            (
                Decimal(r.open_quantity)
                for r in (item.stock_reservations or [])
                if r.status in ("RESERVED", "PARTIALLY_ISSUED")
            ),
            Decimal("0"),
        )
        return WarehouseOrderItemPublic(
            id=item.id,
            line_no=item.line_no,
            material_id=item.material_id,
            material_code=item.material.material_code,
            material_name=item.material.material_name,
            material_description=item.material.material_description,
            base_uom=item.material.base_uom,
            material_group=item.material.material_group,
            is_batch_managed=item.material.is_batch_managed,
            is_serial_managed=item.material.is_serial_managed,
            quantity=item.quantity,
            reserved_quantity=reserved_qty,
            issued_quantity=item.issued_quantity,
            returned_quantity=item.returned_quantity,
            net_issued_quantity=net_issued,
            open_quantity=open_qty,
            available_for_reissue_quantity=avail_reissue,
            uom=item.uom,
            item_text=item.item_text,
            updated_at=item.updated_at,
        )

    def _serialize_order(self, warehouse_order: WarehouseOrder) -> WarehouseOrderPublic:
        items = [self._serialize_item(item) for item in sorted(warehouse_order.items, key=lambda row: row.line_no)]
        total_reserved = sum((item.reserved_quantity for item in items), Decimal("0"))
        return WarehouseOrderPublic(
            id=warehouse_order.id,
            order_number=warehouse_order.order_number,
            order_date=warehouse_order.order_date,
            plant_id=warehouse_order.plant_id,
            plant_code=warehouse_order.plant.code if warehouse_order.plant is not None else None,
            plant_name=warehouse_order.plant.name if warehouse_order.plant is not None else None,
            warehouse_id=warehouse_order.warehouse_id,
            warehouse_code=warehouse_order.warehouse.warehouse_code if warehouse_order.warehouse is not None else None,
            warehouse_name=warehouse_order.warehouse.warehouse_name if warehouse_order.warehouse is not None else None,
            external_reference_no=warehouse_order.external_reference_no,
            process_type=warehouse_order.process_type,
            status=self._display_status(warehouse_order),
            source_system=warehouse_order.source_system,
            remarks=warehouse_order.remarks,
            is_active=warehouse_order.is_active,
            item_count=len(items),
            open_item_count=sum(1 for item in items if item.open_quantity > Decimal("0")),
            total_reserved_quantity=total_reserved,
            created_at=warehouse_order.created_at,
            updated_at=warehouse_order.updated_at,
            items=items,
        )

    def create_warehouse_order(
        self,
        payload: WarehouseOrderCreate,
        *,
        permitted_warehouse_ids: set[uuid.UUID] | None = None,
    ) -> WarehouseOrderPublic:
        plant = self._get_plant_by_code(payload.plant_code)
        warehouse = None
        if payload.warehouse_code is not None:
            warehouse = self._get_warehouse_by_code(payload.warehouse_code)
            if warehouse.plant_id != plant.id:
                raise ValueError("Selected warehouse does not belong to the selected plant.")

        if permitted_warehouse_ids is not None:
            if warehouse is None or warehouse.id not in permitted_warehouse_ids:
                from fastapi import HTTPException, status
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="You do not have access to this warehouse",
                )

        order_number = normalize_code(payload.order_number) if payload.order_number else self._generate_order_number()
        self._ensure_order_number_available(order_number)

        warehouse_order = WarehouseOrder(
            order_number=order_number,
            order_date=payload.order_date or date.today(),
            plant_id=plant.id,
            warehouse_id=warehouse.id if warehouse is not None else None,
            external_reference_no=payload.external_reference_no.strip().upper() if payload.external_reference_no else None,
            process_type=payload.process_type,
            status="OPEN",
            source_system="MANUAL",
            remarks=payload.remarks,
            is_active=True,
        )
        self._db.add(warehouse_order)
        self._db.flush()

        used_line_numbers: set[int] = set()
        for index, row in enumerate(payload.items, start=1):
            line_no = index * 10
            while line_no in used_line_numbers:
                line_no += 10
            used_line_numbers.add(line_no)
            material = self._ensure_material(row)
            item = WarehouseOrderItem(
                warehouse_order_id=warehouse_order.id,
                line_no=line_no,
                material_id=material.id,
                quantity=row.quantity,
                issued_quantity=Decimal("0"),
                returned_quantity=Decimal("0"),
                open_quantity=row.quantity,
                uom=row.uom,
                item_text=row.item_text,
            )
            self._db.add(item)

        self._db.flush()
        self._db.refresh(warehouse_order)
        self._refresh_status(warehouse_order)
        self._db.commit()
        created = self.get_warehouse_order(warehouse_order.id)
        return self._serialize_order(created)

    def get_warehouse_order(self, warehouse_order_id: uuid.UUID) -> WarehouseOrder:
        warehouse_order = self._db.scalar(
            self._base_query().where(WarehouseOrder.id == warehouse_order_id)
        )
        if warehouse_order is None:
            raise NotFoundError("WarehouseOrder", str(warehouse_order_id))
        return warehouse_order

    def list_warehouse_orders(
        self,
        *,
        skip: int = 0,
        limit: int = 50,
        plant_id: int | None = None,
        warehouse_id: uuid.UUID | None = None,
        status: str | None = None,
        search: str | None = None,
        permitted_warehouse_ids: set[uuid.UUID] | None = None,
    ) -> tuple[list[WarehouseOrderPublic], int]:
        filters = []
        if permitted_warehouse_ids is not None:
            if not permitted_warehouse_ids:
                return [], 0
            if warehouse_id is not None:
                if warehouse_id not in permitted_warehouse_ids:
                    return [], 0
                filters.append(WarehouseOrder.warehouse_id == warehouse_id)
            else:
                filters.append(WarehouseOrder.warehouse_id.in_(permitted_warehouse_ids))
        elif warehouse_id is not None:
            filters.append(WarehouseOrder.warehouse_id == warehouse_id)

        if plant_id is not None:
            filters.append(WarehouseOrder.plant_id == plant_id)
        if status is not None:
            filters.append(WarehouseOrder.status == status.strip().upper())
        if search:
            normalized = f"%{search.strip()}%"
            filters.append(
                or_(
                    WarehouseOrder.order_number.ilike(normalized),
                    WarehouseOrder.external_reference_no.ilike(normalized),
                    WarehouseOrder.remarks.ilike(normalized),
                )
            )

        count_stmt = select(func.count()).select_from(WarehouseOrder)
        list_stmt = self._base_query()

        if filters:
            count_stmt = count_stmt.where(*filters)
            list_stmt = list_stmt.where(*filters)

        total = int(self._db.scalar(count_stmt) or 0)
        warehouse_orders = self._db.scalars(
            list_stmt.order_by(WarehouseOrder.order_date.desc(), WarehouseOrder.order_number.desc())
            .offset(skip)
            .limit(limit)
        ).all()
        dirty = False
        for warehouse_order in warehouse_orders:
            previous = warehouse_order.status
            self._refresh_status(warehouse_order)
            if warehouse_order.status != previous:
                dirty = True
        if dirty:
            self._db.commit()
        return [self._serialize_order(warehouse_order) for warehouse_order in warehouse_orders], total

    def create_issue_from_order(
        self,
        order_id: uuid.UUID,
        payload: WarehouseOrderIssueCreate,
        *,
        actor_user_id: int,
    ) -> WarehouseDocumentPublic:
        warehouse_order = self.get_warehouse_order(order_id)

        if not warehouse_order.is_active:
            raise ValueError("Warehouse order is not active.")
        if warehouse_order.status == "CLOSED":
            raise ValueError("Warehouse order is already closed.")
        warehouse_id = warehouse_order.warehouse_id
        if warehouse_id is None:
            warehouse_id = self._db.scalar(
                select(Warehouse.id).where(Warehouse.plant_id == warehouse_order.plant_id).order_by(Warehouse.created_at.asc())
            ) or self._db.scalar(select(Warehouse.id).order_by(Warehouse.created_at.asc()))

        open_items = [item for item in warehouse_order.items if item.open_quantity > Decimal("0")]
        if not open_items:
            raise ValueError("No open order lines are available to issue.")

        existing_issue = self._db.scalar(
            select(WarehouseDocument)
            .options(selectinload(WarehouseDocument.items))
            .where(
                WarehouseDocument.document_type == "ISSUE_ORDER",
                WarehouseDocument.status.in_(("OPEN", "IN_PROGRESS")),
                or_(
                    WarehouseDocument.external_reference_no == warehouse_order.order_number,
                    WarehouseDocument.meta_json["warehouse_order_id"].as_string()
                    == str(warehouse_order.id),
                ),
            )
        )
        movement_type = self._resolve_issue_movement_type(payload.movement_code)
        if existing_issue is not None:
            self._append_missing_issue_lines(
                existing_issue,
                open_items,
                plant_id=warehouse_order.plant_id,
                movement_type_id=movement_type.id if movement_type is not None else None,
                source_key="warehouse_order_item_id",
                line_key="warehouse_order_line_no",
            )
            return self._get_document_public(existing_issue.id)


        posting_date = date.today()
        remarks = payload.remarks or f"Issued from warehouse order {warehouse_order.order_number}"

        document = self._flush_new_document(
            explicit_document_no=payload.document_no,
            generate_document_no=self._generate_issue_document_number,
            build_document=lambda doc_no: WarehouseDocument(
                document_no=doc_no,
                document_type="ISSUE_ORDER",
                status="OPEN",
                plant_id=warehouse_order.plant_id,
                warehouse_id=warehouse_id,
                source_system="MANUAL",
                external_reference_no=warehouse_order.order_number,
                posting_date=posting_date,
                document_date=posting_date,
                requested_by_user_id=actor_user_id,
                remarks=remarks,
                meta_json={
                    "source": "warehouse_order",
                    "warehouse_order_id": str(warehouse_order.id),
                    "warehouse_order_number": warehouse_order.order_number,
                },
            ),
        )

        for item in sorted(open_items, key=lambda row: row.line_no):
            self._db.add(
                WarehouseDocumentItem(
                    document_id=document.id,
                    line_no=item.line_no,
                    material_id=item.material_id,
                    quantity=item.open_quantity,
                    open_quantity=item.open_quantity,
                    processed_quantity=Decimal("0"),
                    uom=item.uom,
                    from_plant_id=warehouse_order.plant_id,
                    movement_type_id=movement_type.id if movement_type is not None else None,
                    external_item_ref=str(item.line_no),
                    item_text=item.item_text,
                    status="OPEN",
                    meta_json={
                        "warehouse_order_item_id": str(item.id),
                        "warehouse_order_line_no": item.line_no,
                    },
                )
            )

        self._db.commit()
        return self._get_document_public(document.id)

    def create_return_from_order(
        self,
        order_id: uuid.UUID,
        payload: WarehouseOrderReturnCreate,
        *,
        actor_user_id: int,
    ) -> WarehouseDocumentPublic:
        warehouse_order = self.get_warehouse_order(order_id)
        ops = WarehouseOpsService(self._db)

        if not warehouse_order.is_active:
            raise ValueError("Warehouse order is not active.")

        warehouse_id = warehouse_order.warehouse_id
        if warehouse_id is None:
            warehouse_id = self._db.scalar(
                select(Warehouse.id).where(Warehouse.plant_id == warehouse_order.plant_id).order_by(Warehouse.created_at.asc())
            ) or self._db.scalar(select(Warehouse.id).order_by(Warehouse.created_at.asc()))

        order_items_by_id = {item.id: item for item in warehouse_order.items}
        returnable_items = [
            item for item in warehouse_order.items if self._returnable_quantity(item) > Decimal("0")
        ]
        if not returnable_items:
            raise ValueError("No issued order lines are available to return.")

        existing_return = self._db.scalar(
            select(WarehouseDocument.id).where(
                WarehouseDocument.document_type == "RETURN_ORDER",
                WarehouseDocument.status.in_(("OPEN", "IN_PROGRESS")),
                WarehouseDocument.external_reference_no == warehouse_order.order_number,
            )
        )
        if existing_return is not None:
            return self._get_document_public(existing_return)

        default_bin_code = normalize_code(payload.to_bin_code)
        ops._get_bin_by_code(default_bin_code)

        line_specs: list[tuple[WarehouseOrderItem, Decimal, str]] = []
        if payload.items:
            for row in payload.items:
                order_item = order_items_by_id.get(row.order_item_id)
                if order_item is None:
                    raise ValueError("One or more order_item_id values do not belong to this order.")
                returnable_qty = self._returnable_quantity(order_item)
                if returnable_qty <= Decimal("0"):
                    raise ValueError(
                        f"Order line {order_item.line_no} has no returnable quantity."
                    )
                quantity = row.quantity if row.quantity is not None else returnable_qty
                if quantity > returnable_qty:
                    raise ValueError(
                        f"Return quantity exceeds returnable quantity for order line {order_item.line_no}."
                    )
                to_bin_code = normalize_code(row.to_bin_code) if row.to_bin_code else default_bin_code
                ops._get_bin_by_code(to_bin_code)
                line_specs.append((order_item, quantity, to_bin_code))
        else:
            for order_item in sorted(returnable_items, key=lambda row: row.line_no):
                line_specs.append((order_item, self._returnable_quantity(order_item), default_bin_code))

        movement_type = self._resolve_return_movement_type(payload.movement_code)
        if movement_type is not None and movement_type.reference_type not in (None, "RETURN"):
            raise ValueError(f"Movement type {movement_type.movement_code} is not valid for order returns.")

        posting_date = date.today()
        remarks = payload.remarks or f"Return from warehouse order {warehouse_order.order_number}"

        document = self._flush_new_document(
            explicit_document_no=payload.document_no,
            generate_document_no=self._generate_return_document_number,
            build_document=lambda doc_no: WarehouseDocument(
                document_no=doc_no,
                document_type="RETURN_ORDER",
                status="OPEN",
                plant_id=warehouse_order.plant_id,
                warehouse_id=warehouse_order.warehouse_id,
                source_system="MANUAL",
                external_reference_no=warehouse_order.order_number,
                posting_date=posting_date,
                document_date=posting_date,
                requested_by_user_id=actor_user_id,
                remarks=remarks,
                meta_json={
                    "source": "warehouse_order",
                    "warehouse_order_id": str(warehouse_order.id),
                    "warehouse_order_number": warehouse_order.order_number,
                },
            ),
        )

        for order_item, quantity, to_bin_code in line_specs:
            destination_bin = ops._get_bin_by_code(to_bin_code)
            destination_context = ops._get_bin_context(destination_bin.id)
            if destination_context.plant.id != warehouse_order.plant_id:
                raise ValueError("Return bin does not belong to the order plant.")
            if destination_context.warehouse.id != warehouse_order.warehouse_id:
                raise ValueError("Return bin does not belong to the order warehouse.")

            self._db.add(
                WarehouseDocumentItem(
                    document_id=document.id,
                    line_no=order_item.line_no,
                    material_id=order_item.material_id,
                    from_bin_id=None,
                    to_bin_id=destination_bin.id,
                    from_plant_id=None,
                    to_plant_id=warehouse_order.plant_id,
                    quantity=quantity,
                    open_quantity=quantity,
                    processed_quantity=Decimal("0"),
                    uom=order_item.uom,
                    movement_type_id=movement_type.id if movement_type is not None else None,
                    external_item_ref=str(order_item.line_no),
                    item_text=order_item.item_text,
                    status="OPEN",
                    meta_json={
                        "warehouse_order_item_id": str(order_item.id),
                        "warehouse_order_line_no": order_item.line_no,
                    },
                )
            )

        self._db.commit()
        return ops.get_document_public(document.id, allowed_types=("RETURN_ORDER",))

    def confirm_return_from_order(
        self,
        order_id: uuid.UUID,
        document_id: uuid.UUID,
        payload: WarehouseOrderReturnConfirm,
        *,
        actor_user_id: int,
    ) -> WarehouseDocumentPublic:
        warehouse_order = self.get_warehouse_order(order_id)
        ops = WarehouseOpsService(self._db)
        document = ops._get_document_by_types(document_id, ("RETURN_ORDER",))

        meta = document.meta_json or {}
        linked_order_id = meta.get("warehouse_order_id")
        if linked_order_id != str(warehouse_order.id) and document.external_reference_no != warehouse_order.order_number:
            raise ValueError("Return document is not linked to this warehouse order.")

        return ops.confirm_return_document(
            document_id,
            ReturnConfirmRequest(item_ids=payload.item_ids, remarks=payload.remarks),
            actor_user_id=actor_user_id,
        )

    def close_remaining_open_quantity(
        self,
        order_id: uuid.UUID,
        *,
        remarks: str | None = None,
        actor_user_id: int | None = None,
    ) -> WarehouseOrderPublic:
        warehouse_order = self.get_warehouse_order(order_id)
        if warehouse_order.status == "CLOSED":
            raise ValueError("Warehouse order is already closed.")

        open_items = [
            item
            for item in warehouse_order.items
            if Decimal(item.open_quantity or 0) > Decimal("0")
        ]
        if not open_items:
            warehouse_order.status = "CLOSED"
            self._db.commit()
            self._db.refresh(warehouse_order)
            return self._serialize_order(warehouse_order)

        shortfall_parts: list[str] = []
        for item in open_items:
            shortfall = Decimal(item.open_quantity or 0)
            if shortfall <= 0:
                continue
            material_code = item.material.material_code if item.material is not None else str(item.material_id)
            shortfall_parts.append(f"{material_code}: {shortfall} {item.uom}")
            item.open_quantity = Decimal("0")

        note = remarks or (
            "Closed with remaining open quantity that could not be issued (insufficient stock)."
        )
        detail = "; ".join(shortfall_parts)
        warehouse_order.remarks = (
            f"{warehouse_order.remarks}\n{note} Shortfall: {detail}".strip()
            if warehouse_order.remarks
            else f"{note} Shortfall: {detail}"
        )
        warehouse_order.status = "CLOSED"

        from modules.warehouse.model import WarehouseTask

        issue_doc_ids = self._db.scalars(
            select(WarehouseDocument.id).where(
                WarehouseDocument.document_type == "ISSUE_ORDER",
                WarehouseDocument.external_reference_no == warehouse_order.order_number,
                WarehouseDocument.status.in_(("OPEN", "IN_PROGRESS")),
            )
        ).all()
        if issue_doc_ids:
            tasks = self._db.scalars(
                select(WarehouseTask).where(
                    WarehouseTask.document_id.in_(issue_doc_ids),
                    WarehouseTask.task_type == "PICK",
                    WarehouseTask.status.in_(("OPEN", "IN_PROGRESS")),
                )
            ).all()
            for task in tasks:
                task.status = "CANCELLED"
                if actor_user_id is not None:
                    task.confirmed_by_user_id = actor_user_id
            for doc_id in issue_doc_ids:
                document = self._db.get(WarehouseDocument, doc_id)
                if document is not None:
                    document.status = "CLOSED"

        self._db.commit()
        self._db.refresh(warehouse_order)
        return self._serialize_order(self.get_warehouse_order(warehouse_order.id))

    def build_form_options(
        self,
        *,
        permitted_warehouse_ids: set[uuid.UUID] | None = None,
    ) -> WarehouseOrderFormOptionsPublic:
        plants = self._db.scalars(
            select(OrgUnit).where(OrgUnit.type == "PLANT").order_by(OrgUnit.code.asc())
        ).all()
        wh_stmt = select(Warehouse).options(joinedload(Warehouse.plant)).order_by(Warehouse.warehouse_code.asc())
        if permitted_warehouse_ids is not None:
            if not permitted_warehouse_ids:
                warehouses = []
            else:
                wh_stmt = wh_stmt.where(Warehouse.id.in_(permitted_warehouse_ids))
                warehouses = self._db.scalars(wh_stmt).all()
        else:
            warehouses = self._db.scalars(wh_stmt).all()

        allowed_plant_ids = {w.plant_id for w in warehouses} if permitted_warehouse_ids is not None else None
        if allowed_plant_ids is not None:
            plants = [p for p in plants if p.id in allowed_plant_ids]

        materials = self._db.scalars(
            select(Material).where(Material.is_active.is_(True)).order_by(Material.material_code.asc()).limit(400)
        ).all()
        return WarehouseOrderFormOptionsPublic(
            plants=[WarehouseOrderFormPlantPublic.model_validate(plant) for plant in plants],
            warehouses=[
                WarehouseOrderFormWarehousePublic(
                    id=warehouse.id,
                    warehouse_code=warehouse.warehouse_code,
                    warehouse_name=warehouse.warehouse_name,
                    plant_id=warehouse.plant_id,
                    plant_code=warehouse.plant.code if warehouse.plant is not None else None,
                )
                for warehouse in warehouses
            ],
            materials=[WarehouseOrderFormMaterialPublic.model_validate(material) for material in materials],
        )
