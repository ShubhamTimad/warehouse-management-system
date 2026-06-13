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
import os
import tempfile

from fastapi import File, UploadFile
from fastapi.responses import FileResponse

from modules.platform.imports.template_generator import create_template
from modules.platform.imports.schemas import ImportResult
from modules.platform.imports.excel_writer import create_excel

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

@router.get("/import-template")
def download_import_template(
    _: Annotated[
        object,
        Depends(
            require_permission(
                "storage_type.create"
            )
        ),
    ],
):

    workbook = create_template(
        [
            "storage_type_code",
            "storage_type_name",
            "description",
            "storage_location_code",
        ]
    )

    tmp = tempfile.NamedTemporaryFile(
        suffix=".xlsx",
        delete=False,
    )

    workbook.save(tmp.name)

    return FileResponse(
        tmp.name,
        filename="storage_type_import_template.xlsx",
    )

@router.post(
    "/import",
    response_model=ImportResult,
)
def import_storage_types(
    file: UploadFile = File(...),
    svc: Annotated[
        StorageTypeService,
        Depends(get_storage_type_service),
    ] = None,
    _: Annotated[
        object,
        Depends(
            require_permission(
                "storage_type.create"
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

        return svc.import_storage_types(
            tmp.name
        )

    finally:

        if os.path.exists(tmp.name):
            os.remove(tmp.name)

@router.get("/export")
def export_storage_types(
    svc: Annotated[
        StorageTypeService,
        Depends(get_storage_type_service),
    ],
    _: Annotated[
        object,
        Depends(
            require_permission(
                "storage_type.view"
            )
        ),
    ],
):

    storage_types = svc.export_storage_types()

    workbook = create_excel(
        headers=[
            "storage_type_code",
            "storage_type_name",
            "description",
            "storage_location_code",
            "is_active",
        ],
        rows=[
            [
                storage_type.storage_type_code,
                storage_type.storage_type_name,
                storage_type.description,
                storage_type.storage_location.storage_location_code,
                storage_type.is_active,
            ]
            for storage_type in storage_types
        ],
    )

    tmp = tempfile.NamedTemporaryFile(
        suffix=".xlsx",
        delete=False,
    )

    workbook.save(tmp.name)

    return FileResponse(
        tmp.name,
        filename="storage_types.xlsx",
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
    
