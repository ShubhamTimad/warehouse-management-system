from __future__ import annotations

import uuid
from decimal import Decimal

from sqlalchemy import Select, func, or_, select
from sqlalchemy.orm import Session, joinedload, selectinload

from modules.errors import ConflictError, NotFoundError
from modules.platform.org_units.model import OrgUnit
from modules.platform.purchase_orders.model import PurchaseOrder, PurchaseOrderItem
from modules.platform.purchase_orders.schema import (
    PurchaseOrderCreate,
    PurchaseOrderFormMaterialPublic,
    PurchaseOrderFormOptionsPublic,
    PurchaseOrderFormPlantPublic,
    PurchaseOrderFormSupplierPublic,
    PurchaseOrderFormWarehousePublic,
    PurchaseOrderItemPublic,
    PurchaseOrderPublic,
)
from modules.platform.warehouse.model import Warehouse
from modules.warehouse.model import Material, Supplier


class PurchaseOrderService:
    def __init__(self, db: Session) -> None:
        self._db = db

    def _get_plant(self, plant_id: int) -> OrgUnit:
        plant = self._db.get(OrgUnit, plant_id)
        if plant is None or plant.type != "PLANT":
            raise NotFoundError("Plant", str(plant_id))
        return plant

    def _get_warehouse(self, warehouse_id: uuid.UUID) -> Warehouse:
        warehouse = self._db.get(Warehouse, warehouse_id)
        if warehouse is None:
            raise NotFoundError("Warehouse", str(warehouse_id))
        return warehouse

    def _get_supplier_by_code(self, supplier_code: str) -> Supplier | None:
        return self._db.scalar(select(Supplier).where(Supplier.supplier_code == supplier_code))

    def _get_material_by_code(self, material_code: str) -> Material | None:
        return self._db.scalar(select(Material).where(Material.material_code == material_code))

    def _ensure_purchase_order_number_available(self, po_number: str) -> None:
        existing = self._db.scalar(select(PurchaseOrder.id).where(PurchaseOrder.po_number == po_number))
        if existing is not None:
            raise ConflictError(f"Purchase order {po_number} already exists.")

    def _ensure_supplier(self, supplier_code: str, supplier_name: str | None) -> Supplier:
        supplier = self._get_supplier_by_code(supplier_code)
        if supplier is not None:
            return supplier
        if supplier_name is None:
            raise ValueError(f"supplier_name is required when supplier_code {supplier_code} does not exist.")
        supplier = Supplier(
            supplier_code=supplier_code,
            supplier_name=supplier_name,
            supplier_display=f"{supplier_code} - {supplier_name}",
            is_active=True,
        )
        self._db.add(supplier)
        self._db.flush()
        return supplier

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
            raise ValueError(
                f"material_name is required when material_code {row.material_code} does not exist."
            )
        material = Material(
            material_code=row.material_code,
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

    def _base_query(self) -> Select[tuple[PurchaseOrder]]:
        return (
            select(PurchaseOrder)
            .options(
                joinedload(PurchaseOrder.plant),
                joinedload(PurchaseOrder.warehouse),
                joinedload(PurchaseOrder.supplier),
                selectinload(PurchaseOrder.items).joinedload(PurchaseOrderItem.material),
            )
        )

    def _refresh_status(self, purchase_order: PurchaseOrder) -> None:
        items = list(purchase_order.items)
        if not items:
            purchase_order.status = "OPEN"
            return
        if all(item.open_quantity <= Decimal("0") for item in items):
            purchase_order.status = "RECEIVED"
            return
        if any(item.received_quantity > Decimal("0") for item in items):
            purchase_order.status = "PARTIAL"
            return
        purchase_order.status = "OPEN"

    def _serialize_item(self, item: PurchaseOrderItem) -> PurchaseOrderItemPublic:
        return PurchaseOrderItemPublic(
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
            received_quantity=item.received_quantity,
            open_quantity=item.open_quantity,
            uom=item.uom,
            item_text=item.item_text,
        )

    def _serialize_purchase_order(self, purchase_order: PurchaseOrder) -> PurchaseOrderPublic:
        items = [self._serialize_item(item) for item in sorted(purchase_order.items, key=lambda row: row.line_no)]
        return PurchaseOrderPublic(
            id=purchase_order.id,
            po_number=purchase_order.po_number,
            po_date=purchase_order.po_date,
            plant_id=purchase_order.plant_id,
            plant_code=purchase_order.plant.code if purchase_order.plant is not None else None,
            plant_name=purchase_order.plant.name if purchase_order.plant is not None else None,
            warehouse_id=purchase_order.warehouse_id,
            warehouse_code=purchase_order.warehouse.warehouse_code if purchase_order.warehouse is not None else None,
            warehouse_name=purchase_order.warehouse.warehouse_name if purchase_order.warehouse is not None else None,
            supplier_id=purchase_order.supplier_id,
            supplier_code=purchase_order.supplier.supplier_code,
            supplier_name=purchase_order.supplier.supplier_name,
            status=purchase_order.status,
            remarks=purchase_order.remarks,
            is_active=purchase_order.is_active,
            item_count=len(items),
            open_item_count=sum(1 for item in items if item.open_quantity > Decimal("0")),
            created_at=purchase_order.created_at,
            updated_at=purchase_order.updated_at,
            items=items,
        )

    def create_purchase_order(self, payload: PurchaseOrderCreate) -> PurchaseOrderPublic:
        self._ensure_purchase_order_number_available(payload.po_number)
        plant = self._get_plant(payload.plant_id)
        warehouse = None
        if payload.warehouse_id is not None:
            warehouse = self._get_warehouse(payload.warehouse_id)
            if warehouse.plant_id != plant.id:
                raise ValueError("Selected warehouse does not belong to the selected plant.")
        supplier = self._ensure_supplier(payload.supplier_code, payload.supplier_name)

        purchase_order = PurchaseOrder(
            po_number=payload.po_number,
            po_date=payload.po_date,
            plant_id=plant.id,
            warehouse_id=warehouse.id if warehouse is not None else None,
            supplier_id=supplier.id,
            status="OPEN",
            remarks=payload.remarks,
            is_active=True,
        )
        self._db.add(purchase_order)
        self._db.flush()

        used_line_numbers: set[int] = set()
        for index, row in enumerate(payload.items, start=1):
            line_no = index * 10
            while line_no in used_line_numbers:
                line_no += 10
            used_line_numbers.add(line_no)
            material = self._ensure_material(row)
            item = PurchaseOrderItem(
                purchase_order_id=purchase_order.id,
                line_no=line_no,
                material_id=material.id,
                quantity=row.quantity,
                received_quantity=Decimal("0"),
                open_quantity=row.quantity,
                uom=row.uom,
                item_text=row.item_text,
            )
            self._db.add(item)

        self._db.flush()
        self._db.refresh(purchase_order)
        self._refresh_status(purchase_order)
        self._db.commit()
        created = self.get_purchase_order(purchase_order.id)
        return self._serialize_purchase_order(created)

    def get_purchase_order(self, purchase_order_id: uuid.UUID) -> PurchaseOrder:
        purchase_order = self._db.scalar(
            self._base_query().where(PurchaseOrder.id == purchase_order_id)
        )
        if purchase_order is None:
            raise NotFoundError("PurchaseOrder", str(purchase_order_id))
        return purchase_order

    def list_purchase_orders(
        self,
        *,
        skip: int = 0,
        limit: int = 50,
        plant_id: int | None = None,
        warehouse_id: uuid.UUID | None = None,
        status: str | None = None,
        search: str | None = None,
    ) -> tuple[list[PurchaseOrderPublic], int]:
        filters = []
        if plant_id is not None:
            filters.append(PurchaseOrder.plant_id == plant_id)
        if warehouse_id is not None:
            filters.append(PurchaseOrder.warehouse_id == warehouse_id)
        if status is not None:
            filters.append(PurchaseOrder.status == status.strip().upper())
        if search:
            normalized = f"%{search.strip()}%"
            filters.append(
                or_(
                    PurchaseOrder.po_number.ilike(normalized),
                    Supplier.supplier_code.ilike(normalized),
                    Supplier.supplier_name.ilike(normalized),
                )
            )

        count_stmt = select(func.count()).select_from(PurchaseOrder).join(PurchaseOrder.supplier)
        list_stmt = self._base_query().join(PurchaseOrder.supplier)

        if filters:
            count_stmt = count_stmt.where(*filters)
            list_stmt = list_stmt.where(*filters)

        total = int(self._db.scalar(count_stmt) or 0)
        purchase_orders = self._db.scalars(
            list_stmt.order_by(PurchaseOrder.po_date.desc(), PurchaseOrder.po_number.desc()).offset(skip).limit(limit)
        ).all()
        return [self._serialize_purchase_order(purchase_order) for purchase_order in purchase_orders], total

    def build_form_options(self) -> PurchaseOrderFormOptionsPublic:
        plants = self._db.scalars(
            select(OrgUnit).where(OrgUnit.type == "PLANT").order_by(OrgUnit.code.asc())
        ).all()
        warehouses = self._db.scalars(
            select(Warehouse).options(joinedload(Warehouse.plant)).order_by(Warehouse.warehouse_code.asc())
        ).all()
        suppliers = self._db.scalars(
            select(Supplier).where(Supplier.is_active.is_(True)).order_by(Supplier.supplier_code.asc())
        ).all()
        materials = self._db.scalars(
            select(Material).where(Material.is_active.is_(True)).order_by(Material.material_code.asc()).limit(400)
        ).all()
        return PurchaseOrderFormOptionsPublic(
            plants=[PurchaseOrderFormPlantPublic.model_validate(plant) for plant in plants],
            warehouses=[
                PurchaseOrderFormWarehousePublic(
                    id=warehouse.id,
                    warehouse_code=warehouse.warehouse_code,
                    warehouse_name=warehouse.warehouse_name,
                    plant_id=warehouse.plant_id,
                    plant_code=warehouse.plant.code if warehouse.plant is not None else None,
                )
                for warehouse in warehouses
            ],
            suppliers=[PurchaseOrderFormSupplierPublic.model_validate(supplier) for supplier in suppliers],
            materials=[PurchaseOrderFormMaterialPublic.model_validate(material) for material in materials],
        )

    def apply_goods_receipt(
        self,
        *,
        po_number: str,
        items: list[tuple[uuid.UUID | None, uuid.UUID, Decimal]],
    ) -> None:
        purchase_order = self._db.scalar(
            self._base_query().where(PurchaseOrder.po_number == po_number.strip().upper())
        )
        if purchase_order is None:
            return

        items_by_id = {item.id: item for item in purchase_order.items}
        items_by_material: dict[uuid.UUID, list[PurchaseOrderItem]] = {}
        for item in purchase_order.items:
            items_by_material.setdefault(item.material_id, []).append(item)
        for item_list in items_by_material.values():
            item_list.sort(key=lambda row: row.line_no)

        for po_item_id, material_id, quantity in items:
            target_item = items_by_id.get(po_item_id) if po_item_id is not None else None
            if target_item is None:
                candidates = items_by_material.get(material_id, [])
                target_item = next((candidate for candidate in candidates if candidate.open_quantity > Decimal("0")), None)
                if target_item is None and candidates:
                    target_item = candidates[0]
            if target_item is None:
                continue
            target_item.received_quantity = (target_item.received_quantity or Decimal("0")) + quantity
            remaining = target_item.quantity - target_item.received_quantity
            target_item.open_quantity = remaining if remaining > Decimal("0") else Decimal("0")

        self._refresh_status(purchase_order)

