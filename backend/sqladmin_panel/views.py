from __future__ import annotations

from typing import Any

from sqladmin import ModelView
from sqlalchemy.orm import RelationshipProperty

from db.base import Base

# Ensure every mapped model is registered on Base.metadata.
import db.models  # noqa: F401
from modules.platform.approvals.model import TaskAuditLog, TaskComment  # noqa: F401
from modules.platform.emails.model import (  # noqa: F401
    EmailLog,
    EmailTemplate,
    EmailTemplateMapping,
)
from modules.platform.purchase_orders.model import PurchaseOrder, PurchaseOrderItem  # noqa: F401
from modules.platform.users.model import User
from modules.warehouse.model import (  # noqa: F401
    PhysicalScanLine,
    PhysicalScanSession,
    QualityInspection,
    WarehouseCodeScanHistory,
    WarehouseDraft,
    WarehouseLabelEvent,
)
from modules.warehouse.orders.model import WarehouseOrder, WarehouseOrderItem  # noqa: F401
from modules.warehouse.orders.stock_reservation_model import (  # noqa: F401
    StockReservation,
    StockReservationAudit,
)
from modules.warehouse.reservations.model import (  # noqa: F401
    WarehouseReservation,
    WarehouseReservationItem,
)

# category -> models that belong there (by class name). Everything else falls under "Other".
_CATEGORY_BY_MODEL: dict[str, str] = {
    # Masters
    "OrgUnit": "Masters",
    "Warehouse": "Masters",
    "StorageLocation": "Masters",
    "Rack": "Masters",
    "Bin": "Masters",
    "Material": "Masters",
    "MaterialBatch": "Masters",
    "MaterialSerial": "Masters",
    "Supplier": "Masters",
    "MovementType": "Masters",
    "StorageUnit": "Masters",
    # Access / platform
    "User": "Access",
    "Role": "Access",
    "Permission": "Access",
    "Feature": "Access",
    "UserSession": "Access",
    "PasswordResetToken": "Access",
    "AuthPolicy": "Access",
    "UserMfa": "Access",
    "MfaChallenge": "Access",
    "MfaSetupToken": "Access",
    "Setting": "Platform",
    "AuditLog": "Platform",
    "RbacAuditLog": "Platform",
    "RbacCompanyPermissionVersion": "Platform",
    "RbacUserPermissionVersion": "Platform",
    "EmailTemplate": "Platform",
    "EmailTemplateMapping": "Platform",
    "EmailLog": "Platform",
    # Approvals
    "ApprovalWorkflow": "Approvals",
    "ApprovalWorkflowMapping": "Approvals",
    "ApprovalStep": "Approvals",
    "ApprovalRequest": "Approvals",
    "ApprovalTask": "Approvals",
    "ApprovalAction": "Approvals",
    "TaskComment": "Approvals",
    "TaskAuditLog": "Approvals",
    # Purchasing
    "PurchaseOrder": "Purchasing",
    "PurchaseOrderItem": "Purchasing",
    # Inventory / warehouse ops
    "InventoryQuant": "Inventory",
    "InventoryTransaction": "Inventory",
    "WarehouseDocument": "Documents",
    "WarehouseDocumentItem": "Documents",
    "WarehouseTask": "Documents",
    "WarehouseTaskScan": "Documents",
    "WarehouseLabel": "Labels",
    "WarehouseLabelEvent": "Labels",
    "WarehouseCodeScanHistory": "Labels",
    "WarehouseDraft": "Documents",
    "QualityInspection": "Quality",
    "PhysicalInventoryDocument": "Physical Inventory",
    "PhysicalInventoryItem": "Physical Inventory",
    "PhysicalScanSession": "Physical Inventory",
    "PhysicalScanLine": "Physical Inventory",
    "WarehouseOrder": "Orders",
    "WarehouseOrderItem": "Orders",
    "StockReservation": "Orders",
    "StockReservationAudit": "Orders",
    "WarehouseReservation": "Reservations",
    "WarehouseReservationItem": "Reservations",
}

_SENSITIVE_COLUMN_NAMES = frozenset(
    {
        "hashed_password",
        "password",
        "secret",
        "totp_secret",
        "token",
        "refresh_token",
        "access_token",
    }
)


def _humanize(name: str) -> str:
    out: list[str] = []
    for i, ch in enumerate(name):
        if i and ch.isupper() and (not name[i - 1].isupper() or (i + 1 < len(name) and name[i + 1].islower())):
            out.append(" ")
        out.append(ch)
    return "".join(out)


def _column_attrs(model: type) -> list[Any]:
    cols: list[Any] = []
    for key in model.__mapper__.columns.keys():  # type: ignore[attr-defined]
        if key in _SENSITIVE_COLUMN_NAMES:
            continue
        cols.append(getattr(model, key))
    return cols


def _relationship_attrs(model: type) -> list[Any]:
    rels: list[Any] = []
    for key, prop in model.__mapper__.attrs.items():  # type: ignore[attr-defined]
        if isinstance(prop, RelationshipProperty):
            rels.append(getattr(model, key))
    return rels


def _build_view(model: type) -> type[ModelView]:
    columns = _column_attrs(model)
    list_columns = columns[:12] or columns
    searchable = [
        c
        for c in columns
        if getattr(c, "type", None) is not None
        and c.type.__class__.__name__ in {"String", "Text", "VARCHAR", "Unicode", "UnicodeText"}
    ][:6]
    relationships = _relationship_attrs(model)
    category = _CATEGORY_BY_MODEL.get(model.__name__, "Other")
    label = _humanize(model.__name__)

    attrs: dict[str, Any] = {
        "name": label,
        "name_plural": f"{label}s" if not label.endswith("s") else label,
        "category": category,
        "column_list": list_columns,
        "column_details_list": columns,
        "column_sortable_list": columns[:8],
        "form_excluded_columns": relationships,
        "page_size": 50,
    }
    if searchable:
        attrs["column_searchable_list"] = searchable

    # Never create users from SQLAdmin (password hashing lives in app APIs).
    if model is User:
        attrs["can_create"] = False
        attrs["form_excluded_columns"] = relationships + [
            User.hashed_password,
            User.password_changed_at,
        ]

    return type(f"{model.__name__}Admin", (ModelView,), attrs, model=model)


def _all_mapped_models() -> list[type]:
    models: list[type] = []
    seen: set[type] = set()
    for mapper in Base.registry.mappers:
        cls = mapper.class_
        if cls in seen:
            continue
        # Skip abstract / no-table helpers if any.
        if getattr(cls, "__abstract__", False):
            continue
        if not hasattr(cls, "__tablename__"):
            continue
        seen.add(cls)
        models.append(cls)
    models.sort(key=lambda m: (_CATEGORY_BY_MODEL.get(m.__name__, "ZZZ"), m.__name__))
    return models


ADMIN_VIEWS: list[type[ModelView]] = [_build_view(model) for model in _all_mapped_models()]
