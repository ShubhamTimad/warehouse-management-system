from __future__ import annotations

import uuid
from datetime import datetime
from decimal import Decimal

from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session, joinedload, selectinload

from modules.errors import ConflictError, NotFoundError
from modules.platform.bin.model import Bin
from modules.platform.storage_location.model import StorageLocation
from modules.platform.warehouse.model import Warehouse
from modules.warehouse.model import (
    InventoryQuant,
    Material,
    MaterialBatch,
    StorageUnit,
)
from modules.warehouse.orders.model import WarehouseOrder, WarehouseOrderItem
from modules.warehouse.orders.stock_reservation_model import (
    StockReservation,
    StockReservationAudit,
)
from modules.warehouse.orders.stock_reservation_schema import (
    CreateStockReservationRequest,
    OrderReservationCandidateItem,
    OrderReservationCandidatesResponse,
    ReleaseStockReservationRequest,
    ReservationQuantCandidate,
    StockReservationAuditPublic,
    StockReservationPublic,
    UpdateStockReservationQuantityRequest,
)


class StockReservationService:
    def __init__(self, db: Session) -> None:
        self._db = db

    def _generate_reservation_no(self) -> str:
        prefix = "WMSD-RES-"
        latest = self._db.scalar(
            select(StockReservation.reservation_no)
            .where(StockReservation.reservation_no.like(f"{prefix}%"))
            .order_by(StockReservation.reservation_no.desc())
            .limit(1)
        )
        if latest is None:
            return f"{prefix}0001"
        suffix = latest.removeprefix(prefix)
        try:
            next_value = int(suffix) + 1
        except ValueError:
            next_value = 1
        return f"{prefix}{next_value:04d}"

    def _get_order(self, order_id: uuid.UUID) -> WarehouseOrder:
        order = self._db.scalar(
            select(WarehouseOrder)
            .options(
                joinedload(WarehouseOrder.plant),
                joinedload(WarehouseOrder.warehouse),
                selectinload(WarehouseOrder.items).joinedload(WarehouseOrderItem.material),
                selectinload(WarehouseOrder.stock_reservations),
            )
            .where(WarehouseOrder.id == order_id)
        )
        if order is None:
            raise NotFoundError("WarehouseOrder", str(order_id))
        return order

    def get_order(self, order_id: uuid.UUID) -> WarehouseOrder:
        return self._get_order(order_id)

    def get_reservation(self, reservation_id: uuid.UUID) -> StockReservation:
        res = self._db.scalar(
            select(StockReservation)
            .options(
                joinedload(StockReservation.plant),
                joinedload(StockReservation.warehouse),
                joinedload(StockReservation.bin),
                joinedload(StockReservation.material),
                joinedload(StockReservation.batch),
                joinedload(StockReservation.storage_unit),
                joinedload(StockReservation.warehouse_order_item),
                joinedload(StockReservation.warehouse_order),
                joinedload(StockReservation.created_by),
                selectinload(StockReservation.audits).joinedload(StockReservationAudit.user),
            )
            .where(StockReservation.id == reservation_id)
        )
        if res is None:
            raise NotFoundError("StockReservation", str(reservation_id))
        return res


    def _serialize_audit(self, audit: StockReservationAudit) -> StockReservationAuditPublic:
        user_name = None
        if audit.user is not None:
            user_name = audit.user.full_name or audit.user.username
        return StockReservationAuditPublic(
            id=audit.id,
            stock_reservation_id=audit.stock_reservation_id,
            warehouse_order_number=audit.warehouse_order_number,
            material_code=audit.material_code,
            action=audit.action,
            previous_status=audit.previous_status,
            new_status=audit.new_status,
            previous_quantity=audit.previous_quantity,
            new_quantity=audit.new_quantity,
            change_quantity=audit.change_quantity,
            user_id=audit.user_id,
            user_name=user_name,
            remarks=audit.remarks,
            created_at=audit.created_at,
        )

    def _serialize_reservation(self, res: StockReservation) -> StockReservationPublic:
        audits = [self._serialize_audit(a) for a in res.audits]
        created_by_name = None
        if res.created_by is not None:
            created_by_name = res.created_by.full_name or res.created_by.username
        return StockReservationPublic(
            id=res.id,
            reservation_no=res.reservation_no,
            warehouse_order_id=res.warehouse_order_id,
            warehouse_order_item_id=res.warehouse_order_item_id,
            order_line_no=res.warehouse_order_item.line_no if res.warehouse_order_item is not None else None,
            material_id=res.material_id,
            material_code=res.material.material_code if res.material is not None else "",
            material_name=res.material.material_name if res.material is not None else "",
            plant_id=res.plant_id,
            plant_code=res.plant.code if res.plant is not None else None,
            warehouse_id=res.warehouse_id,
            warehouse_code=res.warehouse.warehouse_code if res.warehouse is not None else None,
            bin_id=res.bin_id,
            bin_code=res.bin.bin_code if res.bin is not None else None,
            batch_id=res.batch_id,
            batch_code=res.batch.batch_code if res.batch is not None else None,
            storage_unit_id=res.storage_unit_id,
            su_no=res.storage_unit.su_no if res.storage_unit is not None else None,
            reserved_quantity=res.reserved_quantity,
            issued_quantity=res.issued_quantity,
            open_quantity=res.open_quantity,
            uom=res.uom,
            status=res.status,
            remarks=res.remarks,
            created_by_user_id=res.created_by_user_id,
            created_by_name=created_by_name,
            created_at=res.created_at,
            updated_at=res.updated_at,
            audits=audits,
        )

    def get_order_reservation_candidates(
        self, order_id: uuid.UUID
    ) -> OrderReservationCandidatesResponse:
        order = self._get_order(order_id)

        items_candidates: list[OrderReservationCandidateItem] = []

        for item in sorted(order.items, key=lambda row: row.line_no):
            net_issued = max(
                Decimal("0"),
                Decimal(item.issued_quantity or 0) - Decimal(item.returned_quantity or 0),
            )
            open_order_qty = max(Decimal("0"), Decimal(item.quantity) - net_issued)

            active_reservations = [
                r
                for r in order.stock_reservations
                if r.warehouse_order_item_id == item.id
                and r.status in ("RESERVED", "PARTIALLY_ISSUED")
            ]
            current_reserved_qty = sum(
                (Decimal(r.open_quantity) for r in active_reservations), Decimal("0")
            )
            remaining_reservable = max(Decimal("0"), open_order_qty - current_reserved_qty)

            # Query all physical inventory quants matching plant / warehouse / material
            quant_stmt = (
                select(InventoryQuant)
                .options(
                    joinedload(InventoryQuant.warehouse),
                    joinedload(InventoryQuant.storage_location),
                    joinedload(InventoryQuant.bin),
                    joinedload(InventoryQuant.batch),
                    joinedload(InventoryQuant.storage_unit),
                )
                .where(
                    InventoryQuant.plant_id == order.plant_id,
                    InventoryQuant.material_id == item.material_id,
                    InventoryQuant.bin_id.is_not(None),
                )
            )
            if order.warehouse_id is not None:
                quant_stmt = quant_stmt.where(
                    InventoryQuant.warehouse_id == order.warehouse_id
                )

            quants = self._db.scalars(
                quant_stmt.order_by(
                    InventoryQuant.available_qty.desc(),
                    InventoryQuant.updated_at.desc(),
                )
            ).all()

            stock_candidates: list[ReservationQuantCandidate] = []
            for q in quants:
                physical = Decimal(q.available_qty or 0)
                allocated = Decimal(q.allocated_qty or 0)
                blocked = Decimal(q.blocked_qty or 0)
                available = max(Decimal("0"), physical - allocated - blocked)

                # Skip quants with zero physical and available stock unless they have active allocations
                if physical <= 0 and available <= 0:
                    continue

                stock_candidates.append(
                    ReservationQuantCandidate(
                        quant_id=q.id,
                        warehouse_id=q.warehouse_id,
                        warehouse_code=q.warehouse.warehouse_code if q.warehouse else "",
                        warehouse_name=q.warehouse.warehouse_name if q.warehouse else None,
                        storage_location_id=q.storage_location_id,
                        storage_location_code=q.storage_location.storage_location_code
                        if q.storage_location
                        else "",
                        bin_id=q.bin_id,
                        bin_code=q.bin.bin_code if q.bin else "",
                        bin_name=q.bin.bin_name if q.bin else None,
                        batch_id=q.batch_id,
                        batch_code=q.batch.batch_code if q.batch else None,
                        storage_unit_id=q.storage_unit_id,
                        su_no=q.storage_unit.su_no if q.storage_unit else None,
                        physical_stock=physical,
                        allocated_stock=allocated,
                        blocked_stock=blocked,
                        available_stock=available,
                        uom=q.uom,
                    )
                )

            items_candidates.append(
                OrderReservationCandidateItem(
                    order_item_id=item.id,
                    line_no=item.line_no,
                    material_id=item.material_id,
                    material_code=item.material.material_code,
                    material_name=item.material.material_name,
                    material_description=item.material.material_description,
                    uom=item.uom,
                    order_quantity=item.quantity,
                    issued_quantity=item.issued_quantity,
                    open_order_quantity=open_order_qty,
                    current_reserved_quantity=current_reserved_qty,
                    remaining_reservable_quantity=remaining_reservable,
                    stock_candidates=stock_candidates,
                )
            )

        return OrderReservationCandidatesResponse(
            order_id=order.id,
            order_number=order.order_number,
            plant_code=order.plant.code if order.plant else "",
            warehouse_code=order.warehouse.warehouse_code if order.warehouse else None,
            items=items_candidates,
        )

    def create_reservations_against_order(
        self,
        order_id: uuid.UUID,
        payload: CreateStockReservationRequest,
        *,
        actor_user_id: int,
    ) -> list[StockReservationPublic]:
        order = self._get_order(order_id)
        if not order.is_active:
            raise ConflictError("Warehouse order is not active.")
        if order.status == "CLOSED":
            raise ConflictError("Cannot reserve stock against a closed order.")

        order_items_by_id = {item.id: item for item in order.items}
        created_reservations: list[StockReservation] = []

        for req in payload.reservations:
            order_item = order_items_by_id.get(req.order_item_id)
            if order_item is None:
                raise NotFoundError("WarehouseOrderItem", str(req.order_item_id))

            qty_to_reserve = Decimal(req.quantity)
            if qty_to_reserve <= Decimal("0"):
                raise ValueError("Reservation quantity must be greater than zero.")

            # Validate remaining order requirement
            net_issued = max(
                Decimal("0"),
                Decimal(order_item.issued_quantity or 0)
                - Decimal(order_item.returned_quantity or 0),
            )
            open_order_qty = max(Decimal("0"), Decimal(order_item.quantity) - net_issued)
            active_res_qty = sum(
                (
                    Decimal(r.open_quantity)
                    for r in order.stock_reservations
                    if r.warehouse_order_item_id == order_item.id
                    and r.status in ("RESERVED", "PARTIALLY_ISSUED")
                ),
                Decimal("0"),
            )
            remaining_reservable = max(Decimal("0"), open_order_qty - active_res_qty)
            if qty_to_reserve > remaining_reservable:
                raise ConflictError(
                    f"Requested reservation quantity {qty_to_reserve} {order_item.uom} exceeds "
                    f"remaining unreserved requirement {remaining_reservable} {order_item.uom} "
                    f"for line {order_item.line_no} ({order_item.material.material_code})."
                )

            # Find matching inventory quant
            quant_stmt = select(InventoryQuant).where(
                InventoryQuant.bin_id == req.bin_id,
                InventoryQuant.material_id == order_item.material_id,
            )
            if req.batch_id is not None:
                quant_stmt = quant_stmt.where(InventoryQuant.batch_id == req.batch_id)
            else:
                quant_stmt = quant_stmt.where(InventoryQuant.batch_id.is_(None))

            if req.storage_unit_id is not None:
                quant_stmt = quant_stmt.where(
                    InventoryQuant.storage_unit_id == req.storage_unit_id
                )
            else:
                quant_stmt = quant_stmt.where(InventoryQuant.storage_unit_id.is_(None))

            quant = self._db.scalar(quant_stmt)
            if quant is None:
                raise NotFoundError(
                    "InventoryQuant",
                    f"No inventory quant found at bin {req.bin_id} for material {order_item.material.material_code}.",
                )

            # Check available stock
            physical = Decimal(quant.available_qty or 0)
            allocated = Decimal(quant.allocated_qty or 0)
            blocked = Decimal(quant.blocked_qty or 0)
            available = max(Decimal("0"), physical - allocated - blocked)

            if qty_to_reserve > available:
                bin_obj = self._db.get(Bin, req.bin_id)
                bin_code = bin_obj.bin_code if bin_obj else str(req.bin_id)
                raise ConflictError(
                    f"Insufficient available stock in bin {bin_code} for material {order_item.material.material_code}. "
                    f"Requested: {qty_to_reserve} {order_item.uom}, Available: {available} {order_item.uom} "
                    f"(Physical: {physical}, Already Reserved: {allocated}, Blocked: {blocked})."
                )

            # Update quant allocated stock (physical stays unchanged!)
            quant.allocated_qty = allocated + qty_to_reserve
            quant.last_inventory_date = datetime.utcnow().date()

            reservation_no = self._generate_reservation_no()
            res = StockReservation(
                reservation_no=reservation_no,
                warehouse_order_id=order.id,
                warehouse_order_item_id=order_item.id,
                plant_id=order.plant_id,
                warehouse_id=quant.warehouse_id,
                bin_id=req.bin_id,
                material_id=order_item.material_id,
                batch_id=req.batch_id,
                storage_unit_id=req.storage_unit_id,
                reserved_quantity=qty_to_reserve,
                issued_quantity=Decimal("0"),
                open_quantity=qty_to_reserve,
                uom=order_item.uom,
                status="RESERVED",
                remarks=req.remarks or payload.remarks,
                created_by_user_id=actor_user_id,
            )
            self._db.add(res)
            self._db.flush()

            # Create audit record
            audit = StockReservationAudit(
                stock_reservation_id=res.id,
                warehouse_order_number=order.order_number,
                material_code=order_item.material.material_code,
                action="CREATED",
                previous_status=None,
                new_status="RESERVED",
                previous_quantity=Decimal("0"),
                new_quantity=qty_to_reserve,
                change_quantity=qty_to_reserve,
                user_id=actor_user_id,
                remarks=req.remarks or "Initial reservation against order created",
            )
            self._db.add(audit)
            created_reservations.append(res)

        self._db.commit()

        # Reload with relationships
        res_ids = [r.id for r in created_reservations]
        loaded_reservations = self._db.scalars(
            select(StockReservation)
            .options(
                joinedload(StockReservation.plant),
                joinedload(StockReservation.warehouse),
                joinedload(StockReservation.bin),
                joinedload(StockReservation.material),
                joinedload(StockReservation.batch),
                joinedload(StockReservation.storage_unit),
                joinedload(StockReservation.warehouse_order_item),
                joinedload(StockReservation.created_by),
                selectinload(StockReservation.audits).joinedload(StockReservationAudit.user),
            )
            .where(StockReservation.id.in_(res_ids))
            .order_by(StockReservation.created_at.asc())
        ).all()

        return [self._serialize_reservation(r) for r in loaded_reservations]

    def list_order_reservations(
        self, order_id: uuid.UUID
    ) -> list[StockReservationPublic]:
        reservations = self._db.scalars(
            select(StockReservation)
            .options(
                joinedload(StockReservation.plant),
                joinedload(StockReservation.warehouse),
                joinedload(StockReservation.bin),
                joinedload(StockReservation.material),
                joinedload(StockReservation.batch),
                joinedload(StockReservation.storage_unit),
                joinedload(StockReservation.warehouse_order_item),
                joinedload(StockReservation.created_by),
                selectinload(StockReservation.audits).joinedload(StockReservationAudit.user),
            )
            .where(StockReservation.warehouse_order_id == order_id)
            .order_by(StockReservation.created_at.desc())
        ).all()
        return [self._serialize_reservation(r) for r in reservations]

    def list_order_reservation_audits(
        self, order_id: uuid.UUID
    ) -> list[StockReservationAuditPublic]:
        audits = self._db.scalars(
            select(StockReservationAudit)
            .join(
                StockReservation,
                StockReservation.id == StockReservationAudit.stock_reservation_id,
            )
            .options(joinedload(StockReservationAudit.user))
            .where(StockReservation.warehouse_order_id == order_id)
            .order_by(StockReservationAudit.created_at.desc())
        ).all()
        return [self._serialize_audit(a) for a in audits]

    def release_reservation(
        self,
        reservation_id: uuid.UUID,
        payload: ReleaseStockReservationRequest,
        *,
        actor_user_id: int,
    ) -> StockReservationPublic:
        res = self._db.scalar(
            select(StockReservation)
            .options(
                joinedload(StockReservation.plant),
                joinedload(StockReservation.warehouse),
                joinedload(StockReservation.bin),
                joinedload(StockReservation.material),
                joinedload(StockReservation.batch),
                joinedload(StockReservation.storage_unit),
                joinedload(StockReservation.warehouse_order_item),
                joinedload(StockReservation.warehouse_order),
                joinedload(StockReservation.created_by),
                selectinload(StockReservation.audits).joinedload(StockReservationAudit.user),
            )
            .where(StockReservation.id == reservation_id)
        )
        if res is None:
            raise NotFoundError("StockReservation", str(reservation_id))

        if res.status in ("RELEASED", "CANCELLED", "FULLY_ISSUED"):
            raise ConflictError(f"Reservation is already in {res.status} status.")

        open_qty = Decimal(res.open_quantity)
        if open_qty <= Decimal("0"):
            raise ConflictError("No open reserved quantity remaining to release.")

        qty_to_release = (
            min(Decimal(payload.quantity), open_qty)
            if payload.quantity is not None
            else open_qty
        )

        # Release quant allocation (restore available stock without physical move!)
        if res.bin_id is not None:
            quant_stmt = select(InventoryQuant).where(
                InventoryQuant.bin_id == res.bin_id,
                InventoryQuant.material_id == res.material_id,
            )
            if res.batch_id is not None:
                quant_stmt = quant_stmt.where(InventoryQuant.batch_id == res.batch_id)
            else:
                quant_stmt = quant_stmt.where(InventoryQuant.batch_id.is_(None))

            if res.storage_unit_id is not None:
                quant_stmt = quant_stmt.where(
                    InventoryQuant.storage_unit_id == res.storage_unit_id
                )
            else:
                quant_stmt = quant_stmt.where(InventoryQuant.storage_unit_id.is_(None))

            quant = self._db.scalar(quant_stmt)
            if quant is not None:
                quant.allocated_qty = max(
                    Decimal("0"), Decimal(quant.allocated_qty or 0) - qty_to_release
                )

        prev_status = res.status
        prev_open_qty = res.open_quantity
        res.open_quantity = open_qty - qty_to_release

        if res.open_quantity <= Decimal("0"):
            res.status = "RELEASED" if Decimal(res.issued_quantity or 0) == 0 else "PARTIALLY_ISSUED"
        else:
            res.status = "PARTIALLY_ISSUED" if Decimal(res.issued_quantity or 0) > 0 else "RESERVED"

        audit = StockReservationAudit(
            stock_reservation_id=res.id,
            warehouse_order_number=res.warehouse_order.order_number,
            material_code=res.material.material_code,
            action="RELEASED",
            previous_status=prev_status,
            new_status=res.status,
            previous_quantity=prev_open_qty,
            new_quantity=res.open_quantity,
            change_quantity=-qty_to_release,
            user_id=actor_user_id,
            remarks=payload.reason,
        )
        self._db.add(audit)
        self._db.commit()
        self._db.refresh(res)

        return self._serialize_reservation(res)

    def update_reservation_quantity(
        self,
        reservation_id: uuid.UUID,
        payload: UpdateStockReservationQuantityRequest,
        *,
        actor_user_id: int,
    ) -> StockReservationPublic:
        res = self._db.scalar(
            select(StockReservation)
            .options(
                joinedload(StockReservation.plant),
                joinedload(StockReservation.warehouse),
                joinedload(StockReservation.bin),
                joinedload(StockReservation.material),
                joinedload(StockReservation.batch),
                joinedload(StockReservation.storage_unit),
                joinedload(StockReservation.warehouse_order_item),
                joinedload(StockReservation.warehouse_order),
                joinedload(StockReservation.created_by),
                selectinload(StockReservation.audits).joinedload(StockReservationAudit.user),
            )
            .where(StockReservation.id == reservation_id)
        )
        if res is None:
            raise NotFoundError("StockReservation", str(reservation_id))

        if res.status in ("RELEASED", "CANCELLED", "FULLY_ISSUED"):
            raise ConflictError(f"Cannot update quantity for reservation in {res.status} status.")

        new_total_qty = Decimal(payload.new_quantity)
        issued_qty = Decimal(res.issued_quantity or 0)
        if new_total_qty < issued_qty:
            raise ConflictError(
                f"New reserved quantity ({new_total_qty}) cannot be less than already issued quantity ({issued_qty})."
            )

        old_open_qty = Decimal(res.open_quantity)
        new_open_qty = new_total_qty - issued_qty
        diff_qty = new_open_qty - old_open_qty

        # Check quant availability if increasing
        if res.bin_id is not None:
            quant_stmt = select(InventoryQuant).where(
                InventoryQuant.bin_id == res.bin_id,
                InventoryQuant.material_id == res.material_id,
            )
            if res.batch_id is not None:
                quant_stmt = quant_stmt.where(InventoryQuant.batch_id == res.batch_id)
            else:
                quant_stmt = quant_stmt.where(InventoryQuant.batch_id.is_(None))

            if res.storage_unit_id is not None:
                quant_stmt = quant_stmt.where(
                    InventoryQuant.storage_unit_id == res.storage_unit_id
                )
            else:
                quant_stmt = quant_stmt.where(InventoryQuant.storage_unit_id.is_(None))

            quant = self._db.scalar(quant_stmt)
            if quant is not None:
                if diff_qty > Decimal("0"):
                    physical = Decimal(quant.available_qty or 0)
                    allocated = Decimal(quant.allocated_qty or 0)
                    blocked = Decimal(quant.blocked_qty or 0)
                    available = max(Decimal("0"), physical - allocated - blocked)
                    if diff_qty > available:
                        raise ConflictError(
                            f"Insufficient available stock to increase reservation by {diff_qty}. Available: {available}."
                        )
                quant.allocated_qty = max(
                    Decimal("0"), Decimal(quant.allocated_qty or 0) + diff_qty
                )

        prev_status = res.status
        res.reserved_quantity = new_total_qty
        res.open_quantity = new_open_qty
        if res.open_quantity <= Decimal("0"):
            res.status = "FULLY_ISSUED" if issued_qty > 0 else "RELEASED"
        else:
            res.status = "PARTIALLY_ISSUED" if issued_qty > 0 else "RESERVED"

        audit = StockReservationAudit(
            stock_reservation_id=res.id,
            warehouse_order_number=res.warehouse_order.order_number,
            material_code=res.material.material_code,
            action="QUANTITY_CHANGED",
            previous_status=prev_status,
            new_status=res.status,
            previous_quantity=old_open_qty,
            new_quantity=new_open_qty,
            change_quantity=diff_qty,
            user_id=actor_user_id,
            remarks=payload.reason or f"Reserved quantity updated from {old_open_qty + issued_qty} to {new_total_qty}",
        )
        self._db.add(audit)
        self._db.commit()
        self._db.refresh(res)

        return self._serialize_reservation(res)


def consume_stock_reservation_on_pick(
    db: Session,
    *,
    order_item_id: uuid.UUID,
    source_bin_id: uuid.UUID,
    batch_id: uuid.UUID | None,
    storage_unit_id: uuid.UUID | None,
    picked_quantity: Decimal,
    actor_user_id: int,
) -> Decimal:
    """
    Consumes active StockReservations for an order item upon pick confirmation.
    Decrements quant.allocated_qty and reservation.open_quantity.
    Returns any remaining picked quantity that was NOT covered by reservations.
    """
    stmt = (
        select(StockReservation)
        .options(
            joinedload(StockReservation.warehouse_order),
            joinedload(StockReservation.material),
        )
        .where(
            StockReservation.warehouse_order_item_id == order_item_id,
            StockReservation.status.in_(("RESERVED", "PARTIALLY_ISSUED")),
            StockReservation.open_quantity > Decimal("0"),
        )
        .order_by(
            # Prioritize matching bin and batch
            (StockReservation.bin_id == source_bin_id).desc(),
            StockReservation.created_at.asc(),
        )
    )
    reservations = list(db.scalars(stmt))

    remaining_to_consume = picked_quantity

    for res in reservations:
        if remaining_to_consume <= Decimal("0"):
            break

        open_res = Decimal(res.open_quantity)
        consume = min(open_res, remaining_to_consume)

        res.issued_quantity = Decimal(res.issued_quantity or 0) + consume
        res.open_quantity = open_res - consume
        remaining_to_consume -= consume

        prev_status = res.status
        if res.open_quantity <= Decimal("0"):
            res.status = "FULLY_ISSUED"
            action = "FULLY_ISSUED"
        else:
            res.status = "PARTIALLY_ISSUED"
            action = "PARTIALLY_ISSUED"

        # Decrement allocated_qty on the quant where the reservation was originally placed
        if res.bin_id is not None:
            quant_stmt = select(InventoryQuant).where(
                InventoryQuant.bin_id == res.bin_id,
                InventoryQuant.material_id == res.material_id,
            )
            if res.batch_id is not None:
                quant_stmt = quant_stmt.where(InventoryQuant.batch_id == res.batch_id)
            else:
                quant_stmt = quant_stmt.where(InventoryQuant.batch_id.is_(None))

            if res.storage_unit_id is not None:
                quant_stmt = quant_stmt.where(
                    InventoryQuant.storage_unit_id == res.storage_unit_id
                )
            else:
                quant_stmt = quant_stmt.where(InventoryQuant.storage_unit_id.is_(None))

            res_quant = db.scalar(quant_stmt)
            if res_quant is not None:
                res_quant.allocated_qty = max(
                    Decimal("0"), Decimal(res_quant.allocated_qty or 0) - consume
                )

        audit = StockReservationAudit(
            stock_reservation_id=res.id,
            warehouse_order_number=res.warehouse_order.order_number,
            material_code=res.material.material_code,
            action=action,
            previous_status=prev_status,
            new_status=res.status,
            previous_quantity=open_res,
            new_quantity=res.open_quantity,
            change_quantity=-consume,
            user_id=actor_user_id,
            remarks=f"Consumed {consume} {res.uom} on issue pick confirmation",
        )
        db.add(audit)

    return remaining_to_consume
