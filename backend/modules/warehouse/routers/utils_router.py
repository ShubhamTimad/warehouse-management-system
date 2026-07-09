from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Depends, Query, Response

from core.auth import CurrentUser, get_current_user
from core.permissions import require_permission, require_permission_for_image
from modules.warehouse.routers.common import get_actor_user_id, get_warehouse_ops_service, translate_warehouse_error
from modules.warehouse.schema import (
    BarcodeGenerateRequest,
    GeneratedCodePublic,
    QrCodeGenerateRequest,
    WarehouseBinLookupPublic,
    WarehouseCodeEntityRequest,
    WarehouseCodeScanHistoryPublic,
    WarehouseCodeScanRequest,
    WarehouseCodeScanResponse,
)
from modules.warehouse.service import WarehouseOpsService
from modules.warehouse.services import code_generation

router = APIRouter(tags=["utilities"])


def _svg_response(result: GeneratedCodePublic, *, filename: str) -> Response:
    return Response(
        content=result.svg,
        media_type=result.mime_type,
        headers={"Content-Disposition": f'inline; filename="{filename}"'},
    )


@router.post("/utils/barcode/generate", response_model=GeneratedCodePublic)
def generate_barcode(
    payload: BarcodeGenerateRequest,
    _: Annotated[object, Depends(require_permission("warehouse_ops.labels.view"))],
) -> GeneratedCodePublic:
    try:
        return code_generation.generate_barcode(payload)
    except ValueError as exc:
        raise translate_warehouse_error(exc) from exc


@router.post("/utils/qrcode/generate", response_model=GeneratedCodePublic)
def generate_qr_code(
    payload: QrCodeGenerateRequest,
    _: Annotated[object, Depends(require_permission("warehouse_ops.labels.view"))],
) -> GeneratedCodePublic:
    try:
        return code_generation.generate_qr_code(payload)
    except ValueError as exc:
        raise translate_warehouse_error(exc) from exc


@router.get("/utils/barcode.svg")
def render_barcode_svg(
    value: str = Query(..., min_length=1, max_length=512),
    bar_width: float = Query(default=1.2, gt=0, le=10),
    bar_height: float = Query(default=42, gt=0, le=200),
    include_human_readable: bool = Query(default=True),
    _: Annotated[object, Depends(require_permission_for_image("warehouse_ops.labels.view"))] = None,
) -> Response:
    try:
        result = code_generation.generate_barcode(
            BarcodeGenerateRequest(
                value=value,
                bar_width=bar_width,
                bar_height=bar_height,
                include_human_readable=include_human_readable,
            )
        )
        return _svg_response(result, filename="barcode.svg")
    except ValueError as exc:
        raise translate_warehouse_error(exc) from exc


@router.get("/utils/qrcode.svg")
def render_qrcode_svg(
    value: str = Query(..., min_length=1, max_length=1_024),
    box_size: int = Query(default=8, ge=1, le=30),
    border: int = Query(default=4, ge=0, le=10),
    error_correction: str = Query(default="M", min_length=1, max_length=1),
    _: Annotated[object, Depends(require_permission_for_image("warehouse_ops.labels.view"))] = None,
) -> Response:
    try:
        result = code_generation.generate_qr_code(
            QrCodeGenerateRequest(
                value=value,
                box_size=box_size,
                border=border,
                error_correction=error_correction,
            )
        )
        return _svg_response(result, filename="qrcode.svg")
    except ValueError as exc:
        raise translate_warehouse_error(exc) from exc


@router.post("/utils/entities/barcode", response_model=GeneratedCodePublic)
def generate_entity_barcode(
    payload: WarehouseCodeEntityRequest,
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[object, Depends(require_permission("warehouse_ops.labels.view"))],
) -> GeneratedCodePublic:
    try:
        return code_generation.generate_entity_barcode(svc, payload)
    except Exception as exc:
        raise translate_warehouse_error(exc) from exc


@router.post("/utils/entities/qrcode", response_model=GeneratedCodePublic)
def generate_entity_qrcode(
    payload: WarehouseCodeEntityRequest,
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[object, Depends(require_permission("warehouse_ops.labels.view"))],
) -> GeneratedCodePublic:
    try:
        return code_generation.generate_entity_qr_code(svc, payload)
    except Exception as exc:
        raise translate_warehouse_error(exc) from exc


@router.get("/utils/entities/barcode.svg")
def render_entity_barcode_svg(
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[object, Depends(require_permission_for_image("warehouse_ops.labels.view"))],
    target_type: str = Query(default="RAW"),
    value: str | None = Query(default=None),
    bin_code: str | None = Query(default=None),
    storage_location_code: str | None = Query(default=None),
    storage_type_code: str | None = Query(default=None),
    material_code: str | None = Query(default=None),
    document_no: str | None = Query(default=None),
    label_no: str | None = Query(default=None),
    su_no: str | None = Query(default=None),
    batch_code: str | None = Query(default=None),
    serial_no: str | None = Query(default=None),
) -> Response:
    try:
        result = code_generation.generate_entity_barcode(
            svc,
            WarehouseCodeEntityRequest(
                target_type=target_type,
                value=value,
                bin_code=bin_code,
                storage_location_code=storage_location_code,
                storage_type_code=storage_type_code,
                material_code=material_code,
                document_no=document_no,
                label_no=label_no,
                su_no=su_no,
                batch_code=batch_code,
                serial_no=serial_no,
            ),
        )
        return _svg_response(result, filename="entity-barcode.svg")
    except Exception as exc:
        raise translate_warehouse_error(exc) from exc


@router.get("/utils/entities/qrcode.svg")
def render_entity_qrcode_svg(
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[object, Depends(require_permission_for_image("warehouse_ops.labels.view"))],
    target_type: str = Query(default="RAW"),
    value: str | None = Query(default=None),
    bin_code: str | None = Query(default=None),
    storage_location_code: str | None = Query(default=None),
    storage_type_code: str | None = Query(default=None),
    material_code: str | None = Query(default=None),
    document_no: str | None = Query(default=None),
    label_no: str | None = Query(default=None),
    su_no: str | None = Query(default=None),
    batch_code: str | None = Query(default=None),
    serial_no: str | None = Query(default=None),
) -> Response:
    try:
        result = code_generation.generate_entity_qr_code(
            svc,
            WarehouseCodeEntityRequest(
                target_type=target_type,
                value=value,
                bin_code=bin_code,
                storage_location_code=storage_location_code,
                storage_type_code=storage_type_code,
                material_code=material_code,
                document_no=document_no,
                label_no=label_no,
                su_no=su_no,
                batch_code=batch_code,
                serial_no=serial_no,
            ),
        )
        return _svg_response(result, filename="entity-qrcode.svg")
    except Exception as exc:
        raise translate_warehouse_error(exc) from exc


@router.get("/utils/bins/{bin_code}/barcode.svg")
def render_bin_barcode_svg(
    bin_code: str,
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[object, Depends(require_permission_for_image("warehouse_ops.labels.view"))],
) -> Response:
    try:
        result = code_generation.generate_entity_barcode(
            svc,
            WarehouseCodeEntityRequest(target_type="BIN", bin_code=bin_code),
        )
        return _svg_response(result, filename=f"{bin_code.strip().upper()}-barcode.svg")
    except Exception as exc:
        raise translate_warehouse_error(exc) from exc


@router.get("/utils/bins/{bin_code}/qrcode.svg")
def render_bin_qrcode_svg(
    bin_code: str,
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[object, Depends(require_permission_for_image("warehouse_ops.labels.view"))],
) -> Response:
    try:
        result = code_generation.generate_entity_qr_code(
            svc,
            WarehouseCodeEntityRequest(target_type="BIN", bin_code=bin_code),
        )
        return _svg_response(result, filename=f"{bin_code.strip().upper()}-qrcode.svg")
    except Exception as exc:
        raise translate_warehouse_error(exc) from exc


@router.get("/utils/storage-locations/{storage_location_code}/qrcode.svg")
def render_storage_location_qrcode_svg(
    storage_location_code: str,
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[object, Depends(require_permission_for_image("warehouse_ops.labels.view"))],
) -> Response:
    try:
        result = code_generation.generate_entity_qr_code(
            svc,
            WarehouseCodeEntityRequest(
                target_type="STORAGE_LOCATION",
                storage_location_code=storage_location_code,
            ),
        )
        return _svg_response(result, filename=f"{storage_location_code.strip().upper()}-qrcode.svg")
    except Exception as exc:
        raise translate_warehouse_error(exc) from exc


@router.get("/utils/storage-types/{storage_location_code}/{storage_type_code}/qrcode.svg")
def render_storage_type_qrcode_svg(
    storage_location_code: str,
    storage_type_code: str,
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[object, Depends(require_permission_for_image("warehouse_ops.labels.view"))],
) -> Response:
    try:
        result = code_generation.generate_entity_qr_code(
            svc,
            WarehouseCodeEntityRequest(
                target_type="STORAGE_TYPE",
                storage_location_code=storage_location_code,
                storage_type_code=storage_type_code,
            ),
        )
        filename = f"{storage_location_code.strip().upper()}-{storage_type_code.strip().upper()}-qrcode.svg"
        return _svg_response(result, filename=filename)
    except Exception as exc:
        raise translate_warehouse_error(exc) from exc


@router.get("/utils/bins/{bin_code}", response_model=WarehouseBinLookupPublic)
def get_bin_lookup(
    bin_code: str,
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[object, Depends(require_permission("warehouse_ops.inventory.view"))],
) -> WarehouseBinLookupPublic:
    try:
        return svc.get_bin_lookup(bin_code)
    except Exception as exc:
        raise translate_warehouse_error(exc) from exc


@router.post("/utils/scan", response_model=WarehouseCodeScanResponse)
def scan_code(
    payload: WarehouseCodeScanRequest,
    current: Annotated[CurrentUser, Depends(get_current_user)],
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[object, Depends(require_permission("warehouse_ops.tasks.scan"))],
) -> WarehouseCodeScanResponse:
    try:
        return code_generation.validate_scanned_code(
            svc,
            payload=payload,
            actor_user_id=get_actor_user_id(current),
        )
    except Exception as exc:
        raise translate_warehouse_error(exc) from exc


@router.post("/utils/validate", response_model=WarehouseCodeScanResponse)
def validate_scanned_code(
    payload: WarehouseCodeScanRequest,
    current: Annotated[CurrentUser, Depends(get_current_user)],
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[object, Depends(require_permission("warehouse_ops.tasks.scan"))],
) -> WarehouseCodeScanResponse:
    try:
        return code_generation.validate_scanned_code(
            svc,
            payload=payload,
            actor_user_id=get_actor_user_id(current),
        )
    except Exception as exc:
        raise translate_warehouse_error(exc) from exc


@router.get("/utils/scan-history", response_model=list[WarehouseCodeScanHistoryPublic])
def list_scan_history(
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[object, Depends(require_permission("warehouse_ops.tasks.view"))],
    process_type: str | None = Query(default=None),
    limit: int = Query(default=200, ge=1, le=500),
) -> list[WarehouseCodeScanHistoryPublic]:
    return svc.list_code_scan_history(process_type=process_type, limit=limit)
