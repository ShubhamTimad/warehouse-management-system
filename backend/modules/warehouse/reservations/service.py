from __future__ import annotations

import uuid
from datetime import date
from decimal import Decimal

from sqlalchemy import Select, func, not_, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, joinedload, selectinload

from modules.errors import ConflictError, NotFoundError
from modules.platform.imports.validation import normalize_code
from modules.platform.org_units.model import OrgUnit
from modules.platform.warehouse.model import Warehouse
from modules.warehouse.model import (
    InventoryQuant,
    Material,
    MovementType,
    WarehouseDocument,
    WarehouseDocumentItem,
    WarehouseTask,
)
from modules.warehouse.reservations.model import WarehouseReservation, WarehouseReservationItem
from modules.warehouse.reservations.schema import (
    WarehouseReservationCreate,
    WarehouseReservationFormMaterialPublic,
    WarehouseReservationFormOptionsPublic,
    WarehouseReservationFormPlantPublic,
    WarehouseReservationFormWarehousePublic,
    WarehouseReservationIssueCreate,
    WarehouseReservationItemPublic,
    WarehouseReservationPublic,
    WarehouseReservationReturnConfirm,
    WarehouseReservationReturnCreate,
)
from modules.warehouse.schema import ReturnConfirmRequest, WarehouseDocumentPublic
from modules.warehouse.service import WarehouseOpsService


class WarehouseReservationService:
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

    def _ensure_reservation_number_available(self, reservation_number: str) -> None:
        existing = self._db.scalar(
            select(WarehouseReservation.id).where(WarehouseReservation.reservation_number == reservation_number)
        )
        if existing is not None:
            raise ConflictError(f"Warehouse reservation {reservation_number} already exists.")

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

    def _generate_reservation_number(self) -> str:
        return self._next_prefixed_number(WarehouseReservation.reservation_number, "WMSD-RES-")

    def _generate_issue_document_number(self) -> str:
        return self._next_prefixed_number(WarehouseDocument.document_no, "WMSD-ISR-")

    def _generate_return_document_number(self) -> str:
        return self._next_prefixed_number(WarehouseDocument.document_no, "WMSD-RSR-")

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

    def _ensure_document_no_available(self, document_no: str) -> None:
        existing = self._db.scalar(select(WarehouseDocument.id).where(WarehouseDocument.document_no == document_no))
        if existing is not None:
            raise ConflictError(f"Warehouse document {document_no} already exists.")

    def _returnable_quantity(self, item: WarehouseReservationItem) -> Decimal:
        return max(Decimal("0"), Decimal(item.issued_quantity) - Decimal(item.returned_quantity))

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

    def _base_query(self) -> Select[tuple[WarehouseReservation]]:
        return (
            select(WarehouseReservation)
            .options(
                joinedload(WarehouseReservation.plant),
                joinedload(WarehouseReservation.warehouse),
                selectinload(WarehouseReservation.items).joinedload(WarehouseReservationItem.material),
            )
        )

    def _refresh_status(self, warehouse_reservation: WarehouseReservation) -> None:
        items = list(warehouse_reservation.items)
        if any(Decimal(item.issued_quantity or 0) > Decimal("0") for item in items):
            if (
                warehouse_reservation.status == "CLOSED"
                and all(Decimal(item.open_quantity or 0) <= Decimal("0") for item in items)
            ):
                return
            from modules.warehouse.reservations.sync import _close_reservation_after_issue

            _close_reservation_after_issue(self._db, warehouse_reservation.id)
            return
        warehouse_reservation.status = self._display_status(warehouse_reservation)

    @staticmethod
    def _display_status(warehouse_reservation: WarehouseReservation) -> str:
        items = list(warehouse_reservation.items)
        if not items:
            return "OPEN"
        if any(Decimal(item.issued_quantity or 0) > Decimal("0") for item in items):
            return "CLOSED"
        if all(Decimal(item.open_quantity or 0) <= Decimal("0") for item in items):
            return "CLOSED"
        status = (warehouse_reservation.status or "OPEN").upper()
        if status in {"PARTIAL", "IN_PROGRESS"}:
            return "OPEN"
        return status

    def _serialize_item(self, item: WarehouseReservationItem) -> WarehouseReservationItemPublic:
        issued = Decimal(item.issued_quantity or 0)
        returned = Decimal(item.returned_quantity or 0)
        net_issued = max(Decimal("0"), issued - returned)
        # Prefer persisted open_quantity so short-close (open forced to 0) is respected.
        open_qty = max(Decimal("0"), Decimal(item.open_quantity or 0))
        avail_reissue = min(returned, open_qty)
        return WarehouseReservationItemPublic(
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
            issued_quantity=item.issued_quantity,
            returned_quantity=item.returned_quantity,
            net_issued_quantity=net_issued,
            open_quantity=open_qty,
            available_for_reissue_quantity=avail_reissue,
            uom=item.uom,
            item_text=item.item_text,
            updated_at=item.updated_at,
        )

    def _serialize_reservation(self, warehouse_reservation: WarehouseReservation) -> WarehouseReservationPublic:
        items = [self._serialize_item(item) for item in sorted(warehouse_reservation.items, key=lambda row: row.line_no)]
        return WarehouseReservationPublic(
            id=warehouse_reservation.id,
            reservation_number=warehouse_reservation.reservation_number,
            reservation_date=warehouse_reservation.reservation_date,
            plant_id=warehouse_reservation.plant_id,
            plant_code=warehouse_reservation.plant.code if warehouse_reservation.plant is not None else None,
            plant_name=warehouse_reservation.plant.name if warehouse_reservation.plant is not None else None,
            warehouse_id=warehouse_reservation.warehouse_id,
            warehouse_code=warehouse_reservation.warehouse.warehouse_code
            if warehouse_reservation.warehouse is not None
            else None,
            warehouse_name=warehouse_reservation.warehouse.warehouse_name
            if warehouse_reservation.warehouse is not None
            else None,
            external_reference_no=warehouse_reservation.external_reference_no,
            process_type=warehouse_reservation.process_type,
            status=self._display_status(warehouse_reservation),
            source_system=warehouse_reservation.source_system,
            remarks=warehouse_reservation.remarks,
            is_active=warehouse_reservation.is_active,
            item_count=len(items),
            open_item_count=sum(1 for item in items if item.open_quantity > Decimal("0")),
            created_at=warehouse_reservation.created_at,
            updated_at=warehouse_reservation.updated_at,
            items=items,
        )

    def create_warehouse_reservation(self, payload: WarehouseReservationCreate) -> WarehouseReservationPublic:
        plant = self._get_plant_by_code(payload.plant_code)
        warehouse = self._get_warehouse_by_code(payload.warehouse_code)
        if warehouse.plant_id != plant.id:
            raise ValueError("Selected warehouse does not belong to the selected plant.")

        reservation_number = (
            normalize_code(payload.reservation_number)
            if payload.reservation_number
            else self._generate_reservation_number()
        )
        self._ensure_reservation_number_available(reservation_number)

        warehouse_reservation = WarehouseReservation(
            reservation_number=reservation_number,
            reservation_date=payload.reservation_date or date.today(),
            plant_id=plant.id,
            warehouse_id=warehouse.id if warehouse is not None else None,
            external_reference_no=payload.external_reference_no.strip().upper()
            if payload.external_reference_no
            else None,
            process_type=payload.process_type,
            status="OPEN",
            source_system="MANUAL",
            remarks=payload.remarks,
            is_active=True,
        )
        self._db.add(warehouse_reservation)
        self._db.flush()

        used_line_numbers: set[int] = set()
        for index, row in enumerate(payload.items, start=1):
            line_no = index * 10
            while line_no in used_line_numbers:
                line_no += 10
            used_line_numbers.add(line_no)
            material = self._ensure_material(row)
            item = WarehouseReservationItem(
                warehouse_reservation_id=warehouse_reservation.id,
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

        self._db.flush()
        self._db.refresh(warehouse_reservation)
        self._refresh_status(warehouse_reservation)
        self._db.commit()
        created = self.get_warehouse_reservation(warehouse_reservation.id)
        return self._serialize_reservation(created)

    def get_warehouse_reservation(self, warehouse_reservation_id: uuid.UUID) -> WarehouseReservation:
        warehouse_reservation = self._db.scalar(
            self._base_query().where(WarehouseReservation.id == warehouse_reservation_id)
        )
        if warehouse_reservation is None:
            raise NotFoundError("WarehouseReservation", str(warehouse_reservation_id))
        return warehouse_reservation

    def list_warehouse_reservations(
        self,
        *,
        skip: int = 0,
        limit: int = 50,
        plant_id: int | None = None,
        warehouse_id: uuid.UUID | None = None,
        status: str | None = None,
        process_type: str | None = None,
        open_only: bool = False,
        search: str | None = None,
        material_code: str | None = None,
        date_from: date | None = None,
        date_to: date | None = None,
        sort_by: str | None = None,
        sort_order: str | None = None,
        permitted_warehouse_ids: set[uuid.UUID] | None = None,
    ) -> tuple[list[WarehouseReservationPublic], int]:
        if permitted_warehouse_ids is not None:
            if not permitted_warehouse_ids:
                return [], 0
            if warehouse_id is not None and warehouse_id not in permitted_warehouse_ids:
                return [], 0

        filters = []
        if plant_id is not None:
            filters.append(WarehouseReservation.plant_id == plant_id)
        if warehouse_id is not None:
            filters.append(WarehouseReservation.warehouse_id == warehouse_id)
        elif permitted_warehouse_ids is not None:
            filters.append(WarehouseReservation.warehouse_id.in_(permitted_warehouse_ids))
        if status is not None and status.strip():
            filters.append(WarehouseReservation.status == status.strip().upper())
        if process_type is not None and process_type.strip():
            filters.append(WarehouseReservation.process_type == process_type.strip().upper())
        if open_only:
            filters.append(WarehouseReservation.status != "CLOSED")
            filters.append(
                WarehouseReservation.items.any(WarehouseReservationItem.open_quantity > Decimal("0"))
            )
            filters.append(
                not_(
                    WarehouseReservation.items.any(
                        WarehouseReservationItem.issued_quantity > Decimal("0")
                    )
                )
            )
        if material_code is not None and material_code.strip():
            normalized_material = normalize_code(material_code)
            filters.append(
                WarehouseReservation.items.any(
                    WarehouseReservationItem.material.has(Material.material_code == normalized_material)
                )
            )
        if date_from is not None:
            filters.append(WarehouseReservation.reservation_date >= date_from)
        if date_to is not None:
            filters.append(WarehouseReservation.reservation_date <= date_to)
        if search is not None and search.strip():
            normalized = f"%{search.strip()}%"
            filters.append(
                or_(
                    WarehouseReservation.reservation_number.ilike(normalized),
                    WarehouseReservation.external_reference_no.ilike(normalized),
                    WarehouseReservation.remarks.ilike(normalized),
                    WarehouseReservation.warehouse.has(Warehouse.warehouse_code.ilike(normalized)),
                    WarehouseReservation.items.any(
                        WarehouseReservationItem.material.has(
                            or_(
                                Material.material_code.ilike(normalized),
                                Material.material_name.ilike(normalized),
                            )
                        )
                    ),
                )
            )

        count_stmt = select(func.count()).select_from(WarehouseReservation)
        list_stmt = self._base_query()

        if filters:
            count_stmt = count_stmt.where(*filters)
            list_stmt = list_stmt.where(*filters)

        order_by_clauses = self._build_list_order_by(sort_by=sort_by, sort_order=sort_order)

        total = int(self._db.scalar(count_stmt) or 0)
        warehouse_reservations = self._db.scalars(
            list_stmt.order_by(*order_by_clauses)
            .offset(skip)
            .limit(limit)
        ).all()
        dirty = False
        for row in warehouse_reservations:
            if row.status == "CLOSED":
                continue
            previous = row.status
            self._refresh_status(row)
            if row.status != previous:
                dirty = True
        if dirty:
            self._db.commit()
        return [self._serialize_reservation(row) for row in warehouse_reservations], total

    @staticmethod
    def _build_list_order_by(*, sort_by: str | None, sort_order: str | None):
        normalized_by = (sort_by or "").strip().lower()
        normalized_order = (sort_order or "").strip().lower()
        is_asc = normalized_order == "asc"

        if normalized_by == "material":
            min_material_subquery = (
                select(func.min(Material.material_code))
                .select_from(WarehouseReservationItem)
                .join(Material, Material.id == WarehouseReservationItem.material_id)
                .where(WarehouseReservationItem.warehouse_reservation_id == WarehouseReservation.id)
                .correlate(WarehouseReservation)
                .scalar_subquery()
            )
            primary = min_material_subquery.asc() if is_asc else min_material_subquery.desc()
            return (
                primary,
                WarehouseReservation.reservation_number.asc()
                if is_asc
                else WarehouseReservation.reservation_number.desc(),
            )

        if normalized_by in {"date", "reservation_date"}:
            primary = (
                WarehouseReservation.reservation_date.asc()
                if is_asc
                else WarehouseReservation.reservation_date.desc()
            )
            return (
                primary,
                WarehouseReservation.reservation_number.asc()
                if is_asc
                else WarehouseReservation.reservation_number.desc(),
            )

        if normalized_by in {"reservation_number", "number"}:
            return (
                WarehouseReservation.reservation_number.asc()
                if is_asc
                else WarehouseReservation.reservation_number.desc(),
            )

        if normalized_order == "asc":
            return (
                WarehouseReservation.created_at.asc(),
                WarehouseReservation.reservation_number.asc(),
            )

        return (
            WarehouseReservation.created_at.desc(),
            WarehouseReservation.reservation_number.desc(),
        )

    def create_issue_from_reservation(
        self,
        reservation_id: uuid.UUID,
        payload: WarehouseReservationIssueCreate,
        *,
        actor_user_id: int,
    ) -> WarehouseDocumentPublic:
        self._db.execute(
            select(WarehouseReservation.id)
            .where(WarehouseReservation.id == reservation_id)
            .with_for_update()
        )
        warehouse_reservation = self.get_warehouse_reservation(reservation_id)

        if not warehouse_reservation.is_active:
            raise ValueError("Warehouse reservation is not active.")
        if warehouse_reservation.status == "CLOSED":
            raise ValueError("Warehouse reservation is already closed.")
        warehouse_id = warehouse_reservation.warehouse_id
        if warehouse_id is None:
            warehouse_id = self._db.scalar(
                select(Warehouse.id).where(Warehouse.plant_id == warehouse_reservation.plant_id).order_by(Warehouse.created_at.asc())
            ) or self._db.scalar(select(Warehouse.id).order_by(Warehouse.created_at.asc()))

        open_items = [item for item in warehouse_reservation.items if item.open_quantity > Decimal("0")]
        if not open_items:
            raise ValueError("No open reservation lines are available to issue.")

        existing_issue = self._db.scalar(
            select(WarehouseDocument)
            .options(selectinload(WarehouseDocument.items))
            .where(
                WarehouseDocument.document_type == "ISSUE_RESERVATION",
                WarehouseDocument.status.in_(("OPEN", "IN_PROGRESS")),
                or_(
                    WarehouseDocument.external_reference_no == warehouse_reservation.reservation_number,
                    WarehouseDocument.meta_json["warehouse_reservation_id"].as_string()
                    == str(warehouse_reservation.id),
                ),
            )
        )
        movement_type = self._resolve_issue_movement_type(payload.movement_code)
        if existing_issue is not None:
            self._append_missing_issue_lines(
                existing_issue,
                open_items,
                plant_id=warehouse_reservation.plant_id,
                movement_type_id=movement_type.id if movement_type is not None else None,
                source_key="warehouse_reservation_item_id",
                line_key="warehouse_reservation_line_no",
            )
            return self._get_document_public(existing_issue.id)


        posting_date = date.today()
        remarks = payload.remarks or f"Issued from warehouse reservation {warehouse_reservation.reservation_number}"

        document = self._flush_new_document(
            explicit_document_no=payload.document_no,
            generate_document_no=self._generate_issue_document_number,
            build_document=lambda doc_no: WarehouseDocument(
                document_no=doc_no,
                document_type="ISSUE_RESERVATION",
                status="OPEN",
                plant_id=warehouse_reservation.plant_id,
                warehouse_id=warehouse_id,
                source_system="MANUAL",
                external_reference_no=warehouse_reservation.reservation_number,
                posting_date=posting_date,
                document_date=posting_date,
                requested_by_user_id=actor_user_id,
                remarks=remarks,
                meta_json={
                    "source": "warehouse_reservation",
                    "warehouse_reservation_id": str(warehouse_reservation.id),
                    "warehouse_reservation_number": warehouse_reservation.reservation_number,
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
                    from_plant_id=warehouse_reservation.plant_id,
                    movement_type_id=movement_type.id if movement_type is not None else None,
                    external_item_ref=str(item.line_no),
                    item_text=item.item_text,
                    status="OPEN",
                    meta_json={
                        "warehouse_reservation_item_id": str(item.id),
                        "warehouse_reservation_line_no": item.line_no,
                    },
                )
            )

        self._db.commit()
        return self._get_document_public(document.id)

    def create_return_from_reservation(
        self,
        reservation_id: uuid.UUID,
        payload: WarehouseReservationReturnCreate,
        *,
        actor_user_id: int,
    ) -> WarehouseDocumentPublic:
        warehouse_reservation = self.get_warehouse_reservation(reservation_id)
        ops = WarehouseOpsService(self._db)

        if not warehouse_reservation.is_active:
            raise ValueError("Warehouse reservation is not active.")

        warehouse_id = warehouse_reservation.warehouse_id
        if warehouse_id is None:
            warehouse_id = self._db.scalar(
                select(Warehouse.id).where(Warehouse.plant_id == warehouse_reservation.plant_id).order_by(Warehouse.created_at.asc())
            ) or self._db.scalar(select(Warehouse.id).order_by(Warehouse.created_at.asc()))

        reservation_items_by_id = {item.id: item for item in warehouse_reservation.items}
        returnable_items = [
            item for item in warehouse_reservation.items if self._returnable_quantity(item) > Decimal("0")
        ]
        if not returnable_items:
            raise ValueError("No issued reservation lines are available to return.")

        existing_return = self._db.scalar(
            select(WarehouseDocument.id).where(
                WarehouseDocument.document_type == "RETURN_RESERVATION",
                WarehouseDocument.status.in_(("OPEN", "IN_PROGRESS")),
                WarehouseDocument.external_reference_no == warehouse_reservation.reservation_number,
            )
        )
        if existing_return is not None:
            return self._get_document_public(existing_return)

        default_bin_code = normalize_code(payload.to_bin_code)
        ops._get_bin_by_code(default_bin_code)

        line_specs: list[tuple[WarehouseReservationItem, Decimal, str]] = []
        if payload.items:
            for row in payload.items:
                reservation_item = reservation_items_by_id.get(row.reservation_item_id)
                if reservation_item is None:
                    raise ValueError("One or more reservation_item_id values do not belong to this reservation.")
                returnable_qty = self._returnable_quantity(reservation_item)
                if returnable_qty <= Decimal("0"):
                    raise ValueError(
                        f"Reservation line {reservation_item.line_no} has no returnable quantity."
                    )
                quantity = row.quantity if row.quantity is not None else returnable_qty
                if quantity > returnable_qty:
                    raise ValueError(
                        f"Return quantity exceeds returnable quantity for reservation line {reservation_item.line_no}."
                    )
                to_bin_code = normalize_code(row.to_bin_code) if row.to_bin_code else default_bin_code
                ops._get_bin_by_code(to_bin_code)
                line_specs.append((reservation_item, quantity, to_bin_code))
        else:
            for reservation_item in sorted(returnable_items, key=lambda row: row.line_no):
                line_specs.append((reservation_item, self._returnable_quantity(reservation_item), default_bin_code))

        movement_type = self._resolve_return_movement_type(payload.movement_code)
        if movement_type is not None and movement_type.reference_type not in (None, "RETURN"):
            raise ValueError(
                f"Movement type {movement_type.movement_code} is not valid for reservation returns."
            )

        posting_date = date.today()
        remarks = payload.remarks or f"Return from warehouse reservation {warehouse_reservation.reservation_number}"

        document = self._flush_new_document(
            explicit_document_no=payload.document_no,
            generate_document_no=self._generate_return_document_number,
            build_document=lambda doc_no: WarehouseDocument(
                document_no=doc_no,
                document_type="RETURN_RESERVATION",
                status="OPEN",
                plant_id=warehouse_reservation.plant_id,
                warehouse_id=warehouse_reservation.warehouse_id,
                source_system="MANUAL",
                external_reference_no=warehouse_reservation.reservation_number,
                posting_date=posting_date,
                document_date=posting_date,
                requested_by_user_id=actor_user_id,
                remarks=remarks,
                meta_json={
                    "source": "warehouse_reservation",
                    "warehouse_reservation_id": str(warehouse_reservation.id),
                    "warehouse_reservation_number": warehouse_reservation.reservation_number,
                },
            ),
        )

        for reservation_item, quantity, to_bin_code in line_specs:
            destination_bin = ops._get_bin_by_code(to_bin_code)
            destination_context = ops._get_bin_context(destination_bin.id)
            if destination_context.plant.id != warehouse_reservation.plant_id:
                raise ValueError("Return bin does not belong to the reservation plant.")
            if destination_context.warehouse.id != warehouse_reservation.warehouse_id:
                raise ValueError("Return bin does not belong to the reservation warehouse.")

            self._db.add(
                WarehouseDocumentItem(
                    document_id=document.id,
                    line_no=reservation_item.line_no,
                    material_id=reservation_item.material_id,
                    from_bin_id=None,
                    to_bin_id=destination_bin.id,
                    from_plant_id=None,
                    to_plant_id=warehouse_reservation.plant_id,
                    quantity=quantity,
                    open_quantity=quantity,
                    processed_quantity=Decimal("0"),
                    uom=reservation_item.uom,
                    movement_type_id=movement_type.id if movement_type is not None else None,
                    external_item_ref=str(reservation_item.line_no),
                    item_text=reservation_item.item_text,
                    status="OPEN",
                    meta_json={
                        "warehouse_reservation_item_id": str(reservation_item.id),
                        "warehouse_reservation_line_no": reservation_item.line_no,
                    },
                )
            )

        self._db.commit()
        return ops.get_document_public(document.id, allowed_types=("RETURN_RESERVATION",))

    def confirm_return_from_reservation(
        self,
        reservation_id: uuid.UUID,
        document_id: uuid.UUID,
        payload: WarehouseReservationReturnConfirm,
        *,
        actor_user_id: int,
    ) -> WarehouseDocumentPublic:
        warehouse_reservation = self.get_warehouse_reservation(reservation_id)
        ops = WarehouseOpsService(self._db)
        document = ops._get_document_by_types(document_id, ("RETURN_RESERVATION",))

        meta = document.meta_json or {}
        linked_reservation_id = meta.get("warehouse_reservation_id")
        if (
            linked_reservation_id != str(warehouse_reservation.id)
            and document.external_reference_no != warehouse_reservation.reservation_number
        ):
            raise ValueError("Return document is not linked to this warehouse reservation.")

        return ops.confirm_return_document(
            document_id,
            ReturnConfirmRequest(item_ids=payload.item_ids, remarks=payload.remarks),
            actor_user_id=actor_user_id,
        )

    def close_remaining_open_quantity(
        self,
        reservation_id: uuid.UUID,
        *,
        remarks: str | None = None,
        actor_user_id: int | None = None,
    ) -> WarehouseReservationPublic:
        """Close reservation by clearing remaining open qty when stock cannot be issued."""
        warehouse_reservation = self.get_warehouse_reservation(reservation_id)
        if warehouse_reservation.status == "CLOSED":
            raise ValueError("Warehouse reservation is already closed.")

        open_items = [
            item
            for item in warehouse_reservation.items
            if Decimal(item.open_quantity or 0) > Decimal("0")
        ]
        if not open_items:
            warehouse_reservation.status = "CLOSED"
            self._db.commit()
            self._db.refresh(warehouse_reservation)
            return self._serialize_reservation(warehouse_reservation)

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
        warehouse_reservation.remarks = (
            f"{warehouse_reservation.remarks}\n{note} Shortfall: {detail}".strip()
            if warehouse_reservation.remarks
            else f"{note} Shortfall: {detail}"
        )
        warehouse_reservation.status = "CLOSED"

        # Cancel related open pick tasks so issue UI stops prompting for remaining qty.
        issue_doc_ids = self._db.scalars(
            select(WarehouseDocument.id).where(
                WarehouseDocument.document_type == "ISSUE_RESERVATION",
                WarehouseDocument.external_reference_no == warehouse_reservation.reservation_number,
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
        self._db.refresh(warehouse_reservation)
        return self._serialize_reservation(
            self.get_warehouse_reservation(warehouse_reservation.id)
        )

    def build_form_options(self) -> WarehouseReservationFormOptionsPublic:
        plants = self._db.scalars(
            select(OrgUnit).where(OrgUnit.type == "PLANT").order_by(OrgUnit.code.asc())
        ).all()
        warehouses = self._db.scalars(
            select(Warehouse).options(joinedload(Warehouse.plant)).order_by(Warehouse.warehouse_code.asc())
        ).all()
        materials = self._db.scalars(
            select(Material).where(Material.is_active.is_(True)).order_by(Material.material_code.asc()).limit(400)
        ).all()
        return WarehouseReservationFormOptionsPublic(
            plants=[WarehouseReservationFormPlantPublic.model_validate(plant) for plant in plants],
            warehouses=[
                WarehouseReservationFormWarehousePublic(
                    id=warehouse.id,
                    warehouse_code=warehouse.warehouse_code,
                    warehouse_name=warehouse.warehouse_name,
                    plant_id=warehouse.plant_id,
                    plant_code=warehouse.plant.code if warehouse.plant is not None else None,
                )
                for warehouse in warehouses
            ],
            materials=[WarehouseReservationFormMaterialPublic.model_validate(material) for material in materials],
        )
