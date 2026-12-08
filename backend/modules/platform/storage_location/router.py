from __future__ import annotations

import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from core.permissions import require_any_permission, require_permission, require_superuser
from db.session import get_db
from modules.errors import ConflictError, NotFoundError
from modules.platform.storage_location.model import StorageLocation
from modules.platform.storage_location.schema import (
    StorageLocationCreate,
    StorageLocationListResponse,
    StorageLocationResponse,
    StorageLocationUpdate,
)
from modules.platform.storage_location.service import StorageLocationService
import os
import tempfile

from fastapi import File, UploadFile
from fastapi.responses import FileResponse

from modules.platform.imports.template_generator import create_template
from modules.platform.imports.schemas import ImportResult
from modules.platform.imports.excel_writer import create_excel


router = APIRouter(
    prefix="/storage-locations",
    tags=["storage-locations"],
)


def get_storage_location_service(
    db: Session = Depends(get_db),
) -> StorageLocationService:
    return StorageLocationService(db)


def _translate_storage_location_error(exc: Exception) -> HTTPException:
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
    response_model=StorageLocationResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_storage_location(
    payload: StorageLocationCreate,
    svc: Annotated[
        StorageLocationService,
        Depends(get_storage_location_service),
    ],
    _: Annotated[
        None,
        Depends(require_permission("storage_location.create")),
    ],
) -> StorageLocation:
    try:
        created = svc.create_storage_location(payload)
        try:
            from core.redis_cache import invalidate_master_caches

            invalidate_master_caches()
        except Exception:
            pass
        return created
    except (ConflictError, NotFoundError) as exc:
        raise _translate_storage_location_error(exc) from exc


@router.get("", response_model=StorageLocationListResponse)
def list_storage_locations(
    svc: Annotated[
        StorageLocationService,
        Depends(get_storage_location_service),
    ],
    _: Annotated[
        None,
        Depends(
            require_any_permission(
                "storage_location.view",
                "storage_locations.view",
                "masters.view",
                "warehouse_ops.inventory.view",
                "warehouse_ops.labels.view",
                "warehouse_ops.tasks.view",
                "warehouse_ops.physical_inventory.view",
                "warehouse_ops.transfers.view",
                "warehouse_ops.transfers.create",
            )
        ),
    ],
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=20, ge=1, le=5000),
    warehouse_id: uuid.UUID | None = Query(default=None),
    is_active: bool | None = Query(default=None),
) -> StorageLocationListResponse:
    from core import redis_cache

    key = redis_cache.cache_key(
        "storage-locations",
        skip=skip,
        limit=limit,
        warehouse_id=str(warehouse_id) if warehouse_id else None,
        is_active=is_active,
    )
    cached = redis_cache.get_json(key)
    if cached is not None:
        return cached

    items, total = svc.list_storage_locations(
        skip=skip,
        limit=limit,
        warehouse_id=warehouse_id,
        is_active=is_active,
    )

    response = StorageLocationListResponse(
        items=items,
        total=total,
        skip=skip,
        limit=limit,
    )
    redis_cache.set_json(key, redis_cache.dump_model(response), ttl_seconds=120)
    return response

@router.get("/import-template")
def download_import_template(
    _: Annotated[
        None,
        Depends(
            require_permission(
                "storage_location.create"
            )
        ),
    ],
):

    workbook = create_template(
        [
            "storage_location_code",
            "storage_location_name",
            "description",
            "warehouse_code",
        ]
    )

    tmp = tempfile.NamedTemporaryFile(
        suffix=".xlsx",
        delete=False,
    )

    workbook.save(
        tmp.name
    )

    return FileResponse(
        tmp.name,
        filename="storage_location_import_template.xlsx",
    )

@router.post(
    "/import",
    response_model=ImportResult,
)
def import_storage_locations(
    file: UploadFile = File(...),
    svc: Annotated[
        StorageLocationService,
        Depends(get_storage_location_service),
    ] = None,
    _: Annotated[
        None,
        Depends(
            require_permission(
                "storage_location.create"
            )
        ),
    ] = None,
):

    tmp = tempfile.NamedTemporaryFile(
        suffix=".xlsx",
        delete=False,
    )

    try:

        content = file.file.read()

        tmp.write(content)

        tmp.close()

        return svc.import_storage_locations(
            tmp.name
        )

    finally:

        if os.path.exists(
            tmp.name
        ):
            os.remove(
                tmp.name
            )

@router.get("/export")
def export_storage_locations(
    svc: Annotated[
        StorageLocationService,
        Depends(get_storage_location_service),
    ],
    _: Annotated[
        None,
        Depends(
            require_permission(
                "storage_location.view"
            )
        ),
    ],
):

    locations = svc.export_storage_locations()

    workbook = create_excel(
        headers=[
            "storage_location_code",
            "storage_location_name",
            "description",
            "warehouse_code",
            "is_active",
        ],
        rows=[
            [
                location.storage_location_code,
                location.storage_location_name,
                location.description,
                location.warehouse.warehouse_code,
                location.is_active,
            ]
            for location in locations
        ],
    )

    tmp = tempfile.NamedTemporaryFile(
        suffix=".xlsx",
        delete=False,
    )

    workbook.save(
        tmp.name
    )

    return FileResponse(
        tmp.name,
        filename="storage_locations.xlsx",
    )


@router.get(
    "/{storage_location_id}",
    response_model=StorageLocationResponse,
)
def get_storage_location(
    storage_location_id: uuid.UUID,
    svc: Annotated[
        StorageLocationService,
        Depends(get_storage_location_service),
    ],
    _: Annotated[
        None,
        Depends(require_permission("storage_location.view")),
    ],
) -> StorageLocation:
    try:
        return svc.get_storage_location(storage_location_id)
    except NotFoundError as exc:
        raise _translate_storage_location_error(exc) from exc


@router.get(
    "/by-warehouse/{warehouse_id}",
    response_model=list[StorageLocationResponse],
)
def get_storage_locations_by_warehouse(
    warehouse_id: uuid.UUID,
    svc: Annotated[
        StorageLocationService,
        Depends(get_storage_location_service),
    ],
    _: Annotated[
        None,
        Depends(require_permission("storage_location.view")),
    ],
):
    try:
        return svc.get_storage_locations_by_warehouse(
            warehouse_id
        )
    except NotFoundError as exc:
        raise _translate_storage_location_error(exc) from exc


@router.patch(
    "/{storage_location_id}",
    response_model=StorageLocationResponse,
)
def update_storage_location(
    storage_location_id: uuid.UUID,
    payload: StorageLocationUpdate,
    svc: Annotated[
        StorageLocationService,
        Depends(get_storage_location_service),
    ],
    _: Annotated[
        None,
        Depends(require_permission("storage_location.update")),
    ],
) -> StorageLocation:
    try:
        return svc.update_storage_location(
            storage_location_id,
            payload,
        )
    except (ConflictError, NotFoundError) as exc:
        raise _translate_storage_location_error(exc) from exc


@router.patch(
    "/{storage_location_id}/activate",
    response_model=StorageLocationResponse,
)
def activate_storage_location(
    storage_location_id: uuid.UUID,
    svc: Annotated[
        StorageLocationService,
        Depends(get_storage_location_service),
    ],
    _: Annotated[
        None,
        Depends(require_permission("storage_location.activate")),
    ],
) -> StorageLocation:
    try:
        return svc.activate_storage_location(storage_location_id)
    except NotFoundError as exc:
        raise _translate_storage_location_error(exc) from exc


@router.patch(
    "/{storage_location_id}/deactivate",
    response_model=StorageLocationResponse,
)
def deactivate_storage_location(
    storage_location_id: uuid.UUID,
    svc: Annotated[
        StorageLocationService,
        Depends(get_storage_location_service),
    ],
    _: Annotated[
        None,
        Depends(require_permission("storage_location.deactivate")),
    ],
) -> StorageLocation:
    try:
        return svc.deactivate_storage_location(storage_location_id)
    except NotFoundError as exc:
        raise _translate_storage_location_error(exc) from exc


@router.delete("/{storage_location_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_storage_location(
    storage_location_id: uuid.UUID,
    svc: Annotated[StorageLocationService, Depends(get_storage_location_service)],
    _: Annotated[None, Depends(require_superuser())],
) -> None:
    try:
        svc.delete_storage_location(storage_location_id)
    except (NotFoundError, ConflictError) as exc:
        raise _translate_storage_location_error(exc) from exc