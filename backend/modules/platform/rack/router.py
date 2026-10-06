from __future__ import annotations

import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, status

from core.permissions import require_any_permission, require_superuser
from modules.errors import ConflictError, NotFoundError
from modules.platform.rack.model import Rack
from modules.platform.rack.schema import (
    RackCreate,
    RackListResponse,
    RackResponse,
    RackUpdate,
)
from modules.platform.rack.service import (
    RackService,
    get_rack_service,
)

router = APIRouter(prefix="/racks", tags=["racks"])


def _translate_rack_error(exc: Exception) -> HTTPException:
    if isinstance(exc, ConflictError):
        return HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc))
    if isinstance(exc, NotFoundError):
        return HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc))
    return HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR)


@router.post(
    "",
    response_model=RackResponse,
    status_code=status.HTTP_201_CREATED,
    dependencies=[
        Depends(
            require_any_permission(
                "racks.create",
                "rack.create",
                "masters.create",
                "masters.manage",
                "racks.view",
                "rack.view",
            )
        )
    ],
)
def create_rack(
    payload: RackCreate,
    svc: Annotated[RackService, Depends(get_rack_service)],
) -> Rack:
    try:
        return svc.create_rack(payload)
    except (ConflictError, NotFoundError) as exc:
        raise _translate_rack_error(exc) from exc


@router.get(
    "",
    response_model=RackListResponse,
    dependencies=[
        Depends(
            require_any_permission(
                "racks.view",
                "rack.view",
                "masters.view",
                "warehouse_ops.inventory.view",
                "warehouse_ops.labels.view",
                "warehouse_ops.tasks.view",
                "warehouse_ops.physical_inventory.view",
                "warehouse_ops.transfers.view",
            )
        )
    ],
)
def list_racks(
    svc: Annotated[RackService, Depends(get_rack_service)],
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=200, ge=1, le=5000),
    storage_location_id: uuid.UUID | None = Query(default=None),
    warehouse_id: uuid.UUID | None = Query(default=None),
    is_active: bool | None = Query(default=None),
) -> RackListResponse:
    items, total = svc.list_racks(
        skip=skip,
        limit=limit,
        storage_location_id=storage_location_id,
        warehouse_id=warehouse_id,
        is_active=is_active,
    )
    return RackListResponse(items=items, total=total, skip=skip, limit=limit)


@router.get(
    "/by-storage-location/{storage_location_id}",
    response_model=list[RackResponse],
    dependencies=[
        Depends(
            require_any_permission(
                "racks.view",
                "rack.view",
                "masters.view",
                "warehouse_ops.inventory.view",
                "warehouse_ops.labels.view",
                "warehouse_ops.tasks.view",
                "warehouse_ops.physical_inventory.view",
                "warehouse_ops.transfers.view",
            )
        )
    ],
)
def get_racks_by_storage_location(
    storage_location_id: uuid.UUID,
    svc: Annotated[RackService, Depends(get_rack_service)],
):
    try:
        return svc.get_racks_by_storage_location(storage_location_id)
    except NotFoundError as exc:
        raise _translate_rack_error(exc) from exc


@router.get(
    "/{rack_id}",
    response_model=RackResponse,
    dependencies=[
        Depends(
            require_any_permission(
                "racks.view",
                "rack.view",
                "masters.view",
            )
        )
    ],
)
def get_rack(
    rack_id: uuid.UUID,
    svc: Annotated[RackService, Depends(get_rack_service)],
) -> Rack:
    try:
        return svc.get_rack(rack_id)
    except NotFoundError as exc:
        raise _translate_rack_error(exc) from exc


@router.patch(
    "/{rack_id}",
    response_model=RackResponse,
    dependencies=[
        Depends(
            require_any_permission(
                "racks.update",
                "rack.update",
                "masters.manage",
                "racks.view",
                "rack.view",
            )
        )
    ],
)
def update_rack(
    rack_id: uuid.UUID,
    payload: RackUpdate,
    svc: Annotated[RackService, Depends(get_rack_service)],
) -> Rack:
    try:
        return svc.update_rack(rack_id, payload)
    except (ConflictError, NotFoundError) as exc:
        raise _translate_rack_error(exc) from exc


@router.delete(
    "/{rack_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    dependencies=[Depends(require_superuser())],
)
def delete_rack(
    rack_id: uuid.UUID,
    svc: Annotated[RackService, Depends(get_rack_service)],
):
    try:
        svc.delete_rack(rack_id)
    except (ConflictError, NotFoundError) as exc:
        raise _translate_rack_error(exc) from exc
