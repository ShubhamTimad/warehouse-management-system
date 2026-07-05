from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel


class WorkspaceDashboardHierarchySummary(BaseModel):
    warehouses_total: int
    warehouses_active: int
    storage_locations_total: int
    storage_locations_active: int
    storage_types_total: int
    storage_types_active: int
    bins_total: int
    bins_active: int
    occupied_bins_total: int
    empty_bins_total: int


class WorkspaceDashboardMasterDataSummary(BaseModel):
    users_total: int
    users_active: int
    materials_total: int
    materials_active: int
    suppliers_total: int
    suppliers_active: int
    storage_units_total: int
    storage_units_locked: int


class WorkspaceDashboardStockSummary(BaseModel):
    stock_positions_total: int
    materials_in_stock_total: int
    batches_in_stock_total: int
    storage_units_in_stock_total: int
    available_qty_total: str
    allocated_qty_total: str
    blocked_qty_total: str


class WorkspaceDashboardOperationsSummary(BaseModel):
    pending_labels_total: int
    goods_receipts_total: int
    open_goods_receipts_total: int
    putaway_tasks_open: int
    issue_tasks_open: int
    transfer_documents_open: int
    return_documents_open: int
    inventory_counts_open: int


class WorkspaceDashboardSummary(BaseModel):
    generated_at: datetime
    hierarchy: WorkspaceDashboardHierarchySummary
    master_data: WorkspaceDashboardMasterDataSummary
    stock: WorkspaceDashboardStockSummary
    operations: WorkspaceDashboardOperationsSummary
