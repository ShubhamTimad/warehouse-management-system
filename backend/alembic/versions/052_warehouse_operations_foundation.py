"""Create warehouse operations foundation tables.

Revision ID: 052
Revises: 051
Create Date: 2026-06-16
"""

from __future__ import annotations

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "052"
down_revision: str | None = "051"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "materials",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("material_code", sa.String(length=64), nullable=False),
        sa.Column("material_name", sa.String(length=255), nullable=False),
        sa.Column("material_description", sa.Text(), nullable=True),
        sa.Column("base_uom", sa.String(length=32), nullable=False),
        sa.Column("material_group", sa.String(length=64), nullable=True),
        sa.Column("is_batch_managed", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.Column("is_serial_managed", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("material_code", name="uq_materials_material_code"),
    )
    op.create_index("ix_materials_material_code", "materials", ["material_code"])

    op.create_table(
        "material_batches",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("material_id", sa.Uuid(), nullable=False),
        sa.Column("batch_code", sa.String(length=64), nullable=False),
        sa.Column("vendor_batch_code", sa.String(length=64), nullable=True),
        sa.Column("manufacturing_date", sa.Date(), nullable=True),
        sa.Column("expiry_date", sa.Date(), nullable=True),
        sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.ForeignKeyConstraint(["material_id"], ["materials.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("material_id", "batch_code", name="uq_material_batches_material_batch"),
    )
    op.create_index("ix_material_batches_material_id", "material_batches", ["material_id"])

    op.create_table(
        "suppliers",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("supplier_code", sa.String(length=64), nullable=False),
        sa.Column("supplier_name", sa.String(length=255), nullable=False),
        sa.Column("supplier_display", sa.String(length=320), nullable=True),
        sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("supplier_code", name="uq_suppliers_supplier_code"),
    )
    op.create_index("ix_suppliers_supplier_code", "suppliers", ["supplier_code"])

    op.create_table(
        "storage_units",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("su_no", sa.String(length=64), nullable=False),
        sa.Column("storage_unit_type", sa.String(length=32), nullable=True),
        sa.Column("warehouse_id", sa.Uuid(), nullable=True),
        sa.Column("current_bin_id", sa.Uuid(), nullable=True),
        sa.Column("status", sa.String(length=32), nullable=False, server_default="CREATED"),
        sa.Column("is_locked", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.Column("last_inventory_date", sa.Date(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.ForeignKeyConstraint(["current_bin_id"], ["bins.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["warehouse_id"], ["warehouses.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("su_no", name="uq_storage_units_su_no"),
    )
    op.create_index("ix_storage_units_su_no", "storage_units", ["su_no"])
    op.create_index("ix_storage_units_warehouse_id", "storage_units", ["warehouse_id"])
    op.create_index("ix_storage_units_current_bin_id", "storage_units", ["current_bin_id"])

    op.create_table(
        "movement_types",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("movement_code", sa.String(length=16), nullable=False),
        sa.Column("movement_name", sa.String(length=255), nullable=False),
        sa.Column("direction", sa.String(length=16), nullable=False),
        sa.Column("reference_type", sa.String(length=32), nullable=True),
        sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("movement_code", name="uq_movement_types_movement_code"),
    )
    op.create_index("ix_movement_types_movement_code", "movement_types", ["movement_code"])

    op.create_table(
        "warehouse_documents",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("document_no", sa.String(length=64), nullable=False),
        sa.Column("document_type", sa.String(length=32), nullable=False),
        sa.Column("status", sa.String(length=32), nullable=False, server_default="OPEN"),
        sa.Column("plant_id", sa.Integer(), nullable=False),
        sa.Column("warehouse_id", sa.Uuid(), nullable=True),
        sa.Column("source_system", sa.String(length=32), nullable=False, server_default="INTERNAL"),
        sa.Column("external_reference_no", sa.String(length=64), nullable=True),
        sa.Column("posting_date", sa.Date(), nullable=True),
        sa.Column("document_date", sa.Date(), nullable=True),
        sa.Column("supplier_id", sa.Uuid(), nullable=True),
        sa.Column("requested_by_user_id", sa.Integer(), nullable=True),
        sa.Column("approved_by_user_id", sa.Integer(), nullable=True),
        sa.Column("remarks", sa.Text(), nullable=True),
        sa.Column("meta_json", sa.JSON(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.ForeignKeyConstraint(["approved_by_user_id"], ["users.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["plant_id"], ["org_units.id"], ondelete="RESTRICT"),
        sa.ForeignKeyConstraint(["requested_by_user_id"], ["users.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["supplier_id"], ["suppliers.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["warehouse_id"], ["warehouses.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("document_no", name="uq_warehouse_documents_document_no"),
    )
    op.create_index("ix_warehouse_documents_document_no", "warehouse_documents", ["document_no"])
    op.create_index("ix_warehouse_documents_document_type", "warehouse_documents", ["document_type"])
    op.create_index("ix_warehouse_documents_status", "warehouse_documents", ["status"])

    op.create_table(
        "warehouse_document_items",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("document_id", sa.Uuid(), nullable=False),
        sa.Column("line_no", sa.Integer(), nullable=False),
        sa.Column("material_id", sa.Uuid(), nullable=False),
        sa.Column("batch_id", sa.Uuid(), nullable=True),
        sa.Column("storage_unit_id", sa.Uuid(), nullable=True),
        sa.Column("from_bin_id", sa.Uuid(), nullable=True),
        sa.Column("to_bin_id", sa.Uuid(), nullable=True),
        sa.Column("from_plant_id", sa.Integer(), nullable=True),
        sa.Column("to_plant_id", sa.Integer(), nullable=True),
        sa.Column("quantity", sa.Numeric(18, 3), nullable=False),
        sa.Column("open_quantity", sa.Numeric(18, 3), nullable=True),
        sa.Column("processed_quantity", sa.Numeric(18, 3), nullable=False, server_default="0"),
        sa.Column("uom", sa.String(length=32), nullable=False),
        sa.Column("movement_type_id", sa.Uuid(), nullable=True),
        sa.Column("external_item_ref", sa.String(length=64), nullable=True),
        sa.Column("item_text", sa.Text(), nullable=True),
        sa.Column("status", sa.String(length=32), nullable=False, server_default="OPEN"),
        sa.Column("meta_json", sa.JSON(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.ForeignKeyConstraint(["batch_id"], ["material_batches.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["document_id"], ["warehouse_documents.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["from_bin_id"], ["bins.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["from_plant_id"], ["org_units.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["material_id"], ["materials.id"], ondelete="RESTRICT"),
        sa.ForeignKeyConstraint(["movement_type_id"], ["movement_types.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["storage_unit_id"], ["storage_units.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["to_bin_id"], ["bins.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["to_plant_id"], ["org_units.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("document_id", "line_no", name="uq_warehouse_document_items_document_line"),
    )
    op.create_index("ix_warehouse_document_items_document_id", "warehouse_document_items", ["document_id"])
    op.create_index("ix_warehouse_document_items_material_id", "warehouse_document_items", ["material_id"])
    op.create_index("ix_warehouse_document_items_batch_id", "warehouse_document_items", ["batch_id"])
    op.create_index("ix_warehouse_document_items_storage_unit_id", "warehouse_document_items", ["storage_unit_id"])
    op.create_index("ix_warehouse_document_items_status", "warehouse_document_items", ["status"])

    op.create_table(
        "warehouse_tasks",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("task_no", sa.String(length=64), nullable=False),
        sa.Column("task_type", sa.String(length=32), nullable=False),
        sa.Column("status", sa.String(length=32), nullable=False, server_default="OPEN"),
        sa.Column("document_id", sa.Uuid(), nullable=True),
        sa.Column("document_item_id", sa.Uuid(), nullable=True),
        sa.Column("warehouse_id", sa.Uuid(), nullable=True),
        sa.Column("from_bin_id", sa.Uuid(), nullable=True),
        sa.Column("to_bin_id", sa.Uuid(), nullable=True),
        sa.Column("material_id", sa.Uuid(), nullable=True),
        sa.Column("batch_id", sa.Uuid(), nullable=True),
        sa.Column("storage_unit_id", sa.Uuid(), nullable=True),
        sa.Column("planned_qty", sa.Numeric(18, 3), nullable=False),
        sa.Column("confirmed_qty", sa.Numeric(18, 3), nullable=False, server_default="0"),
        sa.Column("uom", sa.String(length=32), nullable=False),
        sa.Column("assigned_to_user_id", sa.Integer(), nullable=True),
        sa.Column("priority", sa.String(length=16), nullable=False, server_default="MEDIUM"),
        sa.Column("due_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("confirmed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("confirmed_by_user_id", sa.Integer(), nullable=True),
        sa.Column("exception_code", sa.String(length=32), nullable=True),
        sa.Column("exception_note", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.ForeignKeyConstraint(["assigned_to_user_id"], ["users.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["batch_id"], ["material_batches.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["confirmed_by_user_id"], ["users.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["document_id"], ["warehouse_documents.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["document_item_id"], ["warehouse_document_items.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["from_bin_id"], ["bins.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["material_id"], ["materials.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["storage_unit_id"], ["storage_units.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["to_bin_id"], ["bins.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["warehouse_id"], ["warehouses.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("task_no", name="uq_warehouse_tasks_task_no"),
    )
    op.create_index("ix_warehouse_tasks_task_no", "warehouse_tasks", ["task_no"])
    op.create_index("ix_warehouse_tasks_task_type", "warehouse_tasks", ["task_type"])
    op.create_index("ix_warehouse_tasks_status", "warehouse_tasks", ["status"])
    op.create_index("ix_warehouse_tasks_document_id", "warehouse_tasks", ["document_id"])
    op.create_index("ix_warehouse_tasks_document_item_id", "warehouse_tasks", ["document_item_id"])

    op.create_table(
        "warehouse_task_scans",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("task_id", sa.Uuid(), nullable=False),
        sa.Column("scan_type", sa.String(length=32), nullable=False),
        sa.Column("scan_value", sa.String(length=255), nullable=False),
        sa.Column("is_valid", sa.Boolean(), nullable=False),
        sa.Column("message", sa.Text(), nullable=True),
        sa.Column("scanned_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("scanned_by_user_id", sa.Integer(), nullable=True),
        sa.ForeignKeyConstraint(["scanned_by_user_id"], ["users.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["task_id"], ["warehouse_tasks.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_warehouse_task_scans_task_id", "warehouse_task_scans", ["task_id"])

    op.create_table(
        "warehouse_labels",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("label_no", sa.String(length=64), nullable=False),
        sa.Column("document_id", sa.Uuid(), nullable=True),
        sa.Column("document_item_id", sa.Uuid(), nullable=True),
        sa.Column("storage_unit_id", sa.Uuid(), nullable=True),
        sa.Column("material_id", sa.Uuid(), nullable=False),
        sa.Column("batch_id", sa.Uuid(), nullable=True),
        sa.Column("quantity", sa.Numeric(18, 3), nullable=False),
        sa.Column("uom", sa.String(length=32), nullable=False),
        sa.Column("print_count", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("last_printed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("last_printed_by_user_id", sa.Integer(), nullable=True),
        sa.Column("last_reprint_reason", sa.Text(), nullable=True),
        sa.Column("status", sa.String(length=32), nullable=False, server_default="ACTIVE"),
        sa.Column("qr_payload", sa.JSON(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.ForeignKeyConstraint(["batch_id"], ["material_batches.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["document_id"], ["warehouse_documents.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["document_item_id"], ["warehouse_document_items.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["last_printed_by_user_id"], ["users.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["material_id"], ["materials.id"], ondelete="RESTRICT"),
        sa.ForeignKeyConstraint(["storage_unit_id"], ["storage_units.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("label_no", name="uq_warehouse_labels_label_no"),
    )
    op.create_index("ix_warehouse_labels_label_no", "warehouse_labels", ["label_no"])
    op.create_index("ix_warehouse_labels_document_id", "warehouse_labels", ["document_id"])
    op.create_index("ix_warehouse_labels_document_item_id", "warehouse_labels", ["document_item_id"])

    op.create_table(
        "physical_inventory_documents",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("pi_no", sa.String(length=64), nullable=False),
        sa.Column("plant_id", sa.Integer(), nullable=False),
        sa.Column("warehouse_id", sa.Uuid(), nullable=False),
        sa.Column("status", sa.String(length=32), nullable=False, server_default="OPEN"),
        sa.Column("freeze_book_qty", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("count_due_date", sa.Date(), nullable=True),
        sa.Column("created_by_user_id", sa.Integer(), nullable=True),
        sa.Column("verified_by_user_id", sa.Integer(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.ForeignKeyConstraint(["created_by_user_id"], ["users.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["plant_id"], ["org_units.id"], ondelete="RESTRICT"),
        sa.ForeignKeyConstraint(["verified_by_user_id"], ["users.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["warehouse_id"], ["warehouses.id"], ondelete="RESTRICT"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("pi_no", name="uq_physical_inventory_documents_pi_no"),
    )
    op.create_index("ix_physical_inventory_documents_pi_no", "physical_inventory_documents", ["pi_no"])

    op.create_table(
        "physical_inventory_items",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("document_id", sa.Uuid(), nullable=False),
        sa.Column("bin_id", sa.Uuid(), nullable=False),
        sa.Column("material_id", sa.Uuid(), nullable=False),
        sa.Column("batch_id", sa.Uuid(), nullable=True),
        sa.Column("storage_unit_id", sa.Uuid(), nullable=True),
        sa.Column("book_qty", sa.Numeric(18, 3), nullable=False),
        sa.Column("counted_qty", sa.Numeric(18, 3), nullable=True),
        sa.Column("variance_qty", sa.Numeric(18, 3), nullable=True),
        sa.Column("uom", sa.String(length=32), nullable=False),
        sa.Column("count_status", sa.String(length=32), nullable=False, server_default="OPEN"),
        sa.Column("counted_by_user_id", sa.Integer(), nullable=True),
        sa.Column("counted_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("verified_by_user_id", sa.Integer(), nullable=True),
        sa.Column("verified_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("remarks", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.ForeignKeyConstraint(["batch_id"], ["material_batches.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["bin_id"], ["bins.id"], ondelete="RESTRICT"),
        sa.ForeignKeyConstraint(["counted_by_user_id"], ["users.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["document_id"], ["physical_inventory_documents.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["material_id"], ["materials.id"], ondelete="RESTRICT"),
        sa.ForeignKeyConstraint(["storage_unit_id"], ["storage_units.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["verified_by_user_id"], ["users.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_physical_inventory_items_document_id", "physical_inventory_items", ["document_id"])
    op.create_index("ix_physical_inventory_items_bin_id", "physical_inventory_items", ["bin_id"])
    op.create_index("ix_physical_inventory_items_material_id", "physical_inventory_items", ["material_id"])

    op.create_table(
        "inventory_quants",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("plant_id", sa.Integer(), nullable=False),
        sa.Column("warehouse_id", sa.Uuid(), nullable=False),
        sa.Column("storage_location_id", sa.Uuid(), nullable=False),
        sa.Column("storage_type_id", sa.Uuid(), nullable=True),
        sa.Column("bin_id", sa.Uuid(), nullable=True),
        sa.Column("material_id", sa.Uuid(), nullable=False),
        sa.Column("batch_id", sa.Uuid(), nullable=True),
        sa.Column("storage_unit_id", sa.Uuid(), nullable=True),
        sa.Column("supplier_id", sa.Uuid(), nullable=True),
        sa.Column("stock_category", sa.String(length=32), nullable=True),
        sa.Column("special_stock_indicator", sa.String(length=16), nullable=True),
        sa.Column("available_qty", sa.Numeric(18, 3), nullable=False, server_default="0"),
        sa.Column("allocated_qty", sa.Numeric(18, 3), nullable=False, server_default="0"),
        sa.Column("blocked_qty", sa.Numeric(18, 3), nullable=False, server_default="0"),
        sa.Column("uom", sa.String(length=32), nullable=False),
        sa.Column("last_inventory_date", sa.Date(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.ForeignKeyConstraint(["batch_id"], ["material_batches.id"], ondelete="RESTRICT"),
        sa.ForeignKeyConstraint(["bin_id"], ["bins.id"], ondelete="RESTRICT"),
        sa.ForeignKeyConstraint(["material_id"], ["materials.id"], ondelete="RESTRICT"),
        sa.ForeignKeyConstraint(["plant_id"], ["org_units.id"], ondelete="RESTRICT"),
        sa.ForeignKeyConstraint(["storage_location_id"], ["storage_locations.id"], ondelete="RESTRICT"),
        sa.ForeignKeyConstraint(["storage_type_id"], ["storage_types.id"], ondelete="RESTRICT"),
        sa.ForeignKeyConstraint(["storage_unit_id"], ["storage_units.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["supplier_id"], ["suppliers.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["warehouse_id"], ["warehouses.id"], ondelete="RESTRICT"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint(
            "bin_id",
            "material_id",
            "batch_id",
            "storage_unit_id",
            "stock_category",
            "special_stock_indicator",
            name="uq_inventory_quants_grain",
        ),
    )
    op.create_index("ix_inventory_quants_plant_id", "inventory_quants", ["plant_id"])
    op.create_index("ix_inventory_quants_warehouse_id", "inventory_quants", ["warehouse_id"])
    op.create_index("ix_inventory_quants_storage_location_id", "inventory_quants", ["storage_location_id"])
    op.create_index("ix_inventory_quants_storage_type_id", "inventory_quants", ["storage_type_id"])
    op.create_index("ix_inventory_quants_bin_id", "inventory_quants", ["bin_id"])
    op.create_index("ix_inventory_quants_material_id", "inventory_quants", ["material_id"])
    op.create_index("ix_inventory_quants_batch_id", "inventory_quants", ["batch_id"])
    op.create_index("ix_inventory_quants_storage_unit_id", "inventory_quants", ["storage_unit_id"])
    op.create_index("ix_inventory_quants_supplier_id", "inventory_quants", ["supplier_id"])

    op.create_table(
        "inventory_transactions",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("transaction_no", sa.String(length=64), nullable=False),
        sa.Column("movement_type_id", sa.Uuid(), nullable=True),
        sa.Column("transaction_type", sa.String(length=32), nullable=False),
        sa.Column("reference_document_type", sa.String(length=32), nullable=True),
        sa.Column("reference_document_no", sa.String(length=64), nullable=True),
        sa.Column("reference_item_no", sa.String(length=32), nullable=True),
        sa.Column("plant_id", sa.Integer(), nullable=False),
        sa.Column("warehouse_id", sa.Uuid(), nullable=False),
        sa.Column("from_bin_id", sa.Uuid(), nullable=True),
        sa.Column("to_bin_id", sa.Uuid(), nullable=True),
        sa.Column("from_storage_unit_id", sa.Uuid(), nullable=True),
        sa.Column("to_storage_unit_id", sa.Uuid(), nullable=True),
        sa.Column("material_id", sa.Uuid(), nullable=False),
        sa.Column("batch_id", sa.Uuid(), nullable=True),
        sa.Column("quantity", sa.Numeric(18, 3), nullable=False),
        sa.Column("uom", sa.String(length=32), nullable=False),
        sa.Column("posting_date", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("performed_by", sa.Integer(), nullable=True),
        sa.Column("status", sa.String(length=32), nullable=False, server_default="POSTED"),
        sa.Column("remarks", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.ForeignKeyConstraint(["batch_id"], ["material_batches.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["from_bin_id"], ["bins.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["from_storage_unit_id"], ["storage_units.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["material_id"], ["materials.id"], ondelete="RESTRICT"),
        sa.ForeignKeyConstraint(["movement_type_id"], ["movement_types.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["performed_by"], ["users.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["plant_id"], ["org_units.id"], ondelete="RESTRICT"),
        sa.ForeignKeyConstraint(["to_bin_id"], ["bins.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["to_storage_unit_id"], ["storage_units.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["warehouse_id"], ["warehouses.id"], ondelete="RESTRICT"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("transaction_no", name="uq_inventory_transactions_transaction_no"),
    )
    op.create_index("ix_inventory_transactions_transaction_no", "inventory_transactions", ["transaction_no"])
    op.create_index("ix_inventory_transactions_movement_type_id", "inventory_transactions", ["movement_type_id"])
    op.create_index("ix_inventory_transactions_plant_id", "inventory_transactions", ["plant_id"])
    op.create_index("ix_inventory_transactions_warehouse_id", "inventory_transactions", ["warehouse_id"])
    op.create_index("ix_inventory_transactions_material_id", "inventory_transactions", ["material_id"])
    op.create_index("ix_inventory_transactions_batch_id", "inventory_transactions", ["batch_id"])
    op.create_index("ix_inventory_transactions_performed_by", "inventory_transactions", ["performed_by"])


def downgrade() -> None:
    op.drop_index("ix_inventory_transactions_performed_by", table_name="inventory_transactions")
    op.drop_index("ix_inventory_transactions_batch_id", table_name="inventory_transactions")
    op.drop_index("ix_inventory_transactions_material_id", table_name="inventory_transactions")
    op.drop_index("ix_inventory_transactions_warehouse_id", table_name="inventory_transactions")
    op.drop_index("ix_inventory_transactions_plant_id", table_name="inventory_transactions")
    op.drop_index("ix_inventory_transactions_movement_type_id", table_name="inventory_transactions")
    op.drop_index("ix_inventory_transactions_transaction_no", table_name="inventory_transactions")
    op.drop_table("inventory_transactions")

    op.drop_index("ix_inventory_quants_supplier_id", table_name="inventory_quants")
    op.drop_index("ix_inventory_quants_storage_unit_id", table_name="inventory_quants")
    op.drop_index("ix_inventory_quants_batch_id", table_name="inventory_quants")
    op.drop_index("ix_inventory_quants_material_id", table_name="inventory_quants")
    op.drop_index("ix_inventory_quants_bin_id", table_name="inventory_quants")
    op.drop_index("ix_inventory_quants_storage_type_id", table_name="inventory_quants")
    op.drop_index("ix_inventory_quants_storage_location_id", table_name="inventory_quants")
    op.drop_index("ix_inventory_quants_warehouse_id", table_name="inventory_quants")
    op.drop_index("ix_inventory_quants_plant_id", table_name="inventory_quants")
    op.drop_table("inventory_quants")

    op.drop_index("ix_physical_inventory_items_material_id", table_name="physical_inventory_items")
    op.drop_index("ix_physical_inventory_items_bin_id", table_name="physical_inventory_items")
    op.drop_index("ix_physical_inventory_items_document_id", table_name="physical_inventory_items")
    op.drop_table("physical_inventory_items")

    op.drop_index("ix_physical_inventory_documents_pi_no", table_name="physical_inventory_documents")
    op.drop_table("physical_inventory_documents")

    op.drop_index("ix_warehouse_labels_document_item_id", table_name="warehouse_labels")
    op.drop_index("ix_warehouse_labels_document_id", table_name="warehouse_labels")
    op.drop_index("ix_warehouse_labels_label_no", table_name="warehouse_labels")
    op.drop_table("warehouse_labels")

    op.drop_index("ix_warehouse_task_scans_task_id", table_name="warehouse_task_scans")
    op.drop_table("warehouse_task_scans")

    op.drop_index("ix_warehouse_tasks_document_item_id", table_name="warehouse_tasks")
    op.drop_index("ix_warehouse_tasks_document_id", table_name="warehouse_tasks")
    op.drop_index("ix_warehouse_tasks_status", table_name="warehouse_tasks")
    op.drop_index("ix_warehouse_tasks_task_type", table_name="warehouse_tasks")
    op.drop_index("ix_warehouse_tasks_task_no", table_name="warehouse_tasks")
    op.drop_table("warehouse_tasks")

    op.drop_index("ix_warehouse_document_items_status", table_name="warehouse_document_items")
    op.drop_index("ix_warehouse_document_items_storage_unit_id", table_name="warehouse_document_items")
    op.drop_index("ix_warehouse_document_items_batch_id", table_name="warehouse_document_items")
    op.drop_index("ix_warehouse_document_items_material_id", table_name="warehouse_document_items")
    op.drop_index("ix_warehouse_document_items_document_id", table_name="warehouse_document_items")
    op.drop_table("warehouse_document_items")

    op.drop_index("ix_warehouse_documents_status", table_name="warehouse_documents")
    op.drop_index("ix_warehouse_documents_document_type", table_name="warehouse_documents")
    op.drop_index("ix_warehouse_documents_document_no", table_name="warehouse_documents")
    op.drop_table("warehouse_documents")

    op.drop_index("ix_movement_types_movement_code", table_name="movement_types")
    op.drop_table("movement_types")

    op.drop_index("ix_storage_units_current_bin_id", table_name="storage_units")
    op.drop_index("ix_storage_units_warehouse_id", table_name="storage_units")
    op.drop_index("ix_storage_units_su_no", table_name="storage_units")
    op.drop_table("storage_units")

    op.drop_index("ix_suppliers_supplier_code", table_name="suppliers")
    op.drop_table("suppliers")

    op.drop_index("ix_material_batches_material_id", table_name="material_batches")
    op.drop_table("material_batches")

    op.drop_index("ix_materials_material_code", table_name="materials")
    op.drop_table("materials")

