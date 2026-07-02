from __future__ import annotations

import os
import tempfile
import uuid
from io import BytesIO
from typing import Annotated

from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile, status
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session

from core.auth import CurrentUser, get_current_user
from core.permissions import require_permission
from db.session import get_db
from modules.errors import ConflictError, NotFoundError
from modules.platform.imports.excel_reader import read_excel
from modules.platform.imports.schemas import ImportResult
from modules.warehouse.schema import (
    BinTransferConfirmRequest,
    BinTransferCreateRequest,
    EmptyBinPublic,
    GoodsReceiptCreateRequest,
    GoodsReceiptFormOptionsPublic,
    InventoryQuantPublic,
    LabelBatchResponse,
    LabelCancelRequest,
    LabelPrintRequest,
    LabelReprintRequest,
    PendingLabelItemPublic,
    PlantTransferConfirmRequest,
    PlantTransferCreateRequest,
    PhysicalInventoryDocumentCreateRequest,
    PhysicalInventoryDocumentPublic,
    PhysicalInventoryCountRequest,
    PhysicalInventoryItemPublic,
    PhysicalInventoryVerifyRequest,
    ReturnConfirmRequest,
    ReturnDocumentCreateRequest,
    PickTaskConfirmRequest,
    PutawayTaskConfirmRequest,
    StorageUnitPublic,
    SupplierReturnCreateRequest,
    SupplierReturnDispatchRequest,
    WarehouseDocumentItemPublic,
    WarehouseDocumentPublic,
    WarehouseLabelPublic,
    WarehouseStockCandidatePublic,
    WarehouseTaskCreateRequest,
    WarehouseTaskPublic,
    WarehouseTaskScanRequest,
    WarehouseTaskScanResponse,
)
from modules.warehouse.service import InvalidWarehouseOperationError, WarehouseOpsService


router = APIRouter(prefix="/warehouse", tags=["warehouse"])

GOODS_RECEIPT_DOCUMENT_TYPES = ("GOODS_RECEIPT",)
ISSUE_ORDER_DOCUMENT_TYPES = ("ISSUE_ORDER",)
ISSUE_RESERVATION_DOCUMENT_TYPES = ("ISSUE_RESERVATION",)
RETURN_ORDER_DOCUMENT_TYPES = ("RETURN_ORDER",)
RETURN_RESERVATION_DOCUMENT_TYPES = ("RETURN_RESERVATION",)
SUPPLIER_RETURN_DOCUMENT_TYPES = ("SUPPLIER_RETURN",)
BIN_TRANSFER_DOCUMENT_TYPES = ("BIN_TRANSFER",)
PLANT_TRANSFER_DOCUMENT_TYPES = ("PLANT_TRANSFER",)


def get_warehouse_ops_service(db: Session = Depends(get_db)) -> WarehouseOpsService:
    return WarehouseOpsService(db)


def _translate_error(exc: Exception) -> HTTPException:
    if isinstance(exc, NotFoundError):
        return HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc))
    if isinstance(exc, ConflictError):
        return HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc))
    if isinstance(exc, (InvalidWarehouseOperationError, ValueError)):
        return HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))
    return HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Internal server error")


@router.get("/inventory/quants", response_model=list[InventoryQuantPublic])
def list_inventory_quants(
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[object, Depends(require_permission("warehouse_ops.inventory.view"))],
    plant_id: int | None = Query(default=None, ge=1),
    warehouse_id: uuid.UUID | None = Query(default=None),
    storage_location_id: uuid.UUID | None = Query(default=None),
    storage_type_id: uuid.UUID | None = Query(default=None),
    bin_id: uuid.UUID | None = Query(default=None),
    material_code: str | None = Query(default=None),
    batch_code: str | None = Query(default=None),
    su_no: str | None = Query(default=None),
    supplier_code: str | None = Query(default=None),
    only_positive: bool = Query(default=True),
    limit: int = Query(default=200, ge=1, le=500),
) -> list[InventoryQuantPublic]:
    return svc.list_inventory_quants(
        plant_id=plant_id,
        warehouse_id=warehouse_id,
        storage_location_id=storage_location_id,
        storage_type_id=storage_type_id,
        bin_id=bin_id,
        material_code=material_code,
        batch_code=batch_code,
        su_no=su_no,
        supplier_code=supplier_code,
        only_positive=only_positive,
        limit=limit,
    )


@router.get("/inventory/empty-bins", response_model=list[EmptyBinPublic])
def list_empty_bins(
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[object, Depends(require_permission("warehouse_ops.inventory.view"))],
    warehouse_id: uuid.UUID | None = Query(default=None),
    storage_location_id: uuid.UUID | None = Query(default=None),
    storage_type_id: uuid.UUID | None = Query(default=None),
    limit: int = Query(default=200, ge=1, le=500),
) -> list[EmptyBinPublic]:
    return svc.list_empty_bins(
        warehouse_id=warehouse_id,
        storage_location_id=storage_location_id,
        storage_type_id=storage_type_id,
        limit=limit,
    )


@router.get("/storage-units/by-su/{su_no}", response_model=StorageUnitPublic)
def get_storage_unit_by_su(
    su_no: str,
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[object, Depends(require_permission("warehouse_ops.storage_units.view"))],
) -> StorageUnitPublic:
    try:
        return svc.get_storage_unit_public(su_no)
    except NotFoundError as exc:
        raise _translate_error(exc) from exc


@router.get("/goods-receipts", response_model=list[WarehouseDocumentPublic])
def list_goods_receipts(
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[object, Depends(require_permission("warehouse_ops.labels.view"))],
    status_filter: str | None = Query(default=None, alias="status"),
    plant_id: int | None = Query(default=None, ge=1),
    warehouse_id: uuid.UUID | None = Query(default=None),
    document_no: str | None = Query(default=None),
    external_reference_no: str | None = Query(default=None),
    material_code: str | None = Query(default=None),
    limit: int = Query(default=200, ge=1, le=500),
) -> list[WarehouseDocumentPublic]:
    return svc.list_documents(
        document_types=GOODS_RECEIPT_DOCUMENT_TYPES,
        status_filter=status_filter,
        plant_id=plant_id,
        warehouse_id=warehouse_id,
        document_no=document_no,
        external_reference_no=external_reference_no,
        material_code=material_code,
        limit=limit,
    )


@router.get("/goods-receipts/form-options", response_model=GoodsReceiptFormOptionsPublic)
def goods_receipt_form_options(
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[object, Depends(require_permission("warehouse_ops.labels.view"))],
) -> GoodsReceiptFormOptionsPublic:
    return svc.build_goods_receipt_form_options()


@router.post("/goods-receipts", response_model=WarehouseDocumentPublic, status_code=status.HTTP_201_CREATED)
def create_goods_receipt(
    payload: GoodsReceiptCreateRequest,
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    current: Annotated[CurrentUser, Depends(get_current_user)],
    _: Annotated[object, Depends(require_permission("warehouse_ops.labels.print"))],
) -> WarehouseDocumentPublic:
    try:
        actor_user_id = int(current.subject)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid token subject",
        ) from exc

    try:
        return svc.create_goods_receipt(payload, actor_user_id=actor_user_id)
    except (ConflictError, NotFoundError, InvalidWarehouseOperationError, ValueError) as exc:
        raise _translate_error(exc) from exc


@router.get("/goods-receipts/import-template")
def download_goods_receipt_import_template(
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[object, Depends(require_permission("warehouse_ops.labels.view"))],
):
    content = svc.build_goods_receipt_import_template()
    return StreamingResponse(
        BytesIO(content),
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={
            "Content-Disposition": 'attachment; filename="goods_receipt_import_template.xlsx"',
        },
    )


@router.post("/goods-receipts/import", response_model=ImportResult)
def import_goods_receipts(
    file: UploadFile = File(...),
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)] = None,
    current: Annotated[CurrentUser, Depends(get_current_user)] = None,
    _: Annotated[object, Depends(require_permission("warehouse_ops.labels.print"))] = None,
) -> ImportResult:
    if not (file.filename or "").lower().endswith(".xlsx"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Upload an .xlsx file generated from the GR import template.",
        )

    tmp = tempfile.NamedTemporaryFile(suffix=".xlsx", delete=False)
    try:
        content = file.file.read()
        tmp.write(content)
        tmp.close()
        rows = read_excel(tmp.name)
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Unable to read the uploaded Excel file.",
        ) from exc
    finally:
        if os.path.exists(tmp.name):
            os.remove(tmp.name)

    try:
        actor_user_id = int(current.subject)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid token subject",
        ) from exc

    try:
        return svc.import_goods_receipts(rows, actor_user_id=actor_user_id)
    except (ConflictError, NotFoundError, InvalidWarehouseOperationError, ValueError) as exc:
        raise _translate_error(exc) from exc


@router.get("/goods-receipts/{document_id}", response_model=WarehouseDocumentPublic)
def get_goods_receipt(
    document_id: uuid.UUID,
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[object, Depends(require_permission("warehouse_ops.labels.view"))],
) -> WarehouseDocumentPublic:
    try:
        return svc.get_document_public(
            document_id,
            allowed_types=GOODS_RECEIPT_DOCUMENT_TYPES,
        )
    except (NotFoundError, InvalidWarehouseOperationError) as exc:
        raise _translate_error(exc) from exc


@router.get(
    "/goods-receipts/{document_id}/items",
    response_model=list[WarehouseDocumentItemPublic],
)
def list_goods_receipt_items(
    document_id: uuid.UUID,
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[object, Depends(require_permission("warehouse_ops.labels.view"))],
) -> list[WarehouseDocumentItemPublic]:
    try:
        return svc.list_document_items(
            document_id,
            allowed_types=GOODS_RECEIPT_DOCUMENT_TYPES,
        )
    except (NotFoundError, InvalidWarehouseOperationError) as exc:
        raise _translate_error(exc) from exc


@router.get("/putaway/pending", response_model=list[WarehouseDocumentItemPublic])
def list_pending_putaway(
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[object, Depends(require_permission("warehouse_ops.tasks.view"))],
    warehouse_id: uuid.UUID | None = Query(default=None),
    material_code: str | None = Query(default=None),
    limit: int = Query(default=200, ge=1, le=500),
) -> list[WarehouseDocumentItemPublic]:
    return svc.list_pending_putaway(
        warehouse_id=warehouse_id,
        material_code=material_code,
        limit=limit,
    )


@router.post("/putaway/tasks/sync", response_model=list[WarehouseTaskPublic])
def sync_putaway_tasks(
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[object, Depends(require_permission("warehouse_ops.tasks.view"))],
    limit: int = Query(default=500, ge=1, le=1000),
) -> list[WarehouseTaskPublic]:
    return svc.sync_putaway_tasks(limit=limit)


@router.get("/labels/pending-print", response_model=list[PendingLabelItemPublic])
def list_pending_print_items(
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[object, Depends(require_permission("warehouse_ops.labels.view"))],
    limit: int = Query(default=200, ge=1, le=500),
) -> list[PendingLabelItemPublic]:
    return svc.list_pending_print_items(limit=limit)


@router.get("/labels", response_model=list[WarehouseLabelPublic])
def list_labels(
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[object, Depends(require_permission("warehouse_ops.labels.view"))],
    label_no: str | None = Query(default=None),
    document_no: str | None = Query(default=None),
    material_code: str | None = Query(default=None),
    su_no: str | None = Query(default=None),
    limit: int = Query(default=200, ge=1, le=500),
) -> list[WarehouseLabelPublic]:
    return svc.list_labels(
        label_no=label_no,
        document_no=document_no,
        material_code=material_code,
        su_no=su_no,
        limit=limit,
    )


@router.get("/labels/{label_no}", response_model=WarehouseLabelPublic)
def get_label(
    label_no: str,
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[object, Depends(require_permission("warehouse_ops.labels.view"))],
) -> WarehouseLabelPublic:
    try:
        return svc.get_label_public(label_no)
    except NotFoundError as exc:
        raise _translate_error(exc) from exc


@router.post("/labels/print", response_model=LabelBatchResponse, status_code=status.HTTP_201_CREATED)
def print_labels(
    payload: LabelPrintRequest,
    current: Annotated[CurrentUser, Depends(get_current_user)],
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[object, Depends(require_permission("warehouse_ops.labels.print"))],
) -> LabelBatchResponse:
    try:
        items = svc.print_labels(
            document_id=payload.document_id,
            item_ids=payload.item_ids,
            copies=payload.copies,
            printer_name=payload.printer_name,
            actor_user_id=int(current.subject),
            label_technology=payload.label_technology,
        )
        return LabelBatchResponse(items=items, total_printed=len(items))
    except (NotFoundError, InvalidWarehouseOperationError) as exc:
        raise _translate_error(exc) from exc


@router.post("/labels/reprint", response_model=LabelBatchResponse)
def reprint_label(
    payload: LabelReprintRequest,
    current: Annotated[CurrentUser, Depends(get_current_user)],
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[object, Depends(require_permission("warehouse_ops.labels.reprint"))],
) -> LabelBatchResponse:
    try:
        items = svc.reprint_label(
            label_no=payload.label_no,
            reason=payload.reason,
            copies=payload.copies,
            actor_user_id=int(current.subject),
            reprint_policy=payload.reprint_policy,
        )
        return LabelBatchResponse(items=items, total_printed=payload.copies)
    except (NotFoundError, InvalidWarehouseOperationError) as exc:
        raise _translate_error(exc) from exc


@router.post("/labels/cancel", response_model=WarehouseLabelPublic)
def cancel_label(
    payload: LabelCancelRequest,
    current: Annotated[CurrentUser, Depends(get_current_user)],
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[object, Depends(require_permission("warehouse_ops.labels.reprint"))],
) -> WarehouseLabelPublic:
    try:
        return svc.cancel_label(
            label_no=payload.label_no,
            reason=payload.reason,
            actor_user_id=int(current.subject),
        )
    except (NotFoundError, InvalidWarehouseOperationError) as exc:
        raise _translate_error(exc) from exc


@router.get("/issues/orders", response_model=list[WarehouseDocumentPublic])
def list_issue_orders(
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[object, Depends(require_permission("warehouse_ops.tasks.view"))],
    status_filter: str | None = Query(default=None, alias="status"),
    plant_id: int | None = Query(default=None, ge=1),
    warehouse_id: uuid.UUID | None = Query(default=None),
    document_no: str | None = Query(default=None),
    external_reference_no: str | None = Query(default=None),
    material_code: str | None = Query(default=None),
    limit: int = Query(default=200, ge=1, le=500),
) -> list[WarehouseDocumentPublic]:
    return svc.list_documents(
        document_types=ISSUE_ORDER_DOCUMENT_TYPES,
        status_filter=status_filter,
        plant_id=plant_id,
        warehouse_id=warehouse_id,
        document_no=document_no,
        external_reference_no=external_reference_no,
        material_code=material_code,
        limit=limit,
    )


@router.get("/issues/reservations", response_model=list[WarehouseDocumentPublic])
def list_issue_reservations(
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[object, Depends(require_permission("warehouse_ops.tasks.view"))],
    status_filter: str | None = Query(default=None, alias="status"),
    plant_id: int | None = Query(default=None, ge=1),
    warehouse_id: uuid.UUID | None = Query(default=None),
    document_no: str | None = Query(default=None),
    external_reference_no: str | None = Query(default=None),
    material_code: str | None = Query(default=None),
    limit: int = Query(default=200, ge=1, le=500),
) -> list[WarehouseDocumentPublic]:
    return svc.list_documents(
        document_types=ISSUE_RESERVATION_DOCUMENT_TYPES,
        status_filter=status_filter,
        plant_id=plant_id,
        warehouse_id=warehouse_id,
        document_no=document_no,
        external_reference_no=external_reference_no,
        material_code=material_code,
        limit=limit,
    )


@router.get("/issues/{document_id}/candidates", response_model=list[WarehouseStockCandidatePublic])
def list_issue_candidates(
    document_id: uuid.UUID,
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[object, Depends(require_permission("warehouse_ops.inventory.view"))],
    limit: int = Query(default=500, ge=1, le=1000),
) -> list[WarehouseStockCandidatePublic]:
    try:
        return svc.list_issue_candidates(document_id, limit=limit)
    except (NotFoundError, InvalidWarehouseOperationError) as exc:
        raise _translate_error(exc) from exc


@router.post(
    "/issues/{document_id}/tasks",
    response_model=list[WarehouseTaskPublic],
    status_code=status.HTTP_201_CREATED,
)
def create_issue_tasks(
    document_id: uuid.UUID,
    payload: WarehouseTaskCreateRequest,
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[object, Depends(require_permission("warehouse_ops.tasks.confirm"))],
) -> list[WarehouseTaskPublic]:
    try:
        return svc.create_issue_tasks(
            document_id,
            assigned_to_user_id=payload.assigned_to_user_id,
            priority=payload.priority,
            due_at=payload.due_at,
        )
    except (ConflictError, NotFoundError, InvalidWarehouseOperationError) as exc:
        raise _translate_error(exc) from exc


@router.get("/tasks", response_model=list[WarehouseTaskPublic])
def list_tasks(
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[object, Depends(require_permission("warehouse_ops.tasks.view"))],
    status_filter: str | None = Query(default=None, alias="status"),
    task_type: str | None = Query(default=None),
    assigned_to_user_id: int | None = Query(default=None, ge=1),
    limit: int = Query(default=200, ge=1, le=500),
) -> list[WarehouseTaskPublic]:
    return svc.list_tasks(
        status_filter=status_filter,
        task_type=task_type,
        assigned_to_user_id=assigned_to_user_id,
        limit=limit,
    )


@router.get("/tasks/{task_id}", response_model=WarehouseTaskPublic)
def get_task(
    task_id: uuid.UUID,
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[object, Depends(require_permission("warehouse_ops.tasks.view"))],
) -> WarehouseTaskPublic:
    try:
        return svc.get_task_public(task_id)
    except NotFoundError as exc:
        raise _translate_error(exc) from exc


@router.post("/tasks/{task_id}/confirm-pick", response_model=WarehouseTaskPublic)
def confirm_pick_task(
    task_id: uuid.UUID,
    payload: PickTaskConfirmRequest,
    current: Annotated[CurrentUser, Depends(get_current_user)],
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[object, Depends(require_permission("warehouse_ops.tasks.confirm"))],
) -> WarehouseTaskPublic:
    try:
        return svc.confirm_pick_task(
            task_id=task_id,
            source_bin_id=payload.source_bin_id,
            storage_unit_id=payload.storage_unit_id,
            confirmed_qty=payload.confirmed_qty,
            actor_user_id=int(current.subject),
        )
    except (ConflictError, NotFoundError, InvalidWarehouseOperationError) as exc:
        raise _translate_error(exc) from exc


@router.post("/tasks/{task_id}/scan", response_model=WarehouseTaskScanResponse)
def scan_task(
    task_id: uuid.UUID,
    payload: WarehouseTaskScanRequest,
    current: Annotated[CurrentUser, Depends(get_current_user)],
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[object, Depends(require_permission("warehouse_ops.tasks.scan"))],
) -> WarehouseTaskScanResponse:
    try:
        valid, matched, message, task = svc.scan_task(
            task_id=task_id,
            scan_type=payload.scan_type,
            scan_value=payload.scan_value,
            actor_user_id=int(current.subject),
        )
        return WarehouseTaskScanResponse(valid=valid, matched_entity=matched, message=message, task=task)
    except NotFoundError as exc:
        raise _translate_error(exc) from exc


@router.post("/putaway/tasks/{task_id}/confirm", response_model=WarehouseTaskPublic)
def confirm_putaway_task(
    task_id: uuid.UUID,
    payload: PutawayTaskConfirmRequest,
    current: Annotated[CurrentUser, Depends(get_current_user)],
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[object, Depends(require_permission("warehouse_ops.tasks.confirm"))],
) -> WarehouseTaskPublic:
    try:
        return svc.confirm_putaway_task(
            task_id=task_id,
            destination_bin_id=payload.destination_bin_id,
            storage_unit_id=payload.storage_unit_id,
            confirmed_qty=payload.confirmed_qty,
            actor_user_id=int(current.subject),
        )
    except (ConflictError, NotFoundError, InvalidWarehouseOperationError) as exc:
        raise _translate_error(exc) from exc


@router.get("/returns/orders", response_model=list[WarehouseDocumentPublic])
def list_return_orders(
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[object, Depends(require_permission("warehouse_ops.tasks.view"))],
    status_filter: str | None = Query(default=None, alias="status"),
    plant_id: int | None = Query(default=None, ge=1),
    warehouse_id: uuid.UUID | None = Query(default=None),
    document_no: str | None = Query(default=None),
    external_reference_no: str | None = Query(default=None),
    material_code: str | None = Query(default=None),
    limit: int = Query(default=200, ge=1, le=500),
) -> list[WarehouseDocumentPublic]:
    return svc.list_documents(
        document_types=RETURN_ORDER_DOCUMENT_TYPES,
        status_filter=status_filter,
        plant_id=plant_id,
        warehouse_id=warehouse_id,
        document_no=document_no,
        external_reference_no=external_reference_no,
        material_code=material_code,
        limit=limit,
    )


@router.get("/returns/orders/{document_id}", response_model=WarehouseDocumentPublic)
def get_return_order(
    document_id: uuid.UUID,
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[object, Depends(require_permission("warehouse_ops.tasks.view"))],
) -> WarehouseDocumentPublic:
    try:
        return svc.get_document_public(
            document_id,
            allowed_types=RETURN_ORDER_DOCUMENT_TYPES,
        )
    except (NotFoundError, InvalidWarehouseOperationError) as exc:
        raise _translate_error(exc) from exc


@router.get(
    "/returns/orders/{document_id}/items",
    response_model=list[WarehouseDocumentItemPublic],
)
def list_return_order_items(
    document_id: uuid.UUID,
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[object, Depends(require_permission("warehouse_ops.tasks.view"))],
) -> list[WarehouseDocumentItemPublic]:
    try:
        return svc.list_document_items(
            document_id,
            allowed_types=RETURN_ORDER_DOCUMENT_TYPES,
        )
    except (NotFoundError, InvalidWarehouseOperationError) as exc:
        raise _translate_error(exc) from exc


@router.post(
    "/returns/orders",
    response_model=WarehouseDocumentPublic,
    status_code=status.HTTP_201_CREATED,
)
def create_return_order(
    payload: ReturnDocumentCreateRequest,
    current: Annotated[CurrentUser, Depends(get_current_user)],
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[object, Depends(require_permission("warehouse_ops.tasks.confirm"))],
) -> WarehouseDocumentPublic:
    try:
        return svc.create_return_document(
            payload,
            document_type="RETURN_ORDER",
            actor_user_id=int(current.subject),
        )
    except (ConflictError, NotFoundError, InvalidWarehouseOperationError, ValueError) as exc:
        raise _translate_error(exc) from exc


@router.get("/returns/reservations", response_model=list[WarehouseDocumentPublic])
def list_return_reservations(
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[object, Depends(require_permission("warehouse_ops.tasks.view"))],
    status_filter: str | None = Query(default=None, alias="status"),
    plant_id: int | None = Query(default=None, ge=1),
    warehouse_id: uuid.UUID | None = Query(default=None),
    document_no: str | None = Query(default=None),
    external_reference_no: str | None = Query(default=None),
    material_code: str | None = Query(default=None),
    limit: int = Query(default=200, ge=1, le=500),
) -> list[WarehouseDocumentPublic]:
    return svc.list_documents(
        document_types=RETURN_RESERVATION_DOCUMENT_TYPES,
        status_filter=status_filter,
        plant_id=plant_id,
        warehouse_id=warehouse_id,
        document_no=document_no,
        external_reference_no=external_reference_no,
        material_code=material_code,
        limit=limit,
    )


@router.get("/returns/reservations/{document_id}", response_model=WarehouseDocumentPublic)
def get_return_reservation(
    document_id: uuid.UUID,
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[object, Depends(require_permission("warehouse_ops.tasks.view"))],
) -> WarehouseDocumentPublic:
    try:
        return svc.get_document_public(
            document_id,
            allowed_types=RETURN_RESERVATION_DOCUMENT_TYPES,
        )
    except (NotFoundError, InvalidWarehouseOperationError) as exc:
        raise _translate_error(exc) from exc


@router.get(
    "/returns/reservations/{document_id}/items",
    response_model=list[WarehouseDocumentItemPublic],
)
def list_return_reservation_items(
    document_id: uuid.UUID,
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[object, Depends(require_permission("warehouse_ops.tasks.view"))],
) -> list[WarehouseDocumentItemPublic]:
    try:
        return svc.list_document_items(
            document_id,
            allowed_types=RETURN_RESERVATION_DOCUMENT_TYPES,
        )
    except (NotFoundError, InvalidWarehouseOperationError) as exc:
        raise _translate_error(exc) from exc


@router.post(
    "/returns/reservations",
    response_model=WarehouseDocumentPublic,
    status_code=status.HTTP_201_CREATED,
)
def create_return_reservation(
    payload: ReturnDocumentCreateRequest,
    current: Annotated[CurrentUser, Depends(get_current_user)],
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[object, Depends(require_permission("warehouse_ops.tasks.confirm"))],
) -> WarehouseDocumentPublic:
    try:
        return svc.create_return_document(
            payload,
            document_type="RETURN_RESERVATION",
            actor_user_id=int(current.subject),
        )
    except (ConflictError, NotFoundError, InvalidWarehouseOperationError, ValueError) as exc:
        raise _translate_error(exc) from exc


@router.post("/returns/{document_id}/confirm", response_model=WarehouseDocumentPublic)
def confirm_return_document(
    document_id: uuid.UUID,
    payload: ReturnConfirmRequest,
    current: Annotated[CurrentUser, Depends(get_current_user)],
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[object, Depends(require_permission("warehouse_ops.tasks.confirm"))],
) -> WarehouseDocumentPublic:
    try:
        return svc.confirm_return_document(
            document_id,
            payload,
            actor_user_id=int(current.subject),
        )
    except (ConflictError, NotFoundError, InvalidWarehouseOperationError, ValueError) as exc:
        raise _translate_error(exc) from exc


@router.get("/supplier-returns", response_model=list[WarehouseDocumentPublic])
def list_supplier_returns(
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[object, Depends(require_permission("warehouse_ops.tasks.view"))],
    status_filter: str | None = Query(default=None, alias="status"),
    plant_id: int | None = Query(default=None, ge=1),
    warehouse_id: uuid.UUID | None = Query(default=None),
    document_no: str | None = Query(default=None),
    external_reference_no: str | None = Query(default=None),
    material_code: str | None = Query(default=None),
    limit: int = Query(default=200, ge=1, le=500),
) -> list[WarehouseDocumentPublic]:
    return svc.list_documents(
        document_types=SUPPLIER_RETURN_DOCUMENT_TYPES,
        status_filter=status_filter,
        plant_id=plant_id,
        warehouse_id=warehouse_id,
        document_no=document_no,
        external_reference_no=external_reference_no,
        material_code=material_code,
        limit=limit,
    )


@router.get("/supplier-returns/{document_id}", response_model=WarehouseDocumentPublic)
def get_supplier_return(
    document_id: uuid.UUID,
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[object, Depends(require_permission("warehouse_ops.tasks.view"))],
) -> WarehouseDocumentPublic:
    try:
        return svc.get_document_public(
            document_id,
            allowed_types=SUPPLIER_RETURN_DOCUMENT_TYPES,
        )
    except (NotFoundError, InvalidWarehouseOperationError) as exc:
        raise _translate_error(exc) from exc


@router.get(
    "/supplier-returns/{document_id}/items",
    response_model=list[WarehouseDocumentItemPublic],
)
def list_supplier_return_items(
    document_id: uuid.UUID,
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[object, Depends(require_permission("warehouse_ops.tasks.view"))],
) -> list[WarehouseDocumentItemPublic]:
    try:
        return svc.list_document_items(
            document_id,
            allowed_types=SUPPLIER_RETURN_DOCUMENT_TYPES,
        )
    except (NotFoundError, InvalidWarehouseOperationError) as exc:
        raise _translate_error(exc) from exc


@router.post(
    "/supplier-returns",
    response_model=WarehouseDocumentPublic,
    status_code=status.HTTP_201_CREATED,
)
def create_supplier_return(
    payload: SupplierReturnCreateRequest,
    current: Annotated[CurrentUser, Depends(get_current_user)],
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[object, Depends(require_permission("warehouse_ops.tasks.confirm"))],
) -> WarehouseDocumentPublic:
    try:
        return svc.create_supplier_return_document(
            payload,
            actor_user_id=int(current.subject),
        )
    except (ConflictError, NotFoundError, InvalidWarehouseOperationError, ValueError) as exc:
        raise _translate_error(exc) from exc


@router.post(
    "/supplier-returns/{document_id}/dispatch",
    response_model=WarehouseDocumentPublic,
)
def dispatch_supplier_return(
    document_id: uuid.UUID,
    payload: SupplierReturnDispatchRequest,
    current: Annotated[CurrentUser, Depends(get_current_user)],
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[object, Depends(require_permission("warehouse_ops.tasks.confirm"))],
) -> WarehouseDocumentPublic:
    try:
        return svc.dispatch_supplier_return_document(
            document_id,
            payload,
            actor_user_id=int(current.subject),
        )
    except (ConflictError, NotFoundError, InvalidWarehouseOperationError, ValueError) as exc:
        raise _translate_error(exc) from exc


@router.get("/transfers/bin-to-bin", response_model=list[WarehouseDocumentPublic])
def list_bin_transfers(
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[object, Depends(require_permission("warehouse_ops.tasks.view"))],
    status_filter: str | None = Query(default=None, alias="status"),
    plant_id: int | None = Query(default=None, ge=1),
    warehouse_id: uuid.UUID | None = Query(default=None),
    document_no: str | None = Query(default=None),
    external_reference_no: str | None = Query(default=None),
    material_code: str | None = Query(default=None),
    limit: int = Query(default=200, ge=1, le=500),
) -> list[WarehouseDocumentPublic]:
    return svc.list_documents(
        document_types=BIN_TRANSFER_DOCUMENT_TYPES,
        status_filter=status_filter,
        plant_id=plant_id,
        warehouse_id=warehouse_id,
        document_no=document_no,
        external_reference_no=external_reference_no,
        material_code=material_code,
        limit=limit,
    )


@router.get("/transfers/bin-to-bin/{document_id}", response_model=WarehouseDocumentPublic)
def get_bin_transfer(
    document_id: uuid.UUID,
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[object, Depends(require_permission("warehouse_ops.tasks.view"))],
) -> WarehouseDocumentPublic:
    try:
        return svc.get_document_public(
            document_id,
            allowed_types=BIN_TRANSFER_DOCUMENT_TYPES,
        )
    except (NotFoundError, InvalidWarehouseOperationError) as exc:
        raise _translate_error(exc) from exc


@router.get(
    "/transfers/bin-to-bin/{document_id}/items",
    response_model=list[WarehouseDocumentItemPublic],
)
def list_bin_transfer_items(
    document_id: uuid.UUID,
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[object, Depends(require_permission("warehouse_ops.tasks.view"))],
) -> list[WarehouseDocumentItemPublic]:
    try:
        return svc.list_document_items(
            document_id,
            allowed_types=BIN_TRANSFER_DOCUMENT_TYPES,
        )
    except (NotFoundError, InvalidWarehouseOperationError) as exc:
        raise _translate_error(exc) from exc


@router.post(
    "/transfers/bin-to-bin",
    response_model=WarehouseDocumentPublic,
    status_code=status.HTTP_201_CREATED,
)
def create_bin_transfer(
    payload: BinTransferCreateRequest,
    current: Annotated[CurrentUser, Depends(get_current_user)],
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[object, Depends(require_permission("warehouse_ops.tasks.confirm"))],
) -> WarehouseDocumentPublic:
    try:
        return svc.create_bin_transfer_document(
            payload,
            actor_user_id=int(current.subject),
        )
    except (ConflictError, NotFoundError, InvalidWarehouseOperationError, ValueError) as exc:
        raise _translate_error(exc) from exc


@router.post(
    "/transfers/bin-to-bin/{document_id}/confirm",
    response_model=WarehouseDocumentPublic,
)
def confirm_bin_transfer(
    document_id: uuid.UUID,
    payload: BinTransferConfirmRequest,
    current: Annotated[CurrentUser, Depends(get_current_user)],
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[object, Depends(require_permission("warehouse_ops.tasks.confirm"))],
) -> WarehouseDocumentPublic:
    try:
        return svc.confirm_bin_transfer_document(
            document_id,
            payload,
            actor_user_id=int(current.subject),
        )
    except (ConflictError, NotFoundError, InvalidWarehouseOperationError, ValueError) as exc:
        raise _translate_error(exc) from exc


@router.get("/transfers/plant-to-plant", response_model=list[WarehouseDocumentPublic])
def list_plant_transfers(
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[object, Depends(require_permission("warehouse_ops.tasks.view"))],
    status_filter: str | None = Query(default=None, alias="status"),
    plant_id: int | None = Query(default=None, ge=1),
    warehouse_id: uuid.UUID | None = Query(default=None),
    document_no: str | None = Query(default=None),
    external_reference_no: str | None = Query(default=None),
    material_code: str | None = Query(default=None),
    limit: int = Query(default=200, ge=1, le=500),
) -> list[WarehouseDocumentPublic]:
    return svc.list_documents(
        document_types=PLANT_TRANSFER_DOCUMENT_TYPES,
        status_filter=status_filter,
        plant_id=plant_id,
        warehouse_id=warehouse_id,
        document_no=document_no,
        external_reference_no=external_reference_no,
        material_code=material_code,
        limit=limit,
    )


@router.get(
    "/transfers/plant-to-plant/{document_id}",
    response_model=WarehouseDocumentPublic,
)
def get_plant_transfer(
    document_id: uuid.UUID,
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[object, Depends(require_permission("warehouse_ops.tasks.view"))],
) -> WarehouseDocumentPublic:
    try:
        return svc.get_document_public(
            document_id,
            allowed_types=PLANT_TRANSFER_DOCUMENT_TYPES,
        )
    except (NotFoundError, InvalidWarehouseOperationError) as exc:
        raise _translate_error(exc) from exc


@router.get(
    "/transfers/plant-to-plant/{document_id}/items",
    response_model=list[WarehouseDocumentItemPublic],
)
def list_plant_transfer_items(
    document_id: uuid.UUID,
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[object, Depends(require_permission("warehouse_ops.tasks.view"))],
) -> list[WarehouseDocumentItemPublic]:
    try:
        return svc.list_document_items(
            document_id,
            allowed_types=PLANT_TRANSFER_DOCUMENT_TYPES,
        )
    except (NotFoundError, InvalidWarehouseOperationError) as exc:
        raise _translate_error(exc) from exc


@router.post(
    "/transfers/plant-to-plant",
    response_model=WarehouseDocumentPublic,
    status_code=status.HTTP_201_CREATED,
)
def create_plant_transfer(
    payload: PlantTransferCreateRequest,
    current: Annotated[CurrentUser, Depends(get_current_user)],
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[object, Depends(require_permission("warehouse_ops.tasks.confirm"))],
) -> WarehouseDocumentPublic:
    try:
        return svc.create_plant_transfer_document(
            payload,
            actor_user_id=int(current.subject),
        )
    except (ConflictError, NotFoundError, InvalidWarehouseOperationError, ValueError) as exc:
        raise _translate_error(exc) from exc


@router.post(
    "/transfers/plant-to-plant/{document_id}/confirm",
    response_model=WarehouseDocumentPublic,
)
def confirm_plant_transfer(
    document_id: uuid.UUID,
    payload: PlantTransferConfirmRequest,
    current: Annotated[CurrentUser, Depends(get_current_user)],
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[object, Depends(require_permission("warehouse_ops.tasks.confirm"))],
) -> WarehouseDocumentPublic:
    try:
        return svc.confirm_plant_transfer_document(
            document_id,
            payload,
            actor_user_id=int(current.subject),
        )
    except (ConflictError, NotFoundError, InvalidWarehouseOperationError, ValueError) as exc:
        raise _translate_error(exc) from exc


@router.get(
    "/physical-inventory/documents",
    response_model=list[PhysicalInventoryDocumentPublic],
)
def list_physical_inventory_documents(
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[object, Depends(require_permission("warehouse_ops.physical_inventory.view"))],
    status_filter: str | None = Query(default=None, alias="status"),
    plant_id: int | None = Query(default=None, ge=1),
    warehouse_id: uuid.UUID | None = Query(default=None),
    limit: int = Query(default=200, ge=1, le=500),
) -> list[PhysicalInventoryDocumentPublic]:
    return svc.list_physical_inventory_documents(
        status_filter=status_filter,
        plant_id=plant_id,
        warehouse_id=warehouse_id,
        limit=limit,
    )


@router.post(
    "/physical-inventory/documents",
    response_model=PhysicalInventoryDocumentPublic,
    status_code=status.HTTP_201_CREATED,
)
def create_physical_inventory_document(
    payload: PhysicalInventoryDocumentCreateRequest,
    current: Annotated[CurrentUser, Depends(get_current_user)],
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[object, Depends(require_permission("warehouse_ops.physical_inventory.count"))],
) -> PhysicalInventoryDocumentPublic:
    try:
        return svc.create_physical_inventory_document(
            payload,
            actor_user_id=int(current.subject),
        )
    except (ConflictError, NotFoundError, InvalidWarehouseOperationError) as exc:
        raise _translate_error(exc) from exc


@router.get(
    "/physical-inventory/documents/{document_id}",
    response_model=PhysicalInventoryDocumentPublic,
)
def get_physical_inventory_document(
    document_id: uuid.UUID,
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[object, Depends(require_permission("warehouse_ops.physical_inventory.view"))],
) -> PhysicalInventoryDocumentPublic:
    try:
        return svc.get_physical_inventory_document_public(document_id)
    except NotFoundError as exc:
        raise _translate_error(exc) from exc


@router.get(
    "/physical-inventory/documents/{document_id}/items",
    response_model=list[PhysicalInventoryItemPublic],
)
def list_physical_inventory_document_items(
    document_id: uuid.UUID,
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[object, Depends(require_permission("warehouse_ops.physical_inventory.view"))],
) -> list[PhysicalInventoryItemPublic]:
    try:
        return svc.list_physical_inventory_document_items(document_id)
    except NotFoundError as exc:
        raise _translate_error(exc) from exc


@router.post(
    "/physical-inventory/documents/{document_id}/generate-items",
    response_model=list[PhysicalInventoryItemPublic],
    status_code=status.HTTP_201_CREATED,
)
def generate_physical_inventory_items(
    document_id: uuid.UUID,
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[object, Depends(require_permission("warehouse_ops.physical_inventory.count"))],
) -> list[PhysicalInventoryItemPublic]:
    try:
        return svc.generate_physical_inventory_items(document_id)
    except (ConflictError, NotFoundError, InvalidWarehouseOperationError) as exc:
        raise _translate_error(exc) from exc


@router.post("/physical-inventory/items/{item_id}/count", response_model=PhysicalInventoryItemPublic)
def count_physical_inventory_item(
    item_id: uuid.UUID,
    payload: PhysicalInventoryCountRequest,
    current: Annotated[CurrentUser, Depends(get_current_user)],
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[object, Depends(require_permission("warehouse_ops.physical_inventory.count"))],
) -> PhysicalInventoryItemPublic:
    try:
        return svc.count_physical_inventory_item(
            item_id=item_id,
            counted_qty=payload.counted_qty,
            remarks=payload.remarks,
            actor_user_id=int(current.subject),
        )
    except (NotFoundError, InvalidWarehouseOperationError) as exc:
        raise _translate_error(exc) from exc


@router.post("/physical-inventory/items/{item_id}/verify", response_model=PhysicalInventoryItemPublic)
def verify_physical_inventory_item(
    item_id: uuid.UUID,
    payload: PhysicalInventoryVerifyRequest,
    current: Annotated[CurrentUser, Depends(get_current_user)],
    svc: Annotated[WarehouseOpsService, Depends(get_warehouse_ops_service)],
    _: Annotated[object, Depends(require_permission("warehouse_ops.physical_inventory.verify"))],
) -> PhysicalInventoryItemPublic:
    try:
        return svc.verify_physical_inventory_item(
            item_id=item_id,
            remarks=payload.remarks,
            actor_user_id=int(current.subject),
        )
    except (NotFoundError, InvalidWarehouseOperationError) as exc:
        raise _translate_error(exc) from exc
