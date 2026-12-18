"""Read-only, warehouse-scoped dashboard projections. No operational list hydration."""
from datetime import datetime, timezone
from decimal import Decimal
from sqlalchemy import and_, case, func, or_, select
from modules.platform.bin.model import Bin
from modules.platform.storage_location.model import StorageLocation
from modules.platform.warehouse.model import Warehouse
from modules.warehouse.model import InventoryQuant, Material, WarehouseDocument, WarehouseDocumentItem, WarehouseLabel, WarehouseTask, QualityInspection
from modules.warehouse.reservations.model import WarehouseReservation, WarehouseReservationItem
from modules.warehouse.service import PUTAWAY_DOCUMENT_TYPES


def scoped(stmt, column, ids):
    return stmt.where(column.in_(ids)) if ids is not None else stmt


def material_projection(ids):
    stock = scoped(select(InventoryQuant.material_id, func.sum(InventoryQuant.available_qty).label('qty'))
                   .group_by(InventoryQuant.material_id), InventoryQuant.warehouse_id, ids).subquery()
    qty = func.coalesce(stock.c.qty, 0)
    status = case((qty <= 0, 'Out of Stock'),
                  (and_(Material.reorder_level.is_not(None), qty <= Material.reorder_level), 'Low Stock'),
                  else_='Sufficient Stock')
    return select(Material.material_code.label('code'), Material.material_name.label('name'), Material.base_uom.label('uom'),
                  Material.reorder_level.label('reorder'), qty.label('qty'), status.label('status')).outerjoin(stock, stock.c.material_id == Material.id).subquery()


def stock_counts(db, ids):
    rows = material_projection(ids)
    counts = dict(db.execute(select(rows.c.status, func.count()).group_by(rows.c.status)).all())
    low, out, normal = (counts.get(s, 0) for s in ('Low Stock', 'Out of Stock', 'Sufficient Stock'))
    total = low + out + normal
    return dict(total=total, all=low + out, low=low, out=out, normal=normal)


def attention(db, ids, warehouse_code='', status='all', show_all=False, page=1, page_size=5):
    rows = material_projection(ids)
    stmt = select(rows)
    if status in ('Low Stock', 'Out of Stock'):
        stmt = stmt.where(rows.c.status == status)
    elif not show_all:
        stmt = stmt.where(rows.c.status.in_(('Low Stock', 'Out of Stock')))
    counts = stock_counts(db, ids)
    count_key = {'Low Stock': 'low', 'Out of Stock': 'out'}.get(status, 'total' if show_all else 'all')
    total = counts[count_key]
    data = db.execute(stmt.order_by(rows.c.qty, rows.c.code).offset((page - 1) * page_size).limit(page_size)).mappings()
    return dict(total=total, counts=counts, items=[dict(code=r['code'], name=r['name'], uom=r['uom'],
        warehouse=warehouse_code or '—', qty=str(r['qty']), reorderLevel=str(r['reorder'] or 0),
        minStock=max(1, int(Decimal(r['reorder']) * Decimal('.4') + Decimal('.5'))) if r['reorder'] is not None else 0,
        status=r['status']) for r in data])


def putaway_documents(ids, actor_id=None, *, include_progress=True):
    # Match the existing document-level OPEN / IN_PROGRESS / CLOSED tab semantics.
    from modules.warehouse.model import WarehouseTaskScan
    valid_scan = select(WarehouseTaskScan.id).where(WarehouseTaskScan.task_id == WarehouseTask.id,
        WarehouseTaskScan.is_valid.is_(True)).exists()
    done = or_(WarehouseTask.status.in_(('CONFIRMED', 'COMPLETED', 'CLOSED')), WarehouseTask.confirmed_qty >= WarehouseTask.planned_qty)
    progress = or_(WarehouseTask.status == 'IN_PROGRESS', WarehouseTask.confirmed_qty > 0, valid_scan) if include_progress else False
    if actor_id is not None and include_progress:
        from modules.warehouse.model import WarehouseDraft
        saved = (select(WarehouseDraft.id).join(WarehouseDocument, WarehouseDocument.document_no == WarehouseDraft.gr_number)
                 .where(WarehouseDocument.id == WarehouseTask.document_id, WarehouseDraft.transaction_type == 'PUTAWAY',
                        WarehouseDraft.user_id == actor_id, WarehouseDraft.status != 'COMPLETED').exists())
        progress = or_(progress, saved)
    status = case((func.min(case((done, 1), else_=0)) == 1, 'CLOSED'),
                  (func.max(case((progress, 1), else_=0)) == 1, 'IN_PROGRESS'), else_='OPEN')
    stmt = (select(WarehouseTask.document_id.label('document_id'), status.label('status'))
            .where(WarehouseTask.task_type == 'PUTAWAY', WarehouseTask.document_id.is_not(None))
            .group_by(WarehouseTask.document_id))
    return scoped(stmt, WarehouseTask.warehouse_id, ids).subquery()


def overview(db, ids, allowed, *, include_charts=True):
    count = lambda stmt: int(db.scalar(stmt) or 0)
    zero = dict(empty_bin_count=0, occupied_bin_count=0, pending_print_count=0, pending_putaway_count=0,
                goods_receipts_count=0, materials_count=0, reservations_count=0,
                receipt_daily=[], reservation_daily=[], movement_daily=[], stock_status=dict(total=0, all=0, low=0, out=0, normal=0))
    result = dict(zero, generated_at=datetime.now(timezone.utc).isoformat(), includes_charts=include_charts)
    result['material_attention_allowed'] = allowed('warehouse_ops.inventory.view') and (allowed('warehouse_ops.materials.view') or allowed('warehouse_ops.labels.view'))
    if allowed('warehouse_ops.inventory.view'):
        occupied = scoped(select(InventoryQuant.bin_id).where(InventoryQuant.bin_id.is_not(None),
                    InventoryQuant.available_qty > 0)
                    .distinct(), InventoryQuant.warehouse_id, ids)
        bins = select(func.count()).select_from(Bin).join(StorageLocation)
        bins = scoped(bins, StorageLocation.warehouse_id, ids)
        bin_counts = db.execute(select(bins.where(Bin.id.not_in(occupied)).scalar_subquery(),
            select(func.count()).select_from(occupied.subquery()).scalar_subquery())).one()
        result['occupied_bin_count'] = int(bin_counts[1])
        result['empty_bin_count'] = int(bin_counts[0])
        if include_charts and result['material_attention_allowed']:
            result['stock_status'] = stock_counts(db, ids)
    if allowed('warehouse_ops.materials.view'):
        result['materials_count'] = count(select(func.count()).select_from(Material))
    docs = scoped(select(WarehouseDocument), WarehouseDocument.warehouse_id, ids).subquery()
    if allowed('warehouse_ops.labels.view'):
        if include_charts:
            day = func.date(func.coalesce(docs.c.posting_date, docs.c.document_date, docs.c.created_at))
            receipts = select(day.label('day'), func.count().label('count')).where(docs.c.document_type == 'GOODS_RECEIPT').group_by(day)
            result['receipt_daily'] = [dict(posting_date=str(r.day), count=r.count) for r in db.execute(receipts)]
            result['goods_receipts_count'] = sum(r['count'] for r in result['receipt_daily'])
        else:
            result['goods_receipts_count'] = count(select(func.count()).select_from(docs).where(docs.c.document_type == 'GOODS_RECEIPT'))
        printed = select(WarehouseLabel.document_item_id).where(WarehouseLabel.document_item_id.is_not(None), WarehouseLabel.status == 'ACTIVE')
        unready = (select(WarehouseDocumentItem.id).join(WarehouseDocument).join(Warehouse, Warehouse.id == WarehouseDocument.warehouse_id)
            .outerjoin(QualityInspection, QualityInspection.document_item_id == WarehouseDocumentItem.id)
            .where(WarehouseDocument.document_type == 'GOODS_RECEIPT', Warehouse.is_quality_inspection_enabled.is_(True),
                   or_(QualityInspection.id.is_(None), QualityInspection.status.in_(('PENDING', 'REJECTED')), QualityInspection.accepted_qty <= 0)))
        pending = select(func.count(func.distinct(WarehouseDocument.id))).select_from(WarehouseDocumentItem).join(WarehouseDocument).where(
            WarehouseDocument.document_type.in_(PUTAWAY_DOCUMENT_TYPES), WarehouseDocumentItem.id.not_in(printed),
            WarehouseDocumentItem.id.not_in(unready))
        result['pending_print_count'] = count(scoped(pending, WarehouseDocument.warehouse_id, ids))
    if allowed('warehouse_ops.tasks.view'):
        putaways = putaway_documents(ids, include_progress=False)
        if not include_charts:
            result['pending_putaway_count'] = count(select(func.count()).select_from(putaways).where(putaways.c.status != 'CLOSED'))
            result['reservations_count'] = count(scoped(select(func.count()).select_from(WarehouseReservation), WarehouseReservation.warehouse_id, ids))
            return result
        pday = func.date(func.coalesce(WarehouseDocument.posting_date, WarehouseDocument.document_date, WarehouseDocument.created_at))
        prows = db.execute(select(pday.label('day'), func.count().label('count'),
            func.sum(case((putaways.c.status != 'CLOSED', 1), else_=0)).label('pending'))
            .join(putaways, putaways.c.document_id == WarehouseDocument.id).group_by(pday)).all()
        result['pending_putaway_count'] = sum(r.pending for r in prows)
        movements = [dict(day=str(r.day), key='putaway', count=r.count) for r in prows]
        day = func.date(func.coalesce(docs.c.posting_date, docs.c.document_date, docs.c.created_at))
        # Legacy transfer documents remain the source used by the existing movement chart.
        # JSON GROUP BY is unsupported on PostgreSQL JSON: extract only transfer classification.
        op = docs.c.meta_json['operation'].as_string()
        typ = docs.c.meta_json['transfer_type'].as_string()
        kinds = {'BIN_TRANSFER': 'bin', 'STORAGE_LOCATION_TRANSFER': 'sl', 'PLANT_TRANSFER': 'plant'}
        stmt = select(day.label('day'), docs.c.document_type.label('kind'), op.label('operation'), typ.label('type'),
                      func.count().label('count')).where(docs.c.document_type.in_(kinds)).group_by(day, docs.c.document_type, op, typ)
        for r in db.execute(stmt):
            series = 'wh' if r.kind == 'PLANT_TRANSFER' and (r.operation == 'warehouse_transfer' or r.type == 'WAREHOUSE') else kinds[r.kind]
            movements.append(dict(day=str(r.day), key=series, count=r.count))
        result['movement_daily'] = movements
        has_return = select(WarehouseReservationItem.id).where(WarehouseReservationItem.warehouse_reservation_id == WarehouseReservation.id,
                                                             WarehouseReservationItem.returned_quantity > 0).exists()
        has_issued = select(WarehouseReservationItem.id).where(WarehouseReservationItem.warehouse_reservation_id == WarehouseReservation.id,
                                                             WarehouseReservationItem.issued_quantity > 0).exists()
        has_items = select(WarehouseReservationItem.id).where(WarehouseReservationItem.warehouse_reservation_id == WarehouseReservation.id).exists()
        has_open_line = select(WarehouseReservationItem.id).where(WarehouseReservationItem.warehouse_reservation_id == WarehouseReservation.id,
                                                                WarehouseReservationItem.open_quantity > 0).exists()
        issue = and_(WarehouseReservation.process_type == 'ISSUE', WarehouseReservation.status.in_(('OPEN', 'IN_PROGRESS', 'PARTIAL')), ~has_issued, has_open_line)
        returned = or_(WarehouseReservation.status.in_(('RETURN', 'RETURNED')), has_return)
        closed_res = or_(WarehouseReservation.status.in_(('CLOSED', 'COMPLETED')), has_issued, and_(has_items, ~has_open_line))
        day = func.date(func.coalesce(WarehouseReservation.reservation_date, WarehouseReservation.created_at))
        stmt = select(day.label('day'), func.sum(case((issue, 1), else_=0)).label('issues'),
                      func.sum(case((returned, 1), else_=0)).label('returns'),
                      func.sum(case((closed_res, 1), else_=0)).label('closed'),
                      func.count().label('total')).group_by(day)
        stmt = scoped(stmt, WarehouseReservation.warehouse_id, ids)
        reservations = db.execute(stmt).all()
        result['reservation_daily'] = [dict(reservation_date=str(r.day), issue_count=r.issues or 0, return_count=r.returns or 0, closed_count=r.closed or 0) for r in reservations]
        result['reservations_count'] = sum(r.total for r in reservations)
        for r in reservations:
            movements.append(dict(day=str(r.day), key='reservation', count=r.closed or 0))
    return result
