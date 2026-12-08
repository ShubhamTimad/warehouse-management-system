from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy.orm import Session

from core.pagination import resolve_pagination, set_pagination_headers
from core.permissions import require_any_permission, require_permission, require_superuser
from db.session import get_db
from modules.errors import RbacSafetyError
from modules.platform.org_units.model import OrgUnit
from modules.platform.org_units.schema import OrgUnitCreate, OrgUnitPublic, OrgUnitUpdate
from modules.platform.org_units.service import (
    DuplicateOrgUnitCodeError,
    DuplicateOrgUnitNameError,
    NotFoundError,
    OrgUnitService,
)

router = APIRouter(prefix="/org-units", tags=["org-units"])


def get_org_unit_service(db: Session = Depends(get_db)) -> OrgUnitService:
    return OrgUnitService(db)


@router.get("", response_model=list[OrgUnitPublic])
def list_org_units(
    svc: Annotated[OrgUnitService, Depends(get_org_unit_service)],
    _: Annotated[
        None,
        Depends(
            require_any_permission(
                "org_units.view",
                "users.create",
                "users.update",
                "roles.create",
                "roles.update",
                "asset.view",
                "asset.create",
                "asset.update",
                "masters.view",
                "warehouse_ops.inventory.view",
                "warehouse_ops.labels.view",
                "warehouse_ops.transfers.view",
                "warehouse_ops.transfers.create",
            )
        ),
    ],
    org_type: str | None = Query(None, alias="type"),
    response: Response = None,
    skip: int = Query(default=0, ge=0),
    offset: int | None = Query(default=None, ge=0),
    limit: int = Query(default=20, ge=1, le=500),
    page: int | None = Query(default=None, ge=1),
    page_size: int | None = Query(default=None, ge=1, le=500),
) -> list[OrgUnit]:
    paging = resolve_pagination(
        skip=skip,
        offset=offset,
        limit=limit,
        page=page,
        page_size=page_size,
        max_limit=500,
    )
    rows = svc.list_org_units(org_type=org_type, offset=paging.offset, limit=paging.limit)
    set_pagination_headers(response, offset=paging.offset, limit=paging.limit)
    return rows


@router.get("/{org_unit_id}", response_model=OrgUnitPublic)
def get_org_unit(
    org_unit_id: int,
    svc: Annotated[OrgUnitService, Depends(get_org_unit_service)],
    _: Annotated[
        None,
        Depends(
            require_any_permission(
                "org_units.view",
                "org_units.update",
            )
        ),
    ],
) -> OrgUnit:
    try:
        return svc.get_org_unit(org_unit_id)
    except NotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc


@router.post("", response_model=OrgUnitPublic, status_code=status.HTTP_201_CREATED)
def create_org_unit(
    payload: OrgUnitCreate,
    svc: Annotated[OrgUnitService, Depends(get_org_unit_service)],
    _: Annotated[
        None,
        Depends(
            require_any_permission(
                "org_units.create",
                "masters.create",
                "masters.manage",
                "org_units.update",
                "org_units.view",
            )
        ),
    ],
) -> OrgUnit:
    try:
        return svc.create_org_unit(payload)
    except DuplicateOrgUnitCodeError as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A plant with this code already exists.",
        ) from exc
    except DuplicateOrgUnitNameError as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A plant with this name already exists.",
        ) from exc


@router.patch("/{org_unit_id}", response_model=OrgUnitPublic)
def update_org_unit(
    org_unit_id: int,
    payload: OrgUnitUpdate,
    svc: Annotated[OrgUnitService, Depends(get_org_unit_service)],
    _: Annotated[
        None,
        Depends(
            require_any_permission(
                "org_units.update",
                "masters.update",
                "masters.manage",
                "org_units.create",
            )
        ),
    ],
) -> OrgUnit:
    try:
        return svc.update_org_unit(org_unit_id, payload)
    except NotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    except DuplicateOrgUnitCodeError as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A plant with this code already exists.",
        ) from exc
    except DuplicateOrgUnitNameError as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A plant with this name already exists.",
        ) from exc


@router.delete("/{org_unit_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_org_unit(
    org_unit_id: int,
    svc: Annotated[OrgUnitService, Depends(get_org_unit_service)],
    _: Annotated[None, Depends(require_superuser())],
) -> None:
    try:
        svc.delete_org_unit(org_unit_id)
    except NotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    except RbacSafetyError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc
    except DuplicateOrgUnitCodeError as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Could not delete this plant because other records still reference it.",
        ) from exc
