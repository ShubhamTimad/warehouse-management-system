from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Depends

from core.permissions import require_permission
from modules.errors import NotFoundError
from modules.warehouse.routers.common import get_warehouse_ops_service, translate_warehouse_error
from modules.warehouse.schema import StorageUnitPublic
from modules.warehouse.service import WarehouseOpsService

router = APIRouter(tags=["storage-units"])


@router.get("/storage-units/by-su/{su_no}", response_model=StorageUnitPublic)
def get_storage_unit_by_su(
    su_no: str,
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[object, Depends(require_permission("warehouse_ops.storage_units.view"))],
) -> StorageUnitPublic:
    try:
        return svc.get_storage_unit_public(su_no)
    except NotFoundError as exc:
        raise translate_warehouse_error(exc) from exc

