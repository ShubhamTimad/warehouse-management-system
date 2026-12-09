"""Document-paginated, read-only putaway queue. Existing mutation APIs are unchanged."""
from sqlalchemy import func, or_, select
from sqlalchemy.orm import joinedload
from modules.platform.org_units.model import OrgUnit
from modules.platform.warehouse.model import Warehouse
from modules.warehouse.model import Material, WarehouseDocument, WarehouseDocumentItem, WarehouseTask, WarehouseTaskScan
from modules.platform.dashboard.overview import putaway_documents


def queue(svc, ids, search='', status='all', from_date=None, to_date=None, page=1, page_size=10, document_id=None, actor_id=None, draft_id=None):
    grouped = putaway_documents(ids, actor_id)
    day = func.date(func.coalesce(WarehouseDocument.posting_date, WarehouseDocument.document_date, WarehouseDocument.created_at))
    stmt = select(grouped.c.document_id, grouped.c.status, day.label('day'), WarehouseDocument.document_no).join(WarehouseDocument, WarehouseDocument.id == grouped.c.document_id)
    if draft_id:
        from modules.warehouse.model import WarehouseDraft
        draft_doc = select(WarehouseDraft.gr_number).where(WarehouseDraft.id == draft_id, WarehouseDraft.user_id == actor_id, WarehouseDraft.transaction_type == 'PUTAWAY')
        stmt = stmt.where(WarehouseDocument.document_no.in_(draft_doc))
    if document_id:
        stmt = stmt.where(grouped.c.document_id == document_id)
    if from_date:
        stmt = stmt.where(day >= from_date)
    if to_date:
        stmt = stmt.where(day <= to_date)
    base = stmt.subquery()
    totals = dict(svc._db.execute(select(base.c.status, func.count()).group_by(base.c.status)).all())
    counts = dict(all=sum(totals.values()), open=totals.get('OPEN', 0), in_progress=totals.get('IN_PROGRESS', 0), closed=totals.get('CLOSED', 0))
    if status in ('open', 'in_progress', 'closed'):
        stmt = stmt.where(grouped.c.status == {'open':'OPEN','in_progress':'IN_PROGRESS','closed':'CLOSED'}[status])
    if search.strip():
        pattern = '%' + search.strip().replace('\\', '\\\\').replace('%', '\\%').replace('_', '\\_') + '%'
        mat = (select(WarehouseTask.id).join(Material, Material.id == WarehouseTask.material_id)
               .where(WarehouseTask.document_id == WarehouseDocument.id, or_(Material.material_code.ilike(pattern, escape='\\'), Material.material_name.ilike(pattern, escape='\\'))).exists())
        from modules.warehouse.model import Supplier
        supplier = select(Supplier.id).where(Supplier.id == WarehouseDocument.supplier_id,
            or_(Supplier.supplier_code.ilike(pattern, escape='\\'), Supplier.supplier_name.ilike(pattern, escape='\\'))).exists()
        wh = select(Warehouse.id).where(Warehouse.id == WarehouseDocument.warehouse_id, Warehouse.warehouse_code.ilike(pattern, escape='\\')).exists()
        plant = select(OrgUnit.id).where(OrgUnit.id == WarehouseDocument.plant_id, OrgUnit.code.ilike(pattern, escape='\\')).exists()
        stmt = stmt.where(or_(WarehouseDocument.document_no.ilike(pattern, escape='\\'), grouped.c.status.ilike(pattern, escape='\\'), mat, supplier, wh, plant))
    total = svc._db.scalar(select(func.count()).select_from(stmt.subquery())) or 0
    page_rows = svc._db.execute(stmt.order_by(day.desc(), WarehouseDocument.document_no).offset((page - 1) * page_size).limit(page_size)).all()
    doc_ids = [r.document_id for r in page_rows]
    statuses = {r.document_id: r.status for r in page_rows}
    if not doc_ids:
        return dict(tasks=[], goods_receipts=[], total=total, counts=counts)
    tasks = svc._db.scalars(select(WarehouseTask).where(WarehouseTask.task_type == 'PUTAWAY', WarehouseTask.document_id.in_(doc_ids))
        .options(joinedload(WarehouseTask.document), joinedload(WarehouseTask.document_item).joinedload(WarehouseDocumentItem.material),
                 joinedload(WarehouseTask.document_item).joinedload(WarehouseDocumentItem.batch), joinedload(WarehouseTask.document_item).joinedload(WarehouseDocumentItem.storage_unit),
                 joinedload(WarehouseTask.material), joinedload(WarehouseTask.batch), joinedload(WarehouseTask.storage_unit),
                 joinedload(WarehouseTask.warehouse), joinedload(WarehouseTask.from_bin), joinedload(WarehouseTask.to_bin))).all()
    scans_by_task = {t.id: [] for t in tasks}
    # Select only fresh valid scans for this page. Do not hydrate all history and
    # then query it once again for every line during serialization.
    scans = svc._db.scalars(select(WarehouseTaskScan).where(
        WarehouseTaskScan.task_id.in_(scans_by_task), WarehouseTaskScan.is_valid.is_(True)
    ).order_by(WarehouseTaskScan.scanned_at.asc()))
    for scan in scans:
        scans_by_task[scan.task_id].append(scan)
    docs = svc._db.scalars(select(WarehouseDocument).where(WarehouseDocument.id.in_(doc_ids))
                          .options(joinedload(WarehouseDocument.warehouse), joinedload(WarehouseDocument.plant), joinedload(WarehouseDocument.supplier))).all()
    receipts = [dict(id=str(d.id), document_no=d.document_no, putaway_status=statuses[d.id], posting_date=d.posting_date, document_date=d.document_date,
        created_at=d.created_at, plant_code=d.plant.code if d.plant else '', warehouse_code=d.warehouse.warehouse_code if d.warehouse else '',
        supplier_code=d.supplier.supplier_code if d.supplier else '', supplier_name=d.supplier.supplier_name if d.supplier else '',
        external_reference_no=d.external_reference_no, **{k:v for k,v in (d.meta_json or {}).items() if k in ('po_number','delivery_note','bill_of_lading')}) for d in docs]
    return dict(tasks=[svc._serialize_task(t, scans=scans_by_task[t.id]) for t in tasks], goods_receipts=receipts, total=total, counts=counts)


def bin_options(svc, task):
    from modules.platform.bin.model import Bin
    from modules.platform.storage_location.model import StorageLocation
    from modules.warehouse.model import InventoryQuant
    positive = InventoryQuant.available_qty > 0
    occupied = select(InventoryQuant.bin_id).where(InventoryQuant.warehouse_id == task.warehouse_id, positive, InventoryQuant.bin_id.is_not(None))
    bins = (select(Bin.id, Bin.bin_code, StorageLocation.storage_location_code, Warehouse.warehouse_code)
            .join(StorageLocation, StorageLocation.id == Bin.storage_location_id).join(Warehouse, Warehouse.id == StorageLocation.warehouse_id)
            .where(Warehouse.id == task.warehouse_id))
    empty = [dict(id=str(r.id), bin_code=r.bin_code, storage_location_code=r.storage_location_code, warehouse_code=r.warehouse_code) for r in svc._db.execute(bins.where(Bin.id.not_in(occupied)).order_by(Bin.bin_code))]
    material = task.material or (task.document_item.material if task.document_item else None)
    stmt = (select(Bin.id, Bin.bin_code, StorageLocation.storage_location_code, Warehouse.warehouse_code,
                   InventoryQuant.uom, func.sum(InventoryQuant.available_qty).label('available_qty'))
            .join(StorageLocation, StorageLocation.id == Bin.storage_location_id).join(Warehouse, Warehouse.id == StorageLocation.warehouse_id)
            .join(InventoryQuant, InventoryQuant.bin_id == Bin.id)
            .where(Warehouse.id == task.warehouse_id,
                   InventoryQuant.warehouse_id == task.warehouse_id, InventoryQuant.material_id == (material.id if material else task.material_id), InventoryQuant.available_qty > 0)
            .group_by(Bin.id, Bin.bin_code, StorageLocation.storage_location_code, Warehouse.warehouse_code, InventoryQuant.uom).order_by(Bin.bin_code))
    quants = [dict(id=str(r.id), bin_id=str(r.id), bin_code=r.bin_code, storage_location_code=r.storage_location_code,
                   warehouse_code=r.warehouse_code, material_code=material.material_code if material else '', available_qty=str(r.available_qty), uom=r.uom) for r in svc._db.execute(stmt)]
    return dict(quants=quants, empty_bins=empty)
