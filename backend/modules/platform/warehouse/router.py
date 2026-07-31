from __future__ import annotations

import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from core.permissions import require_permission
from db.session import get_db
from modules.errors import ConflictError, NotFoundError
from modules.platform.warehouse.model import Warehouse
from modules.platform.warehouse.schema import (
    WarehouseCreate,
    WarehouseListResponse,
    WarehouseResponse,
    WarehouseUpdate,
)
from modules.platform.warehouse.service import InvalidWarehousePlantError, WarehouseService

import os
import tempfile

from fastapi import File, UploadFile
from fastapi.responses import FileResponse

from modules.platform.imports.template_generator import create_template
from modules.platform.imports.schemas import ImportResult
from modules.platform.imports.excel_writer import create_excel

router = APIRouter(prefix="/warehouses", tags=["admin", "warehouses"])


def get_warehouse_service(db: Session = Depends(get_db)) -> WarehouseService:
    return WarehouseService(db)


def _translate_warehouse_error(exc: Exception) -> HTTPException:
    if isinstance(exc, NotFoundError):
        return HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc))
    if isinstance(exc, ConflictError):
        return HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc))
    if isinstance(exc, InvalidWarehousePlantError):
        return HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))
    return HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR)


@router.post("", response_model=WarehouseResponse, status_code=status.HTTP_201_CREATED)
def create_warehouse(
    payload: WarehouseCreate,
    svc: Annotated[WarehouseService, Depends(get_warehouse_service)],
    _: Annotated[
        object,
        Depends(
            require_any_permission(
                "warehouse.create",
                "warehouses.create",
                "masters.create",
                "masters.manage",
                "warehouse.view",
            )
        ),
    ] = None,
) -> Warehouse:
    try:
        return svc.create_warehouse(payload)
    except (ConflictError, NotFoundError, InvalidWarehousePlantError) as exc:
        raise _translate_warehouse_error(exc) from exc


@router.get("", response_model=WarehouseListResponse)
def list_warehouses(
    svc: Annotated[WarehouseService, Depends(get_warehouse_service)],
    _: Annotated[
        object,
        Depends(
            require_any_permission(
                "warehouse.view",
                "warehouses.view",
                "masters.view",
            )
        ),
    ] = None,
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=50, ge=1, le=200),
    plant_id: int | None = Query(default=None, ge=1),
    is_active: bool | None = Query(default=None),
) -> WarehouseListResponse:
    items, total = svc.list_warehouses(
        skip=skip,
        limit=limit,
        plant_id=plant_id,
        is_active=is_active,
    )
    return WarehouseListResponse(items=items, total=total, skip=skip, limit=limit)


@router.get(
    "/by-plant/{plant_id}",
    response_model=list[WarehouseResponse],
)
def get_warehouses_by_plant(
    plant_id: int,
    svc: Annotated[
        WarehouseService,
        Depends(get_warehouse_service),
    ],
    _: Annotated[
        object,
        Depends(
            require_any_permission(
                "warehouse.view",
                "warehouses.view",
                "masters.view",
            )
        ),
    ] = None,
):
    try:
        return svc.get_warehouses_by_plant(
            plant_id
        )
    except NotFoundError as exc:
        raise _translate_warehouse_error(exc) from exc


@router.get("/import-template",)
def download_import_template(
    _: Annotated[
        object,
        Depends(
            require_permission(
                "warehouse.create"
            )
        ),
    ],
):

    workbook = create_template(
        [
            "warehouse_code",
            "warehouse_name",
            "description",
            "plant_code",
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
        filename="warehouse_import_template.xlsx",
    )

@router.post(
    "/import",
    response_model=ImportResult,
)
def import_warehouses(
    file: UploadFile = File(...),
    svc: Annotated[
        WarehouseService,
        Depends(get_warehouse_service),
    ] = None,
    _: Annotated[
        object,
        Depends(
            require_permission(
                "warehouse.create"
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

        return svc.import_warehouses(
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
def export_warehouses(
    svc: Annotated[
        WarehouseService,
        Depends(get_warehouse_service),
    ],
    _: Annotated[
        object,
        Depends(
            require_permission(
                "warehouse.view"
            )
        ),
    ],
):

    warehouses = svc.export_warehouses()

    workbook = create_excel(
        headers=[
            "warehouse_code",
            "warehouse_name",
            "description",
            "plant_code",
            "is_active",
        ],
        rows=[
            [
                warehouse.warehouse_code,
                warehouse.warehouse_name,
                warehouse.description,
                warehouse.plant.code,
                warehouse.is_active,
            ]
            for warehouse in warehouses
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
        filename="warehouses.xlsx",
    )


@router.get("/{warehouse_id}", response_model=WarehouseResponse)
def get_warehouse(
    warehouse_id: uuid.UUID,
    svc: Annotated[WarehouseService, Depends(get_warehouse_service)],
    _: Annotated[
        object,
        Depends(
            require_any_permission(
                "warehouse.view",
                "warehouses.view",
                "masters.view",
            )
        ),
    ] = None,
) -> Warehouse:
    try:
        return svc.get_warehouse(warehouse_id)
    except NotFoundError as exc:
        raise _translate_warehouse_error(exc) from exc

@router.patch("/{warehouse_id}", response_model=WarehouseResponse)
def update_warehouse(
    warehouse_id: uuid.UUID,
    payload: WarehouseUpdate,
    svc: Annotated[WarehouseService, Depends(get_warehouse_service)],
    _: Annotated[
        object,
        Depends(
            require_any_permission(
                "warehouse.update",
                "warehouses.update",
                "masters.update",
                "masters.manage",
                "warehouse.create",
            )
        ),
    ] = None,
) -> Warehouse:
    try:
        return svc.update_warehouse(warehouse_id, payload)
    except (ConflictError, NotFoundError, InvalidWarehousePlantError) as exc:
        raise _translate_warehouse_error(exc) from exc


@router.patch("/{warehouse_id}/activate", response_model=WarehouseResponse)
def activate_warehouse(
    warehouse_id: uuid.UUID,
    svc: Annotated[WarehouseService, Depends(get_warehouse_service)],
    _: Annotated[object, Depends(require_permission("warehouse.activate"))],
) -> Warehouse:
    try:
        return svc.activate_warehouse(warehouse_id)
    except NotFoundError as exc:
        raise _translate_warehouse_error(exc) from exc


@router.patch("/{warehouse_id}/deactivate", response_model=WarehouseResponse)
def deactivate_warehouse(
    warehouse_id: uuid.UUID,
    svc: Annotated[WarehouseService, Depends(get_warehouse_service)],
    _: Annotated[object, Depends(require_permission("warehouse.deactivate"))],
) -> Warehouse:
    try:
        return svc.deactivate_warehouse(warehouse_id)
    except NotFoundError as exc:
        raise _translate_warehouse_error(exc) from exc


@router.delete("/{warehouse_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_warehouse(
    warehouse_id: uuid.UUID,
    svc: Annotated[WarehouseService, Depends(get_warehouse_service)],
    _: Annotated[
        object,
        Depends(
            require_any_permission(
                "warehouse.delete",
                "warehouses.delete",
                "masters.delete",
                "masters.manage",
            )
        ),
    ] = None,
) -> None:
    try:
        svc.delete_warehouse(warehouse_id)
    except (NotFoundError, ConflictError) as exc:
        raise _translate_warehouse_error(exc) from exc


