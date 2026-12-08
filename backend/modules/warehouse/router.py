from __future__ import annotations

from fastapi import APIRouter

from modules.warehouse.routers.goods_receipts_router import router as goods_receipts_router
from modules.warehouse.routers.inventory_router import router as inventory_router
from modules.warehouse.routers.issues_router import router as issues_router
from modules.warehouse.routers.labels_router import router as labels_router
from modules.warehouse.routers.materials_router import router as materials_router
from modules.warehouse.routers.inventory_count_router import router as inventory_count_router
from modules.warehouse.routers.physical_scan_router import router as physical_scan_router
from modules.warehouse.orders.router import router as orders_router
from modules.warehouse.reservations.router import router as reservations_router
from modules.warehouse.routers.putaway_router import router as putaway_router
from modules.warehouse.routers.quality_inspections_router import router as quality_inspections_router
from modules.warehouse.routers.returns_router import router as returns_router
from modules.warehouse.routers.storage_units_router import router as storage_units_router
from modules.warehouse.routers.supplier_returns_router import router as supplier_returns_router
from modules.warehouse.routers.suppliers_router import router as suppliers_router
from modules.warehouse.routers.tasks_router import router as tasks_router
from modules.warehouse.routers.transfers_router import router as transfers_router
from modules.warehouse.routers.utils_router import router as utils_router
from modules.warehouse.routers.sap_router import router as sap_router
from modules.warehouse.routers.drafts_router import router as drafts_router
from modules.warehouse.routers.ops_reports_router import router as ops_reports_router
from modules.warehouse.integration.router import router as integration_router

router = APIRouter(prefix="/warehouse")
router.include_router(inventory_router)
router.include_router(materials_router)
router.include_router(suppliers_router)
router.include_router(storage_units_router)
router.include_router(goods_receipts_router)
router.include_router(quality_inspections_router)
router.include_router(sap_router)
router.include_router(integration_router)
router.include_router(putaway_router)
router.include_router(drafts_router)
router.include_router(labels_router)
router.include_router(issues_router)
router.include_router(orders_router)
router.include_router(reservations_router)
router.include_router(tasks_router)
router.include_router(returns_router)
router.include_router(supplier_returns_router)
router.include_router(transfers_router)
router.include_router(inventory_count_router)
router.include_router(physical_scan_router)
router.include_router(ops_reports_router)
router.include_router(utils_router)

from modules.warehouse.routers.transfer_orders_router import router as transfer_orders_router
router.include_router(transfer_orders_router)
