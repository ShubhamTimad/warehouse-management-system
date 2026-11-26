from __future__ import annotations

import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from core.permissions import require_any_permission, require_permission, require_superuser
from db.session import get_db
from modules.errors import ConflictError, NotFoundError
from modules.platform.bin.model import Bin
from modules.platform.bin.schema import (
    BinCreate,
    BinListResponse,
    BinResponse,
    BinUpdate,
)
from modules.platform.bin.service import BinService
import os
import tempfile

from fastapi import File, UploadFile
from fastapi.responses import FileResponse

from modules.platform.imports.template_generator import create_template
from modules.platform.imports.schemas import ImportResult
from modules.platform.imports.excel_writer import create_excel


router = APIRouter(
    prefix="/bins",
    tags=["bins"],
)


def get_bin_service(
    db: Session = Depends(get_db),
) -> BinService:
    return BinService(db)


def _translate_bin_error(
    exc: Exception,
) -> HTTPException:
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
    response_model=BinResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_bin(
    payload: BinCreate,
    svc: Annotated[
        BinService,
        Depends(get_bin_service),
    ],
    _: Annotated[
        None,
        Depends(
            require_any_permission(
                "bin.create",
                "bins.create",
                "masters.create",
                "masters.manage",
                "racks.create",
            )
        ),
    ],
) -> Bin:
    try:
        return svc.create_bin(payload)
    except (ConflictError, NotFoundError) as exc:
        raise _translate_bin_error(exc) from exc


@router.get(
    "",
    response_model=BinListResponse,
)
def list_bins(
    svc: Annotated[
        BinService,
        Depends(get_bin_service),
    ],
    _: Annotated[
        None,
        Depends(
            require_any_permission(
                "bin.view",
                "bins.view",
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
    limit: int = Query(default=50, ge=1, le=5000),
    storage_location_id: uuid.UUID | None = Query(default=None),
    warehouse_id: uuid.UUID | None = Query(default=None),
    is_active: bool | None = Query(default=None),
) -> BinListResponse:
    items, total = svc.list_bins(
        skip=skip,
        limit=limit,
        storage_location_id=storage_location_id,
        warehouse_id=warehouse_id,
        is_active=is_active,
    )

    return BinListResponse(
        items=items,
        total=total,
        skip=skip,
        limit=limit,
    )


@router.get(
    "/by-storage-location/{storage_location_id}",
    response_model=list[BinResponse],
)
def get_bins_by_storage_location(
    storage_location_id: uuid.UUID,
    svc: Annotated[
        BinService,
        Depends(get_bin_service),
    ],
    _: Annotated[
        None,
        Depends(require_permission("bin.view")),
    ],
):
    try:
        return svc.get_bins_by_storage_location(
            storage_location_id
        )
    except NotFoundError as exc:
        raise _translate_bin_error(exc) from exc

@router.get("/import-template")
def download_import_template(
    _: Annotated[
        None,
        Depends(
            require_permission(
                "bin.create"
            )
        ),
    ],
):

    workbook = create_template(
        [
            "bin_code",
            "bin_name",
            "description",
            "warehouse_code",
            "storage_location_code",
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
        filename="bin_import_template.xlsx",
    )

@router.post(
    "/import",
    response_model=ImportResult,
)
def import_bins(
    file: UploadFile = File(...),
    svc: Annotated[
        BinService,
        Depends(get_bin_service),
    ] = None,
    _: Annotated[
        None,
        Depends(
            require_permission(
                "bin.create"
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

        return svc.import_bins(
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
def export_bins(
    svc: Annotated[
        BinService,
        Depends(get_bin_service),
    ],
    _: Annotated[
        None,
        Depends(
            require_permission(
                "bin.view"
            )
        ),
    ],
):

    bins = svc.export_bins()

    workbook = create_excel(
        headers=[
            "bin_code",
            "bin_name",
            "description",
            "warehouse_code",
            "storage_location_code",
            "is_active",
        ],
        rows=[
            [
                bin_obj.bin_code,
                bin_obj.bin_name,
                bin_obj.description,
                bin_obj.storage_location.warehouse.warehouse_code,
                bin_obj.storage_location.storage_location_code,
                bin_obj.is_active,
            ]
            for bin_obj in bins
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
        filename="bins.xlsx",
    )




@router.get(
    "/{bin_id}",
    response_model=BinResponse,
)
def get_bin(
    bin_id: uuid.UUID,
    svc: Annotated[
        BinService,
        Depends(get_bin_service),
    ],
    _: Annotated[
        None,
        Depends(require_permission("bin.view")),
    ],
) -> Bin:
    try:
        return svc.get_bin(bin_id)
    except NotFoundError as exc:
        raise _translate_bin_error(exc) from exc


@router.patch(
    "/{bin_id}",
    response_model=BinResponse,
)
def update_bin(
    bin_id: uuid.UUID,
    payload: BinUpdate,
    svc: Annotated[
        BinService,
        Depends(get_bin_service),
    ],
    _: Annotated[
        None,
        Depends(require_permission("bin.update")),
    ],
) -> Bin:
    try:
        return svc.update_bin(
            bin_id,
            payload,
        )
    except (ConflictError, NotFoundError) as exc:
        raise _translate_bin_error(exc) from exc


@router.patch(
    "/{bin_id}/activate",
    response_model=BinResponse,
)
def activate_bin(
    bin_id: uuid.UUID,
    svc: Annotated[
        BinService,
        Depends(get_bin_service),
    ],
    _: Annotated[
        None,
        Depends(require_permission("bin.activate")),
    ],
) -> Bin:
    try:
        return svc.activate_bin(bin_id)
    except NotFoundError as exc:
        raise _translate_bin_error(exc) from exc


@router.patch(
    "/{bin_id}/deactivate",
    response_model=BinResponse,
)
def deactivate_bin(
    bin_id: uuid.UUID,
    svc: Annotated[
        BinService,
        Depends(get_bin_service),
    ],
    _: Annotated[
        None,
        Depends(require_permission("bin.deactivate")),
    ],
) -> Bin:
    try:
        return svc.deactivate_bin(bin_id)
    except NotFoundError as exc:
        raise _translate_bin_error(exc) from exc


@router.delete("/{bin_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_bin(
    bin_id: uuid.UUID,
    svc: Annotated[BinService, Depends(get_bin_service)],
    _: Annotated[None, Depends(require_superuser())],
) -> None:
    try:
        svc.delete_bin(bin_id)
    except (NotFoundError, ConflictError) as exc:
        raise _translate_bin_error(exc) from exc
    
