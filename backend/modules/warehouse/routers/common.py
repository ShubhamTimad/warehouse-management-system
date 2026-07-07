from __future__ import annotations

from typing import Annotated

from fastapi import Depends, HTTPException, status
from sqlalchemy.orm import Session

from core.auth import CurrentUser
from db.session import get_db
from modules.errors import ConflictError, NotFoundError
from modules.warehouse.service import InvalidWarehouseOperationError, WarehouseOpsService

GOODS_RECEIPT_DOCUMENT_TYPES = ("GOODS_RECEIPT",)
ISSUE_ORDER_DOCUMENT_TYPES = ("ISSUE_ORDER",)
ISSUE_RESERVATION_DOCUMENT_TYPES = ("ISSUE_RESERVATION",)
RETURN_ORDER_DOCUMENT_TYPES = ("RETURN_ORDER",)
RETURN_RESERVATION_DOCUMENT_TYPES = ("RETURN_RESERVATION",)
SUPPLIER_RETURN_DOCUMENT_TYPES = ("SUPPLIER_RETURN",)
BIN_TRANSFER_DOCUMENT_TYPES = ("BIN_TRANSFER",)
PLANT_TRANSFER_DOCUMENT_TYPES = ("PLANT_TRANSFER",)
STORAGE_LOCATION_TRANSFER_DOCUMENT_TYPES = ("STORAGE_LOCATION_TRANSFER",)


def get_warehouse_ops_service(db: Session = Depends(get_db)) -> WarehouseOpsService:
    return WarehouseOpsService(db)


def translate_warehouse_error(exc: Exception) -> HTTPException:
    if isinstance(exc, NotFoundError):
        return HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc))
    if isinstance(exc, ConflictError):
        return HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc))
    if isinstance(exc, (InvalidWarehouseOperationError, ValueError)):
        return HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))
    return HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Internal server error")


def get_actor_user_id(current: CurrentUser) -> int:
    try:
        return int(current.subject)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid token subject",
        ) from exc
