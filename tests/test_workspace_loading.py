"""Regression coverage for read-only dashboard and document-paged putaway APIs."""
from datetime import date, datetime, timezone
from decimal import Decimal
import uuid
import pytest
from sqlalchemy import event, func, select
from core.permissions import invalidate_permission_cache
from modules.platform.dashboard.overview import overview, attention
from modules.warehouse.services.putaway_queue import queue, bin_options
from modules.warehouse.model import Material, WarehouseDocument, WarehouseDocumentItem, WarehouseTask, WarehouseTaskScan, WarehouseDraft
from test_transfer_orders import env  # reuse the isolated, in-memory hierarchy fixture


@pytest.fixture(autouse=True)
def clean_permission_cache():
    invalidate_permission_cache()
    yield
    invalidate_permission_cache()


def receipt(env, number, statuses=('OPEN',), warehouse_id=None):
    db, svc, user, quant, material, bins = env
    doc = WarehouseDocument(document_no=number, document_type='GOODS_RECEIPT', status='OPEN', plant_id=quant.plant_id,
        warehouse_id=warehouse_id or quant.warehouse_id, posting_date=date(2026, 12, 9))
    db.add(doc); db.flush()
    tasks = []
    for i, status in enumerate(statuses, 1):
        item = WarehouseDocumentItem(document_id=doc.id, line_no=i, material_id=material.id, quantity=10, open_quantity=10, uom='EA', status='OPEN')
        db.add(item); db.flush()
        task = WarehouseTask(task_no=number + '-' + str(i), task_type='PUTAWAY', status=status, document_id=doc.id,
            document_item_id=item.id, material_id=material.id, warehouse_id=doc.warehouse_id, planned_qty=10,
            confirmed_qty=10 if status == 'COMPLETED' else 0, uom='EA')
        db.add(task); tasks.append(task)
    db.commit()
    return doc, tasks


def test_dashboard_grouped_counts_preserve_documents_and_scope(env):
    db, svc, user, quant, material, bins = env
    material.reorder_level = 20
    other = Material(material_code='M2', material_name='Out', base_uom='EA', is_active=True)
    db.add(other); db.commit()
    receipt(env, 'GR-LOCAL', ('OPEN', 'COMPLETED'))
    foreign_wh = svc._get_warehouse_by_code('W1')
    receipt(env, 'GR-OTHER', warehouse_id=foreign_wh.id)
    result = overview(db, [quant.warehouse_id], lambda _: True)
    assert result['goods_receipts_count'] == 1
    assert result['pending_print_count'] == 1  # receipt, not two material lines
    assert result['pending_putaway_count'] == 1  # document, not task lines
    assert sum(r['count'] for r in result['receipt_daily']) == 1
    assert sum(r['count'] for r in result['movement_daily'] if r['key'] == 'putaway') == 1
    assert result['stock_status']['low'] == 1
    assert result['stock_status']['out'] == 1
    assert result['stock_status']['total'] == 2
    assert 'tasks' not in result and 'inventory_quants' not in result
    denied = overview(db, [], lambda _: False)
    assert denied['goods_receipts_count'] == denied['occupied_bin_count'] == 0
    assert denied['receipt_daily'] == []


def test_attention_filters_and_paginates_without_stock_mutation(env):
    db, svc, user, quant, material, bins = env
    for i in range(7):
        db.add(Material(material_code=f'OUT-{i}', material_name=f'Out {i}', base_uom='EA', is_active=True))
    db.commit()
    first = attention(db, [quant.warehouse_id], 'W0', page=1, page_size=3)
    second = attention(db, [quant.warehouse_id], 'W0', page=2, page_size=3)
    assert first['total'] == second['total'] == 7
    assert len(first['items']) == len(second['items']) == 3
    assert not ({r['code'] for r in first['items']} & {r['code'] for r in second['items']})
    assert attention(db, [quant.warehouse_id], status='Low Stock')['total'] == 0
    assert attention(db, [quant.warehouse_id], show_all=True)['total'] == 8
    db.refresh(quant)
    assert quant.available_qty == 10


def test_queue_pages_documents_keeps_all_lines_and_full_counts(env):
    db, svc, user, quant, material, bins = env
    receipt(env, 'GR-A', ('OPEN', 'OPEN', 'OPEN'))
    receipt(env, 'GR-B', ('IN_PROGRESS',))
    receipt(env, 'GR-C', ('COMPLETED',))
    receipt(env, 'GR-OTHER', warehouse_id=svc._get_warehouse_by_code('W1').id)
    before = db.scalar(select(func.count()).select_from(WarehouseTask))
    first = queue(svc, [quant.warehouse_id], page=1, page_size=1)
    second = queue(svc, [quant.warehouse_id], page=2, page_size=1)
    assert first['total'] == 3
    assert first['counts'] == dict(all=3, open=1, in_progress=1, closed=1)
    assert len(first['tasks']) == 3
    assert {t.document_no for t in first['tasks']} == {'GR-A'}
    assert {t.document_no for t in second['tasks']} == {'GR-B'}
    assert queue(svc, [quant.warehouse_id], status='closed')['total'] == 1
    assert queue(svc, [quant.warehouse_id], search='m1')['total'] == 3
    assert queue(svc, [quant.warehouse_id], from_date=date(2027, 1, 1))['total'] == 0
    assert queue(svc, [])['tasks'] == []
    assert db.scalar(select(func.count()).select_from(WarehouseTask)) == before
    assert not db.dirty and not db.new


def test_queue_scan_and_saved_draft_status_and_resume_scope(env):
    db, svc, user, quant, material, bins = env
    doc, tasks = receipt(env, 'GR-SCAN')
    db.add(WarehouseTaskScan(task_id=tasks[0].id, scan_type='MATERIAL_QR', scan_value='M1', is_valid=True))
    doc2, tasks2 = receipt(env, 'GR-DRAFT')
    draft = WarehouseDraft(user_id=user.id, warehouse_id=quant.warehouse_id, transaction_type='PUTAWAY', status='DRAFT', gr_number=doc2.document_no)
    db.add(draft); db.commit()
    assert queue(svc, [quant.warehouse_id], status='in_progress', actor_id=user.id)['total'] == 2
    resumed = queue(svc, [quant.warehouse_id], actor_id=user.id, draft_id=draft.id)
    assert resumed['total'] == 1
    assert resumed['tasks'][0].document_no == 'GR-DRAFT'
    assert resumed['goods_receipts'][0]['putaway_status'] == 'IN_PROGRESS'
    assert queue(svc, [quant.warehouse_id], actor_id=999, draft_id=draft.id)['total'] == 0


def test_bin_options_only_selected_material_and_warehouse(env):
    db, svc, user, quant, material, bins = env
    doc, tasks = receipt(env, 'GR-BINS')
    result = bin_options(svc, tasks[0])
    assert [r['bin_code'] for r in result['quants']] == ['B0']
    assert {r['bin_code'] for r in result['empty_bins']} == {'B1', 'B2'}
    assert all(r['warehouse_code'] == 'W0' for r in result['quants'] + result['empty_bins'])


def test_dashboard_and_queue_http_permissions_and_read_only(env, monkeypatch):
    from fastapi import FastAPI
    import asyncio, httpx
    from core.auth import CurrentUser, get_current_user
    from db.session import get_db
    from modules.platform.dashboard.app_router import router as dashboard_router
    from modules.warehouse.routers.putaway_router import router as putaway_router
    from core import redis_cache
    db, svc, user, quant, material, bins = env
    receipt(env, 'GR-HTTP')
    monkeypatch.setattr(redis_cache, 'get_json', lambda _: None)
    monkeypatch.setattr(redis_cache, 'set_json', lambda *a, **k: None)
    app = FastAPI(); app.include_router(dashboard_router); app.include_router(putaway_router, prefix='/warehouse')
    app.dependency_overrides[get_db] = lambda: db
    app.dependency_overrides[get_current_user] = lambda: CurrentUser(subject=str(user.id), permissions=frozenset(), claims={})
    async def run():
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url='http://test') as client:
            for url in ['/dashboard/overview?warehouse_code=W0', '/dashboard/material-attention?warehouse_code=W0', '/dashboard/catalog', '/warehouse/putaway/queue?warehouse_code=W0']:
                response = await client.get(url)
                assert response.status_code == 200, response.text
            response = await client.get('/warehouse/putaway/queue?warehouse_code=W0&page_size=0')
            assert response.status_code == 422
            before = quant.available_qty
            response = await client.get('/dashboard/overview?warehouse_code=W1')
            assert response.json()['goods_receipts_count'] == 0
            db.refresh(quant)
            assert quant.available_qty == before
    asyncio.run(run())


def test_summary_respects_module_permissions_and_caches_separately(env):
    db, svc, user, quant, material, bins = env
    receipt(env, 'GR-PERMISSION')
    inventory_only = overview(db, [quant.warehouse_id], lambda p: p == 'warehouse_ops.inventory.view')
    assert inventory_only['occupied_bin_count'] == 1
    assert inventory_only['material_attention_allowed'] is False
    assert inventory_only['stock_status']['total'] == 0
    assert inventory_only['receipt_daily'] == []
    assert inventory_only['reservation_daily'] == []
    assert inventory_only['movement_daily'] == []
    from core.redis_cache import cache_key
    assert cache_key('dashboard', warehouses=['A'], permissions=['view']) != cache_key('dashboard', warehouses=['B'], permissions=['view'])
    assert cache_key('dashboard', warehouses=['A'], permissions=['view']) != cache_key('dashboard', warehouses=['A'], permissions=['view', 'tasks'])


def test_dashboard_cache_invalidates_only_after_successful_warehouse_writes(monkeypatch):
    from fastapi import FastAPI
    from fastapi.responses import JSONResponse
    from fastapi.testclient import TestClient
    from core import redis_cache
    from app.main import apply_forwarded_prefix
    app = FastAPI()
    app.middleware('http')(apply_forwarded_prefix)
    @app.get('/warehouse/check')
    def read():
        return {}
    @app.post('/warehouse/check')
    def write():
        return {}
    @app.post('/api/warehouse/check')
    def prefixed_write():
        return {}
    @app.post('/warehouse/fail')
    def fail():
        return JSONResponse(status_code=409, content={})
    invalidated = []
    monkeypatch.setattr(redis_cache, 'delete_prefix', lambda prefix: invalidated.append(prefix))
    client = TestClient(app)
    assert client.get('/warehouse/check').status_code == 200
    assert client.post('/warehouse/fail').status_code == 409
    assert invalidated == []
    assert client.post('/warehouse/check').status_code == 200
    assert client.post('/api/warehouse/check').status_code == 200
    assert invalidated == ['wms:v1:dashboard:', 'wms:v1:dashboard:']


def test_queue_and_bin_options_reject_unprivileged_user(env):
    from fastapi import FastAPI
    from fastapi.testclient import TestClient
    from core.auth import CurrentUser, get_current_user
    from db.session import get_db
    from modules.platform.users.model import User
    from modules.warehouse.routers.putaway_router import router
    db, svc, user, quant, material, bins = env
    _, tasks = receipt(env, 'GR-RESTRICTED')
    other = User(username='no-putaway', full_name='No access', email='none@example.com', hashed_password='unused', password_changed_at=datetime.now(timezone.utc), is_active=True, is_superuser=False)
    db.add(other); db.commit()
    app = FastAPI(); app.include_router(router, prefix='/warehouse')
    app.dependency_overrides[get_db] = lambda: db
    app.dependency_overrides[get_current_user] = lambda: CurrentUser(subject=str(other.id), permissions=frozenset(), claims={})
    client = TestClient(app)
    assert client.get('/warehouse/putaway/queue').status_code == 403
    assert client.get(f'/warehouse/putaway/tasks/{tasks[0].id}/bin-options').status_code == 403


def test_queue_query_count_is_bounded_and_scan_results_stay_fresh(env):
    db, svc, user, quant, material, bins = env
    material.is_serial_managed = True
    doc, tasks = receipt(env, 'GR-MANY', ('OPEN',) * 30)
    task_id, warehouse_id = tasks[0].id, quant.warehouse_id
    for kind, value, valid, second in [
        ('MATERIAL_QR', 'M1', True, 1), ('SERIAL_QR', 'SN-1', True, 2),
        ('SERIAL_QR', 'SN-1', True, 3), ('SERIAL_QR', 'SN-INVALID', False, 4),
        ('BIN', 'BIN|B0', True, 5), ('BIN', 'BIN|B1', True, 6),
    ]:
        db.add(WarehouseTaskScan(task_id=task_id, scan_type=kind, scan_value=value,
            is_valid=valid, scanned_at=datetime(2026, 12, 9, 0, 0, second, tzinfo=timezone.utc)))
    db.commit()
    db.expunge_all()  # measure a cold identity map, as in a new HTTP request
    statements = []
    def record(conn, cursor, stmt, params, context, many):
        statements.append(stmt)
    event.listen(db.bind, 'before_cursor_execute', record)
    try:
        result = queue(svc, [warehouse_id])
    finally:
        event.remove(db.bind, 'before_cursor_execute', record)
    assert len(result['tasks']) == 30
    assert len(statements) <= 6  # page reads, not a query per task line
    serialized = next(t for t in result['tasks'] if t.id == task_id)
    assert serialized.valid_serial_scan_count == 1
    assert serialized.scanned_serials == ['SN-1']
    assert serialized.valid_material_scan_count == 1
    assert serialized.valid_bin_scan_count == 2
    assert serialized.last_valid_bin_code == 'B1'
    task = db.get(WarehouseTask, task_id)
    assert serialized.model_dump() == svc._serialize_task(task).model_dump()
    # Mutation/scan handlers still read fresh data, even with an old task object.
    db.add(WarehouseTaskScan(task_id=task_id, scan_type='SERIAL_QR', scan_value='SN-2', is_valid=True))
    db.commit()
    assert svc._serialize_task(task).valid_serial_scan_count == 2
    assert next(t for t in queue(svc, [warehouse_id])['tasks'] if t.id == task_id).valid_serial_scan_count == 2


def test_dashboard_badges_match_full_overview_with_less_database_work(env):
    db, svc, user, quant, material, bins = env
    receipt(env, 'GR-COUNTS', ('OPEN', 'COMPLETED'))
    receipt(env, 'GR-DONE', ('COMPLETED',))
    statements = []
    def record(conn, cursor, stmt, params, context, many):
        statements.append(stmt)
    event.listen(db.bind, 'before_cursor_execute', record)
    try:
        full = overview(db, [quant.warehouse_id], lambda _: True)
        assert len(statements) <= 8
        statements.clear()
        badges = overview(db, [quant.warehouse_id], lambda _: True, include_charts=False)
        assert len(statements) <= 6
        statements.clear()
        attention(db, [quant.warehouse_id])
        assert len(statements) <= 2
    finally:
        event.remove(db.bind, 'before_cursor_execute', record)
    for key in ('empty_bin_count', 'occupied_bin_count', 'pending_print_count', 'pending_putaway_count',
                'goods_receipts_count', 'materials_count', 'reservations_count', 'material_attention_allowed'):
        assert badges[key] == full[key], key
    assert full['includes_charts'] is True and badges['includes_charts'] is False
    assert badges['receipt_daily'] == badges['movement_daily'] == badges['reservation_daily'] == []
    assert badges['stock_status']['total'] == 0


def test_dashboard_cache_separates_badges_and_charts(env, monkeypatch):
    from fastapi import FastAPI
    from fastapi.testclient import TestClient
    from core.auth import CurrentUser, get_current_user
    from core import redis_cache
    from db.session import get_db
    from modules.platform.dashboard.app_router import router
    db, svc, user, quant, material, bins = env
    receipt(env, 'GR-CACHE')
    cache = {}
    monkeypatch.setattr(redis_cache, 'get_json', cache.get)
    monkeypatch.setattr(redis_cache, 'set_json', lambda key, result, **_: cache.__setitem__(key, result))
    app = FastAPI(); app.include_router(router)
    app.dependency_overrides[get_db] = lambda: db
    app.dependency_overrides[get_current_user] = lambda: CurrentUser(subject=str(user.id), permissions=frozenset(), claims={})
    client = TestClient(app)
    badges = client.get('/dashboard/overview?warehouse_code=W0&include_charts=false').json()
    full = client.get('/dashboard/overview?warehouse_code=W0').json()
    assert badges['includes_charts'] is False and badges['receipt_daily'] == []
    assert full['includes_charts'] is True and len(full['receipt_daily']) == 1
    assert len(cache) == 2
