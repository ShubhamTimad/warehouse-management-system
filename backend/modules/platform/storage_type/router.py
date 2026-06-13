from __future__ import annotations

import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from core.permissions import require_permission
from db.session import get_db
from modules.errors import ConflictError, NotFoundError
from modules.platform.storage_type.model import StorageType
from modules.platform.storage_type.schema import (
    StorageTypeCreate,
    StorageTypeListResponse,
    StorageTypeResponse,
    StorageTypeUpdate,
)
from modules.platform.storage_type.service import StorageTypeService

router = APIRouter(
    prefix="/storage-types",
    tags=["admin", "storage-types"],
)


def get_storage_type_service(
    db: Session = Depends(get_db),
) -> StorageTypeService:
    return StorageTypeService(db)


def _translate_storage_type_error(exc: Exception) -> HTTPException:
    if isinstance(exc, NotFoundError):
        return HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=str(exc),
        )

    if isinstance(exc, ConflictError):
        return HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=str(exc),
        )

    return HTTPException(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
    )


@router.post(
    "",
    response_model=StorageTypeResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_storage_type(
    payload: StorageTypeCreate,
    svc: Annotated[
        StorageTypeService,
        Depends(get_storage_type_service),
    ],
    _: Annotated[
        object,
        Depends(require_permission("storage_type.create")),
    ],
) -> StorageType:
    try:
        return svc.create_storage_type(payload)
    except (ConflictError, NotFoundError) as exc:
        raise _translate_storage_type_error(exc) from exc


@router.get("", response_model=StorageTypeListResponse)
def list_storage_types(
    svc: Annotated[
        StorageTypeService,
        Depends(get_storage_type_service),
    ],
    _: Annotated[
        object,
        Depends(require_permission("storage_type.view")),
    ],
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=50, ge=1, le=200),
    storage_location_id: uuid.UUID | None = Query(default=None),
    is_active: bool | None = Query(default=None),
) -> StorageTypeListResponse:
    items, total = svc.list_storage_types(
        skip=skip,
        limit=limit,
        storage_location_id=storage_location_id,
        is_active=is_active,
    )

    return StorageTypeListResponse(
        items=items,
        total=total,
        skip=skip,
        limit=limit,
    )


@router.get(
    "/{storage_type_id}",
    response_model=StorageTypeResponse,
)
def get_storage_type(
    storage_type_id: uuid.UUID,
    svc: Annotated[
        StorageTypeService,
        Depends(get_storage_type_service),
    ],
    _: Annotated[
        object,
        Depends(require_permission("storage_type.view")),
    ],
) -> StorageType:
    try:
        return svc.get_storage_type(storage_type_id)
    except NotFoundError as exc:
        raise _translate_storage_type_error(exc) from exc

@router.get(
    "/by-storage-location/{storage_location_id}",
    response_model=list[StorageTypeResponse],
)
def get_storage_types_by_storage_location(
    storage_location_id: uuid.UUID,
    svc: Annotated[
        StorageTypeService,
        Depends(get_storage_type_service),
    ],
    _: Annotated[
        object,
        Depends(require_permission("storage_type.view")),
    ],
):
    try:
        return svc.get_storage_types_by_storage_location(
            storage_location_id
        )
    except NotFoundError as exc:
        raise _translate_storage_type_error(exc) from exc


@router.patch(
    "/{storage_type_id}",
    response_model=StorageTypeResponse,
)
def update_storage_type(
    storage_type_id: uuid.UUID,
    payload: StorageTypeUpdate,
    svc: Annotated[
        StorageTypeService,
        Depends(get_storage_type_service),
    ],
    _: Annotated[
        object,
        Depends(require_permission("storage_type.update")),
    ],
) -> StorageType:
    try:
        return svc.update_storage_type(
            storage_type_id,
            payload,
        )
    except (ConflictError, NotFoundError) as exc:
        raise _translate_storage_type_error(exc) from exc


@router.patch(
    "/{storage_type_id}/activate",
    response_model=StorageTypeResponse,
)
def activate_storage_type(
    storage_type_id: uuid.UUID,
    svc: Annotated[
        StorageTypeService,
        Depends(get_storage_type_service),
    ],
    _: Annotated[
        object,
        Depends(require_permission("storage_type.activate")),
    ],
) -> StorageType:
    try:
        return svc.activate_storage_type(storage_type_id)
    except NotFoundError as exc:
        raise _translate_storage_type_error(exc) from exc


@router.patch(
    "/{storage_type_id}/deactivate",
    response_model=StorageTypeResponse,
)
def deactivate_storage_type(
    storage_type_id: uuid.UUID,
    svc: Annotated[
        StorageTypeService,
        Depends(get_storage_type_service),
    ],
    _: Annotated[
        object,
        Depends(require_permission("storage_type.deactivate")),
    ],
) -> StorageType:
    try:
        return svc.deactivate_storage_type(storage_type_id)
    except NotFoundError as exc:
        raise _translate_storage_type_error(exc) from exc
    
