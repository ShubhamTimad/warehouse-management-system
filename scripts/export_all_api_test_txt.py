"""Generate a localhost TXT testing guide from the current FastAPI contract.

Does not start the application, connect to the operational database, send HTTP
requests, or run its lifespan. Body templates are checked against request models.
"""
from __future__ import annotations

import argparse
import copy
import inspect
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import warnings

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'backend'))
# Any accidental default settings lookup must not use the operational database.
os.environ['DATABASE_URL'] = 'sqlite:////tmp/wms-all-api-guide-validation.sqlite'

BASE = 'http://127.0.0.1:9006'
DAY = '2026-12-10'
VARIABLES: dict[str, dict] = {}
ORIGINAL_VISIBILITY: dict[int, bool] = {}


def resolve(schema, spec):
    schema = copy.deepcopy(schema)
    if '$ref' in schema:
        node = spec
        for key in schema['$ref'].split('/')[1:]:
            node = node[key]
        schema = copy.deepcopy(node) | {k: v for k, v in schema.items() if k != '$ref'}
    choices = schema.get('anyOf') or schema.get('oneOf')
    if choices:
        selected = next((s for s in choices if s.get('type') != 'null'), choices[0])
        schema = resolve(selected, spec) | {k: v for k, v in schema.items() if k not in ('anyOf', 'oneOf')}
    return schema


def var(name, example=None, origin=None, kind='string'):
    if example is None:
        if name == 'client_id':
            example='your-configured-test-client'
        elif name == 'run_id':
            example='20261210_01'
        elif name.endswith('_id') or name in ('left_id', 'right_id'):
            example = '1' if kind == 'integer' else '00000000-0000-4000-8000-000000000001'
        elif 'password' in name:
            example = 'ApiTestOnly@2026Strong9'
        elif name.endswith('email'):
            example = 'api.tester@example.com'
        else:
            example = {'warehouse_code': 'P01-WH01', 'destination_warehouse_code': 'P01-WH02',
                'plant_code': 'P01', 'destination_plant_code': 'P02', 'material_code': 'EP1011',
                'source_bin_code': 'BIN_05', 'destination_bin_code': 'BIN_03',
                'storage_location_code': 'ENP-SL02', 'destination_storage_location_code': 'ENP-SL03',
                'uom': 'UNIT', 'supplier_code': 'SUP-TEST', 'serial_number': 'SN-TEST-001',
                'label_no': 'LBL-COPY-FROM-RESPONSE', 'username': 'api_tester',
                'login_portal': 'admin', 'otp': '123456', 'test_phone': '9876543210',
                'run_id': '20261210_01', 'client_id': 'your-configured-test-client',
                'client_secret': 'replace-with-configured-test-secret', 'batch_code': 'BATCH-TEST',
                'su_no': 'SU-TEST', 'access_token': 'replace-with-login-access-token',
                'm2m_token': 'replace-with-oauth-access-token'}.get(name, 'API_TEST_' + name.upper())
    origins = {
        'access_token':'POST /login -> access_token, or complete MFA; use a test user with the required permissions.',
        'refresh_token':'POST /login or /refresh -> refresh_token. Replace after every successful refresh.',
        'm2m_token':'POST /warehouse/oauth/token -> access_token; this is separate from the user access_token.',
        'warehouse_id':'GET /dashboard/catalog -> chosen warehouses[].id (UUID).',
        'warehouse_code':'GET /dashboard/catalog -> chosen warehouses[].warehouse_code.',
        'plant_id':'GET /dashboard/catalog -> plants[].id or the chosen warehouse plant_id (integer).',
        'plant_code':'GET /dashboard/catalog -> plants[].code or warehouse.plant_code.',
        'source_bin_code':'GET /warehouse/transfer-orders/source-stock?warehouse_code=... -> choose a stocked source bin before its material.',
        'source_bin_id':'GET /warehouse/inventory/quants -> bin_id for the selected source quant; not quant.id.',
        'destination_bin_code':'Choose another permitted destination bin in the destination warehouse/SLoc.',
        'destination_bin_id':'Look up the selected destination bin and use its UUID; do not use its stock quant UUID.',
        'quant_id':'GET /warehouse/inventory/quants -> id for the chosen material/source bin/batch/SU.',
        'material_code':'Choose a material actually stored in the selected source bin; its flags determine serial/batch handling.',
        'uom':'Copy the exact UOM from the matching source stock/material/order line.',
        'supplier_code':'GET /warehouse/suppliers -> supplier_code of an existing active test supplier.',
        'transfer_order_id':'POST /warehouse/transfer-orders -> response.id, or GET its list and select a test order.',
        'transfer_order_item_id':'The same transfer order response -> items[].id for the selected material.',
        'scan_id':'The same transfer order response after scan -> scans[].id, not items[].id or quant_id.',
        'task_id':'GET /warehouse/putaway/queue -> tasks[].id or GET /warehouse/tasks -> selected task.id.',
        'material_qr_payload':'GET /warehouse/tasks/{task_id} -> material_qr_payload; use the exact QR text.',
        'storage_location_code':'GET /admin/storage-locations -> storage_location_code in the selected source warehouse.',
        'storage_location_id':'GET /admin/storage-locations -> id (UUID) for the selected location.',
        'goods_receipt_id':'POST/GET /warehouse/goods-receipts -> selected receipt.id (UUID).',
        'goods_receipt_no':'The same goods receipt -> document_no, a code rather than its UUID.',
        'goods_receipt_item_id':'GET /warehouse/goods-receipts/{document_id}/items -> the matching line.id.',
        'inspection_id':'GET /warehouse/quality-inspections -> id of a pending inspection on the selected receipt.',
        'user_id':'GET /me -> id, or select a scratch user from GET /admin/users (integer).',
        'role_id':'GET /admin/roles -> id of the role assigned to the test user (integer).',
        'permission_id':'GET /admin/permissions -> id for the permission being assigned (integer).',
        'run_id':'Choose a fresh suffix, such as 20261210_01, for this test run to avoid duplicate codes.',
        'test_email':'Your controlled test mailbox/SMTP sink; do not use a real employee address.',
        'password':'The actual test login password, not a copied example password.',
        'login_portal':'admin for admin/superuser sign-in; workspace for an ordinary warehouse user.',
        'client_id':'Your configured TEST OAuth client ID; do not assume source-code defaults are deployed.',
        'client_secret':'The matching configured TEST client secret. Keep it out of shared reports.',
    }
    VARIABLES.setdefault(name, dict(example=str(example), kind=kind,
        origin=origin or origins.get(name,'Copy from the matching list/detail/create response for your chosen test record.')))
    return '{{' + name + '}}'


def id_name(field, path):
    if field == 'assigned_to': return 'user_id'
    if field == 'request_id': return 'request_id'
    if field == 'document_id':
        if 'supplier-returns' in path:return 'supplier_return_document_id'
        for fragment, name in [('inventory-count', 'pi_document_id'), ('physical-inventory', 'pi_document_id'),
            ('goods-receipts', 'goods_receipt_id'), ('labels', 'goods_receipt_id'),
            ('returns', 'return_document_id'), ('issues', 'issue_document_id'),
            ('bin-to-bin', 'bin_transfer_document_id'), ('storage-location-to-storage-location', 'sl_transfer_document_id'),
            ('plant-to-plant', 'plant_transfer_document_id')]:
            if fragment in path: return name
    if field == 'order_id': return 'transfer_order_id' if 'transfer-orders' in path else 'warehouse_order_id'
    if field in ('order_item_id', 'item_id'):
        if 'transfer-orders' in path: return 'transfer_order_item_id'
        if 'inventory-count' in path or 'physical-inventory' in path: return 'pi_item_id'
        if '/orders' in path: return 'warehouse_order_item_id'
        return 'goods_receipt_item_id' if 'labels' in path else field
    if field == 'task_id':
        return 'approval_task_id' if path.startswith('/approvals') else 'platform_task_id' if path.startswith('/tasks') else 'task_id'
    if field == 'session_id': return 'physical_session_id'
    if field == 'line_id': return 'physical_line_id'
    if field == 'log_id': return 'outbound_log_id' if 'outbound' in path else 'inbound_log_id'
    if field == 'reservation_id' and '/orders/reservations/' in path: return 'stock_reservation_id'
    if path.startswith('/admin/') and field in ('warehouse_id','bin_id','storage_location_id','rack_id','user_id','org_unit_id'):
        return 'test_' + field
    return field


def sample(schema, spec, field='', path='', depth=0):
    if depth > 10: return None
    s = resolve(schema, spec)
    if 'const' in s: return s['const']
    if s.get('enum'): return next((v for v in s['enum'] if v is not None), None)
    typ = s.get('type')
    if typ == 'object' or 'properties' in s:
        props = s.get('properties', {})
        names = list(s.get('required', []))
        if not names and props:
            preferred = next((k for k in ['remarks','description','warehouse_name','storage_location_name','bin_name','rack_name','full_name','name'] if k in props), next(iter(props)))
            names = [preferred]
        return {k: sample(props[k], spec, k, path, depth + 1) for k in names if not props[k].get('readOnly')}
    if typ == 'array':
        if 'serial' in field: return []
        if field.endswith('_ids'):
            return [sample(s.get('items', {}), spec, field[:-1], path, depth + 1)]
        return [sample(s.get('items', {}), spec, field, path, depth + 1)]
    if s.get('format') == 'uuid':
        name = id_name(field or 'record_id', path)
        return var(name, origin='Generate a fresh UUID for a new operation; reuse it only for an identical retry.' if name == 'request_id' else None)
    if s.get('format') == 'date': return DAY
    if s.get('format') == 'date-time': return DAY + 'T10:00:00+05:30'
    if s.get('format') == 'email' or 'email' in field: return var('test_email')
    if field in ('quantity','confirmed_qty','accepted_qty','new_quantity','physical_quantity','recount_quantity','counted_qty','first_physical_quantity','MENGE','ERFMG','UMREN','unit_per_pack'):
        return '1'
    if field == 'rejected_qty': return '0'
    if typ == 'boolean': return s.get('default', True)
    if typ == 'integer':
        if field.endswith('_id') or field in ('assigned_to',): return var(id_name(field, path), kind='integer')
        return max(int(s.get('minimum', 1)), int(s.get('exclusiveMinimum', 0)) + 1, int(s.get('default') or 1))
    if typ == 'number': return max(float(s.get('minimum', 1)), float(s.get('exclusiveMinimum', 0)) + 1)
    # Decimal request inputs accept short decimal strings; never synthesize a
    # value from the enormous regex example shown by Swagger.
    if field in ('quantity','confirmed_qty','accepted_qty','new_quantity','physical_quantity','recount_quantity','counted_qty','first_physical_quantity','MENGE','ERFMG','UMREN','unit_per_pack'):
        return '1'
    if field == 'rejected_qty': return '0'
    mapping = {'from_bin_code':'source_bin_code', 'to_bin_code':'destination_bin_code',
        'bin_code':'source_bin_code', 'source_warehouse_code':'warehouse_code',
        'source_storage_location_code':'storage_location_code', 'base_uom':'uom',
        'MATNR':'material_code','MEINS':'uom','ERFME':'uom','LIFNR':'supplier_code','WERKS':'plant_code','LGNUM':'warehouse_code',
        'LGORT':'storage_location_code','phone':'test_phone','to_email':'test_email','email':'test_email',
        'token':'password_reset_token','challenge_token':'challenge_token','setup_token':'setup_token',
        'new_password':'test_password','password':'password','material_code_or_barcode':'material_code'}
    if field in mapping: return var(mapping[field])
    if field in ('username','refresh_token','client_id','client_secret','otp','serial_number','label_no','batch_code','su_no',
        'plant_code','warehouse_code','destination_plant_code','destination_warehouse_code','destination_storage_location_code',
        'material_code','supplier_code','uom','storage_location_code'):
        return var(field)
    if field in ('posting_date','reservation_date','document_date','po_date','BUDAT','ERDAT'): return DAY
    if field in ('MBLNR','document_no','order_no','po_number','external_reference_no','reference_no','AUFNR','RSNUM'):
        return 'API-TEST-' + field.upper() + '-' + var('run_id')
    if field in ('comment','reason','remarks','rejection_reason','exception_note'): return 'API test: ' + field
    if field in ('body_html',): return '<p>API test message</p>'
    if field == 'subject': return 'API test message'
    if field == 'event_code': return 'USER_CREATED'
    if field == 'key': return 'api_test_' + var('run_id')
    if field == 'action': return 'view'
    if field == 'step_order': return 1
    if field == 'entity_type': return 'user'
    if field in ('value','scan_value'): return var('material_code')
    if field == 'process_type': return 'PUTAWAY'
    if field == 'scan_type': return 'MATERIAL_QR'
    if field in ('name','full_name','material_name','supplier_name','warehouse_name','storage_location_name','rack_name','bin_name','title'):
        return 'API test ' + field.replace('_', ' ')
    if field in ('code','rack_code','new_bin_prefix'): return 'API_TEST_' + var('run_id')
    if s.get('default') is not None: return s['default']
    return ('ApiTestValue' * max(1, (s.get('minLength', 1) + 11) // 12))[:s.get('maxLength', 128)]


def transfer_body(kind='BIN'):
    return dict(transfer_type=kind, source_warehouse_code=var('warehouse_code'),
        destination_warehouse_code=var('warehouse_code') if kind in ('BIN','STORAGE_LOCATION') else var('destination_warehouse_code'),
        source_storage_location_code=var('storage_location_code'),
        destination_storage_location_code=var('storage_location_code') if kind == 'BIN' else var('destination_storage_location_code'),
        remarks='API test - one unit - ' + kind,
        items=[dict(material_code=var('material_code'), quantity='1', uom=var('uom'),
            source_bin_code=var('source_bin_code'), destination_bin_code=var('destination_bin_code'))])


def override_body(route, body, s, spec):
    p, m = route.path_format, next(iter(route.methods))
    props = s.get('properties', {})
    if s.get('title') == 'SAPTransferOrderPayload':
        return dict(TANUM='API-TRO-'+var('run_id'),TRANSFER_TYPE='BIN',LGNUM=var('warehouse_code'),DEST_LGNUM=var('warehouse_code'),
            LGORT=var('storage_location_code'),UMLGO=var('storage_location_code'),AUTO_RELEASE=True,
            ITEMS=[dict(MATNR=var('material_code'),MENGE='1',MEINS=var('uom'),VLPLA=var('source_bin_code'),NLPLA=var('destination_bin_code'))])
    if s.get('title') == 'SAPWarehouseOrderPayload':
        return dict(AUFNR='API-ORDER-'+var('run_id'),ERDAT=DAY,WERKS=var('plant_code'),LGNUM=var('warehouse_code'),
            PROCESS_TYPE='ISSUE',ITEMS=[dict(MATNR=var('material_code'),MENGE='1',MEINS=var('uom'))])
    if s.get('title') == 'SAPGoodsReceiptPayload':
        return dict(MBLNR='API-GR-'+var('run_id'),BUDAT=DAY,LIFNR=var('supplier_code'),WERKS=var('plant_code'),LGNUM=var('warehouse_code'),
            ITEMS=[dict(MATNR=var('material_code'),ERFMG='1',ERFME=var('uom'),MEINS=var('uom'))])
    if route.endpoint.__name__ == 'issue_oauth_token':
        return dict(grant_type='client_credentials', client_id=var('client_id'), client_secret=var('client_secret'),
            scope='warehouse.goods_receipt.create warehouse.inventory.read warehouse.stock.read warehouse.orders.create warehouse.transfers.create')
    if route.endpoint.__name__ == 'login':
        return dict(username=var('username'), password=var('password'), client_type='web', login_portal=var('login_portal'))
    if p == '/warehouse/transfer-orders' and m == 'POST' or p == '/warehouse/transfer-orders/{order_id}' and m == 'PATCH':
        return transfer_body()
    if p.endswith('/scan') and 'transfer-orders' in p:
        return dict(request_id=var('request_id'),order_item_id=var('transfer_order_item_id'),material_code=var('material_code'),
            quantity='1',source_bin_code=var('source_bin_code'),destination_bin_code=var('destination_bin_code'),quant_id=var('quant_id'),serial_numbers=[])
    if isinstance(body,dict):
        if p == '/warehouse/labels/print':
            body=dict(document_id=var('goods_receipt_id'),item_ids=[var('goods_receipt_item_id')],copies=1,label_technology='SCANNER_CODE')
        if p == '/warehouse/tasks/{task_id}/scan':
            body=dict(scan_type='MATERIAL_QR',scan_value=var('material_qr_payload',example='GR-TEST|EP1011|1|UNIT||'))
        if 'warehouse_code' in props and ('warehouse_code' not in body): body['warehouse_code']=var('warehouse_code')
        for name in ('uom','plant_code','supplier_code'):
            if name in props and name not in body: body[name]=var(name)
        if 'items' in props and isinstance(body.get('items'),list):
            item_schema=resolve(resolve(props['items'],spec).get('items',{}),spec)
            for item in body['items']:
                if not isinstance(item,dict): continue
                for name in ('uom','from_bin_code','to_bin_code'):
                    if name in item_schema.get('properties',{}) and name not in item:
                        item[name]=var({'from_bin_code':'source_bin_code','to_bin_code':'destination_bin_code'}.get(name,name))
        if p.startswith('/warehouse/transfers/') and m == 'POST' and not p.endswith('/confirm'):
            for name in ('source_warehouse_code','destination_warehouse_code','source_storage_location_code','destination_storage_location_code','from_bin_code','to_bin_code'):
                if name in props:
                    target={'source_warehouse_code':'warehouse_code','source_storage_location_code':'storage_location_code',
                        'from_bin_code':'source_bin_code','to_bin_code':'destination_bin_code'}.get(name,name)
                    body[name]=var(target)
            if 'bin-to-bin' in p:
                if 'destination_warehouse_code' in body: body['destination_warehouse_code']=var('warehouse_code')
                if 'destination_storage_location_code' in body: body['destination_storage_location_code']=var('storage_location_code')
            elif 'storage-location-to-storage-location' in p:
                if 'destination_warehouse_code' in body: body['destination_warehouse_code']=var('warehouse_code')
            elif 'plant-to-plant' in p and 'destination_plant_code' in props: body['destination_plant_code']=var('destination_plant_code')
        if p == '/warehouse/drafts': body.update(transaction_type='PUTAWAY',status='DRAFT',gr_number=var('goods_receipt_no'),material_code=var('material_code'),quantity='1')
        if p.startswith('/warehouse/utils/entities/'):
            body={'target_type':'MATERIAL','material_code':var('material_code')}
        if p.endswith('/unscan'): body.update(scan_type='SERIAL_QR',scan_value=var('serial_number'))
        if 'confirm-pick' in p or '/putaway/' in p and m=='POST' and p.endswith('/confirm'):
            body['confirmed_qty']='1'
        if p == '/admin/roles' and m=='POST':
            body.update(name='API_TEST_ROLE_'+var('run_id'),permission_ids=[var('permission_id',kind='integer')],
                org_unit_ids=[var('plant_id',kind='integer')],warehouse_ids=[var('warehouse_id')])
        if p == '/admin/features' and m=='POST':body.update(key='api_test_'+var('run_id'))
        if p == '/admin/users' and m=='POST':body['username']='api_test_user_'+var('run_id')
        if p.startswith('/admin/settings/auth-policy'):
            body=dict(password_enabled=True,mfa_enabled=False,mfa_enforced=False,captcha_enabled=False)
        if p.startswith('/admin/settings/email-delivery') and m=='PUT': body=dict(delivery_enabled=False)
        if p == '/warehouse/integration/settings' and m=='PUT': body=dict(outbound_enabled=False)
        if p in ('/warehouse/materials','/warehouse/suppliers') and m=='POST':
            key='material_code' if 'materials' in p else 'supplier_code'
            body[key]='API-TEST-'+('MAT-' if 'materials' in p else 'SUP-')+var('run_id')
    if isinstance(body,list) and p == '/warehouse/materials/bulk':
        for index,row in enumerate(body):row['material_code']='API-TEST-BULK-'+var('run_id')+'-'+str(index+1)
    return body


def dependency_info(route):
    names, permissions, scopes = set(), [], []
    def visit(d):
        if d.call:
            names.add(getattr(d.call,'__name__',type(d.call).__name__))
            try:
                values=inspect.getclosurevars(d.call).nonlocals
                for name in ('required_permissions','alternatives'):
                    if name in values: permissions.append(('ANY' if name=='alternatives' else 'ALL',list(values[name])))
                for name in ('required_scope','required_scopes'):
                    if name in values: scopes.extend([values[name]] if isinstance(values[name],str) else values[name])
            except (TypeError,ValueError):pass
        for sub in d.dependencies:visit(sub)
    visit(route.dependant)
    return names,permissions,sorted(set(scopes))


def auth_text(route):
    names,permissions,scopes=dependency_info(route)
    if route.endpoint.__name__ == 'issue_oauth_token':return 'No bearer token. Send your configured test client_id/client_secret in the JSON body.',permissions
    if scopes:return 'Authorization: Bearer {{m2m_token}}; token must contain an allowed scope: '+', '.join(scopes),permissions
    if route.path_format in ('/login','/refresh','/forgot-password','/auth/forgot-password','/reset-password','/auth/reset-password','/auth/policy','/auth/session-policy') or route.path_format.startswith('/auth/mfa/'):
        return 'No bearer token. Login credentials, reset token, setup token, challenge token or OTP are required where shown.',permissions
    if 'superuser_checker' in names:return 'Authorization: Bearer {{access_token}}; authenticated superuser required.',permissions
    text='Authorization: Bearer {{access_token}}'
    if not any(n in names for n in ('get_current_user','get_current_user_for_image')):
        text+='; no bearer guard is declared in this loaded route. Test with an authorized account; see security notes.'
    return text,permissions


def group(path):
    for pattern,label in [('/auth','01 Authentication'),('/login','01 Authentication'),('/refresh','01 Authentication'),('/me','01 Authentication'),('/forgot','01 Authentication'),('/reset','01 Authentication'),
        ('/dashboard','02 Dashboard'),('/warehouse/inventory','03 Stock and physical inventory'),('/warehouse/physical','03 Stock and physical inventory'),
        ('/warehouse/supplier-returns','09 Orders reservations issues returns'),
        ('/warehouse/material','04 Materials and suppliers'),('/warehouse/suppliers','04 Materials and suppliers'),('/warehouse/storage-units','04 Materials and suppliers'),
        ('/warehouse/goods','05 Goods receipts'),('/warehouse/quality','06 Quality inspection'),('/warehouse/label','07 Labels and serials'),('/warehouse/serial','07 Labels and serials'),
        ('/warehouse/putaway','08 Putaway and tasks'),('/warehouse/tasks','08 Putaway and tasks'),('/warehouse/drafts','08 Putaway and tasks'),
        ('/warehouse/orders','09 Orders reservations issues returns'),('/warehouse/reservations','09 Orders reservations issues returns'),('/warehouse/issues','09 Orders reservations issues returns'),('/warehouse/returns','09 Orders reservations issues returns'),
        ('/warehouse/transfer-orders','10 Transfer orders'),('/warehouse/transfers','11 Legacy direct transfers'),
        ('/warehouse/integration','12 Integration and OAuth'),('/warehouse/oauth','12 Integration and OAuth'),('/oauth','12 Integration and OAuth'),('/integration','12 Integration and OAuth'),('/lpn','12 Integration and OAuth'),('/warehouse/lpn','12 Integration and OAuth'),('/warehouse/warehouse/oauth','12 Integration and OAuth'),
        ('/admin','14 Administration'),('/approvals','15 Approvals tasks audit'),('/tasks','15 Approvals tasks audit'),('/audit','15 Approvals tasks audit'),('/reports','16 Reports'),('/warehouse/reports','16 Reports')]:
        if path.startswith(pattern):return label
    return '13 Utilities and lookups'


def state_note(route):
    p,m=route.path_format,next(iter(route.methods))
    if 'integration/sap/' in p or '/lpn/' in p:return 'INTEGRATION: GET reads stock; POST imports documents and can trigger further processing. Use a test ERP identity and disposable references.'
    if m=='DELETE':return 'DELETE: use only an ID created for this test. Confirm it is not referenced by active work.'
    if 'settings' in p or '/permissions' in p or '/roles' in p or '/approval-workflows' in p or '/features' in p:
        return 'CONFIGURATION: mutations change security or system behavior. Export the current GET response first; restore it after the test.'
    if m=='GET':
        return 'GET WITH SIDE EFFECT: QI listing can create missing inspection rows; see known issues.' if 'quality-inspections' in p else 'READ: request existing test records; an empty list can be a valid result.'
    if p.startswith(('/login','/refresh','/auth/')):return 'AUTHENTICATION: credentials/tokens may rotate or session activity may change.'
    if any(k in p for k in ('/confirm','/dispatch','/receive','post-adjustment','/transfers/')):
        return 'STOCK/WORKFLOW WRITE: this operation can move stock or post a workflow. Verify source stock, allocations, bins and record status first.'
    return 'WRITE: creates or changes records. Use a disposable test record and complete the prerequisites before sending.'


def prerequisites(route):
    p=route.path_format
    notes=[]
    if route.endpoint.__name__=='issue_oauth_token':return ['Use a configured TEST client_id/client_secret and scopes allowed for that client. A user login token is not required for this token request.']
    if p=='/login':return ['Set the existing test username/password and correct login_portal. This is the first authentication step; an existing bearer token is not required.']
    if p=='/refresh':return ['Complete login first and use its current refresh_token. The preceding refresh token is invalid after a successful rotation.']
    if '/mfa/' in p:return ['Use the setup/challenge token returned for this exact user/login and a current OTP. Setup and challenge tokens are different from access tokens.']
    if 'forgot-password' in p:return ['Use an existing controlled test account and test mailbox; this request can send password-reset email.']
    if 'reset-password' in p:return ['Obtain a valid unused reset token from the test account reset email; choose a password matching the configured policy.']
    if '/transfer-orders' in p:
        notes.append('Select source warehouse -> storage location -> stocked source bin -> material in that bin. Use its exact UOM and quant ID; quantity 1 must be physically free.')
        if '/scan' in p:notes.append('Create and release the order first. transfer_order_item_id must belong to transfer_order_id and have the same material_code. scan_id is a scan record, not a quant ID.')
        if p.endswith(('/confirm','/dispatch','/receive')):notes.append('BIN/STORAGE_LOCATION use confirm; WAREHOUSE/PLANT use dispatch then receive. Read the latest order state and pending scans before posting.')
        if p.endswith('/release'):notes.append('Use a DRAFT order that passes source/destination and current-stock validation.')
        if p.endswith('/cancel'):notes.append('Use a cancellable test order. Completed or dispatched quantities may restrict cancellation.')
    if '/labels' in p:notes.append('Use an existing goods receipt/item. Complete QI first when enabled. Pending-print, printed-label and print/reprint requests currently have a known serializer regression.')
    if '/putaway/' in p or '/warehouse/tasks/' in p:
        notes.append('Use a task from the queue/detail response. Material/serial scans and destination-bin verification must pass before confirmation. Use only the remaining task quantity.')
    if '/inventory-count' in p or '/physical-inventory' in p:
        notes.append('PI flow: create -> start-counting -> save/count -> recount if required -> submit-approval -> approve -> post-adjustment. Use pi_document_id and pi_item_id from this same document.')
        notes.append('Count quantities in examples are format samples. Enter the actually observed count; zero is valid. Posting a difference changes stock, so do not treat 1 as a default physical count.')
    if '/physical-scan/' in p:notes.append('Create a DRAFT scan session before adding/updating lines. Select its assigned bins. Complete only after counting; changes after completion can be rejected.')
    if '/quality-inspections' in p:notes.append('Use a pending inspection from the chosen test receipt. Accepted/rejected quantities must match the inspection rules; obtain the inspection ID from the list response.')
    if '/returns' in p or 'supplier-returns' in p:notes.append('Use eligible issued/rejected quantities and the original source document. A return document ID differs from its order/reservation ID. Do not return more than the outstanding quantity.')
    if '/orders' in p and '/transfer-orders' not in p or '/reservations' in p:
        notes.append('Read the parent order/reservation and its item IDs first. Use open quantities and current bins; create issue tasks before confirming picks.')
    if p.startswith('/admin/'):notes.append('Use admin rights plus the listed permission. For edits/deletes, select a scratch test record. Foreign-key IDs must exist; UUID warehouse/bin IDs differ from integer user/role/plant IDs.')
    if p=='/admin/users' and 'POST' in route.methods:notes.append('The new test username, phone and email must not already exist. Do not reuse the admin login username as the new username. User creation may return an approval-pending response before an account exists.')
    if any(k in p for k in ('forgot-password','reset-password','/email-delivery/test','/admin/users')):notes.append('Use a controlled test mailbox/SMTP sink; these operations may send email or change account credentials.')
    return notes or ['Complete login and lookup setup. Use IDs from the matching resource and verify required permissions and current record state.']


def success_note(route):
    p,m=route.path_format,next(iter(route.methods))
    if p=='/login':return 'Save access_token and refresh_token. If setup_required/mfa_required is returned, complete the corresponding MFA branch; do not treat the challenge token as an access token.'
    if p=='/refresh':return 'Replace BOTH stored tokens with the returned pair; the previous refresh token has been rotated.'
    if 'issue_oauth_token'==route.endpoint.__name__:return 'Save access_token as m2m_token, separately from the user token. Check the scope string.'
    if any(k in p for k in ('/export','/template','.pdf','.csv','.svg','/reports/')):return 'Check Content-Type, nonempty file bytes and filename. Save and open the returned file; do not parse a PDF/XLSX/SVG download as a JSON resource.'
    if '/transfer-orders' in p:return 'On create: save response.id as transfer_order_id and matching items[].id as transfer_order_item_id. On scan: save scans[].id as scan_id. Verify state, quantities and transaction references after posting.'
    if 'physical-scan' in p:return 'Create: save response.id as physical_session_id. After a line write save the returned lines[].id as physical_line_id. Verify counted quantities and session status.'
    if 'inventory-count' in p or 'physical-inventory' in p:return 'Save document id as pi_document_id and items[].id as pi_item_id. Verify counts, history, approval and adjustment state; no stock should change until post-adjustment.'
    if '/warehouse/tasks' in p or '/putaway/' in p:return 'Check valid/scan counters, scanned serials, remaining quantity and task state. After stock posting compare source/destination inventory and transaction history.'
    if '/goods-receipts' in p:return 'Save response.id as goods_receipt_id and document_no as goods_receipt_no. Save item IDs from that receipt; verify QI/label/task creation where applicable.'
    if m=='DELETE':return 'Expect an empty body for 204. Verify the test record is removed and unrelated records remain available.'
    if m=='GET':return 'Check the response type/content, requested filters and warehouse scope. For binary responses save the file; do not parse it as JSON.'
    return 'Check the returned identifier, updated fields and workflow status. Re-read the same resource. Capture its actual ID for dependent requests; never reuse an unrelated resource ID.'


def type_text(schema,spec):
    s=resolve(schema,spec)
    text=s.get('type','any')
    if text=='array':text+=' of '+type_text(s.get('items',{}),spec)
    if s.get('format'):text+=' / '+s['format']
    if s.get('enum'):text+='; allowed='+json.dumps(s['enum'],ensure_ascii=True)
    for key in ('minimum','maximum','exclusiveMinimum','maxLength','minLength','minItems','maxItems'):
        if key in s:text+='; '+key+'='+str(s[key])
    return text


def concrete(value):
    if isinstance(value,dict):return {k:concrete(v) for k,v in value.items()}
    if isinstance(value,list):return [concrete(v) for v in value]
    if not isinstance(value,str):return value
    for _ in range(5):
        updated=re.sub(r'\{\{([^{}]+)\}\}',lambda m:VARIABLES[m[1]]['example'],value)
        if updated==value:return value
        value=updated
    return value


def load_contract():
    from app.main import app
    from fastapi.routing import APIRoute
    from fastapi.openapi.utils import get_openapi
    routes=[r for r in app.routes if isinstance(r,APIRoute)]
    unique={}
    for route in routes:
        key=(route.path_format,tuple(sorted(route.methods)))
        unique.setdefault(key,route)
    selected=list(unique.values())
    visible=sum(len(r.methods) for r in selected if r.include_in_schema)
    ORIGINAL_VISIBILITY.update({id(r):r.include_in_schema for r in selected})
    for route in selected:route.include_in_schema=True
    with warnings.catch_warnings(record=True) as caught:
        spec=get_openapi(title=app.title,version=app.version,routes=selected)
    if caught:raise ValueError('OpenAPI generation warnings: '+ '; '.join(str(w.message) for w in caught))
    return selected,spec,len(routes),visible


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output',type=Path,default=ROOT/'docs/ALL_API_TEST_GUIDE.txt')
    parser.add_argument('--check',action='store_true',help='Validate and compare with the existing TXT without rewriting it.')
    args=parser.parse_args()
    routes,spec,registrations,visible=load_contract()
    method_order={'GET':0,'POST':1,'PUT':2,'PATCH':3,'DELETE':4,'HEAD':5,'OPTIONS':6}
    routes.sort(key=lambda r:(group(r.path_format),r.path_format,method_order.get(next(iter(r.methods)),9)))
    for key in ('access_token','m2m_token','username','password','login_portal','run_id'):var(key)
    records=[];errors=[]
    from modules.platform.auth.schema import LoginRequest
    for i,route in enumerate(routes,1):
        m=next(iter(route.methods));p=route.path_format;op=spec['paths'][p][m.lower()]
        content=op.get('requestBody',{}).get('content',{})
        media='application/json' if 'application/json' in content else next(iter(content),'')
        schema=content.get(media,{}).get('schema',{})
        s=resolve(schema,spec)
        body=sample(schema,spec,path=p) if media else None
        body=override_body(route,body,s,spec)
        if route.endpoint.__name__ in ('login','issue_oauth_token'):media='application/json'
        if media=='application/json':
            if route.body_field:
                _,err=route.body_field.validate(concrete(body),{},loc=('body',))
                if err:errors.append((m,p,err))
            elif route.endpoint.__name__=='login':
                try:LoginRequest.model_validate(concrete(body))
                except Exception as exc:errors.append((m,p,str(exc)))
        params=op.get('parameters',[]); url=BASE+p;query=[]
        for param in params:
            name=param['name'];ps=resolve(param.get('schema',{}),spec)
            if param['in']=='path':
                value=sample(ps,spec,id_name(name,p),p)
                if name=='entity_type':value='user'
                if name=='document_no':value=var('supplier_return_document_no' if 'supplier-returns' in p else 'goods_receipt_no')
                url=url.replace('{'+name+'}',str(value))
            if param['in']=='query' and (param.get('required') or name=='warehouse_code' or name in ('page','page_size') or name=='limit' and not any(q['name']=='page_size' for q in params)):
                value=sample(ps,spec,name,p)
                if name in ('limit','page_size'):value=5
                elif name=='page':value=1
                elif name in ('from','date_from','from_date'):value='2026-12-01'
                elif name in ('to','date_to','to_date'):value=DAY
                elif name=='report':value='financial_year_verification'
                query.append(name+'='+str(value).lower() if isinstance(value,bool) else name+'='+str(value))
        if p in ('/warehouse/utils/entities/barcode.svg','/warehouse/utils/entities/qrcode.svg'):
            query.extend(['target_type=MATERIAL','material_code='+var('material_code')])
        if p == '/warehouse/supplier-returns/export-pdf':query.append('document_id='+var('supplier_return_document_id'))
        if query:url+='?'+'&'.join(query)
        records.append(dict(id=f'API-{i:03}',route=route,method=m,path=p,op=op,media=media,body=body,schema=s,url=url,params=params))
    if errors:
        for m,p,error in errors:print(m,p,json.dumps(error,default=str)[:1600])
        raise SystemExit(f'{len(errors)} payloads failed request-model validation; output not written.')
    expected={(m.upper(),p) for p,ops in spec['paths'].items() for m in ops if m.upper() in ('GET','POST','PUT','PATCH','DELETE','HEAD','OPTIONS')}
    assert {(r['method'],r['path']) for r in records}==expected, 'Endpoint coverage mismatch'
    text=render(records,spec,registrations,visible)
    if args.check:
        # A docs-only commit changes HEAD without changing the API contract.
        normalize=lambda value:re.sub(r'source revision: [^\n]+','source revision: <revision>',value,count=1)
        if not args.output.exists() or normalize(args.output.read_text())!=normalize(text):raise SystemExit('TXT differs; regenerate it.')
    else:
        args.output.parent.mkdir(parents=True,exist_ok=True);args.output.write_text(text)
    print(f'{"Verified" if args.check else "Wrote"} {args.output.relative_to(ROOT) if args.output.is_relative_to(ROOT) else args.output}')
    print(f'{len(records)} unique method/URL entries; {sum(r["media"]=="application/json" for r in records)} JSON bodies validated; no API requests sent.')


def render(records,spec,registrations,visible):
    # All variables have been registered before rendering the inventory section.
    extra_transfers=[transfer_body(k) for k in ('BIN','STORAGE_LOCATION','WAREHOUSE','PLANT')]
    from modules.warehouse.transfer_order_schema import OrderCreate
    for body in extra_transfers:OrderCreate.model_validate(concrete(body))
    putaway_examples=render_putaway_walkthrough()
    revision=subprocess.check_output(['git','rev-parse','--short','HEAD'],cwd=ROOT,text=True).strip()
    out=[INTRO.format(day=DAY,revision=revision,count=len(records),visible=visible,registrations=registrations)]
    out.append('\nVARIABLE REFERENCE\n'+'='*72)
    for name,data in sorted(VARIABLES.items()):
        out.extend([name+' ('+data['kind']+')', '  Example only: '+data['example'], '  Source: '+data['origin']])
    out.append('\nENDPOINT INDEX\n'+'='*72)
    for r in records:out.append(r['id']+' '+r['method']+' '+r['path'])
    primary={}
    for r in sorted(records,key=lambda r:(not ORIGINAL_VISIBILITY[id(r['route'])],len(r['path']),r['path'])):
        primary.setdefault((r['route'].endpoint,r['method']),r)
    current=None
    for r in records:
        route=r['route'];g=group(r['path'])
        if g!=current:out.extend(['\n'+g.upper(),'='*72]);current=g
        out.extend(['\n'+r['id']+' '+r['method']+' '+r['path'],'-'*72,
            'URL: '+r['url'],'Purpose: '+r['op'].get('summary',route.endpoint.__name__).replace('\n',' '),
            'Effect: '+state_note(route)])
        canonical=primary[(route.endpoint,r['method'])]
        if canonical is not r:out.append('Alias: same handler/action as '+canonical['id']+' '+canonical['method']+' '+canonical['path']+'. Prefer that URL; do not repeat a stock write just to test an alias on the same records.')
        auth,permissions=auth_text(route);out.append('Authentication: '+auth)
        for mode,codes in permissions:out.append('Permission ('+mode+'): '+', '.join(codes))
        if not permissions:out.append('Permission: no explicit permission-code dependency found; handler/global policies may also apply.')
        out.append('Headers: Accept: application/json (use the actual file media type for download endpoints).')
        if r['media']:out.append('Content-Type: '+r['media'])
        for note in prerequisites(route):out.append('Before sending: '+note)
        if r['params']:
            out.append('Parameters (optional filters can be added in Params):')
            for param in r['params']:
                out.append('  '+param['in']+' '+param['name']+' ['+('required' if param.get('required') else 'optional')+']: '+type_text(param.get('schema',{}),spec))
        if r['media']=='application/json':
            out.extend(['JSON BODY BEGIN',json.dumps(r['body'],indent=2,ensure_ascii=True),'JSON BODY END'])
            props=r['schema'].get('properties',{})
            if props:
                out.append('Body fields (the example omits optional fields that are not needed):')
                required=r['schema'].get('required',[])
                for name,s in props.items():out.append('  '+name+' ['+('required' if name in required else 'optional')+']: '+type_text(s,spec))
        elif r['media']=='multipart/form-data':
            out.extend(['Body: Postman Body -> form-data. Add key file, change its type to File, and select the workbook.',
                'Do not send raw JSON and do not type a Content-Type boundary manually. Download the matching import template first.'])
        elif r['media']:
            out.extend(['Body type: '+r['media'],'BODY TEMPLATE: '+json.dumps(r['body'],ensure_ascii=True)])
        else:out.append('Body: none. Leave Body empty; do not paste a response object or add an invented JSON object.')
        status=route.status_code or 200
        out.append('Expected success: HTTP '+str(status)+' as declared for a valid permitted request in the correct state.')
        out.append('After response: '+success_note(route))
        out.append('If it fails: 401 = token/session; 403 = permission/scope; 404 = wrong/missing ID or URL; 409 = business-state/conflict; 422 = input validation. Unexpected 500 is a defect; retain the request and server traceback.')
        source=Path(inspect.getsourcefile(route.endpoint)).relative_to(ROOT)
        out.append('Source: '+str(source)+':'+str(inspect.getsourcelines(route.endpoint)[1]))
    out.extend(['\nFOUR TRANSFER-ORDER CREATE PAYLOADS','='*72,
        'Use POST '+BASE+'/warehouse/transfer-orders with the payload for ONE transfer type.',
        'All examples are non-serial, quantity 1. Substitute a real stocked material, exact UOM and distinct valid bins.',
        'BIN: same warehouse and same storage location. STORAGE_LOCATION: same warehouse, different storage locations.',
        'WAREHOUSE: different warehouses in the same plant. PLANT: destination warehouse must belong to another plant.',
        'For serial-managed stock, include exactly one available serial per unit in scan.serial_numbers; for batch stock include the actual batch_code.'])
    for body in extra_transfers:out.extend([body['transfer_type'],'JSON BODY BEGIN',json.dumps(body,indent=2),'JSON BODY END'])
    out.extend(putaway_examples)
    out.append(ENDING)
    return '\n'.join(out)+'\n'


INTRO='''WMS - ALL API TEST PAYLOADS AND INSTRUCTIONS
Updated: {day} | source revision: {revision}
Base URL: http://127.0.0.1:9006

COVERAGE
This guide contains {count} unique registered method/URL combinations,
including {visible} documented operations and supported hidden aliases.
The application has {registrations} root route registrations; duplicate
registrations are not additional API tests. Each URL also works under /api
(example: http://127.0.0.1:9006/api/warehouse/transfer-orders).
Use ONE prefix consistently. Do not add /api twice.
Aliases execute the same operation. Complete each stock lifecycle once on its
preferred URL. For alias tests, use separate fixtures or an exact retry ONLY
where idempotency is supported; a second URL does not make a write read-only.

This is a request catalog, not an instruction to run every mutation in order.
It was generated from current code without starting the server or sending
requests. JSON structure and request-model validation are checked locally;
existing IDs, permissions, stock and workflow state require your test system.
Known bugs from docs/API_REVIEW_2026-12-10.md are not fixed by this guide.

HOW TO USE THIS TXT
1. Open http://127.0.0.1:9006/docs or GET /openapi.json to check your server.
2. Use Postman Desktop for localhost. Postman's Cloud Agent cannot reach your
   127.0.0.1. If Safari says Desktop Agent unsupported, use the desktop app.
3. Create Postman environment variables using the variable reference below.
   In curl/Swagger, replace every {{{{variable}}}} manually before sending.
4. POST /login with your real TEST username/password. For admin/superuser
   testing use login_portal=admin. For warehouse users use workspace.
   Save access_token and refresh_token. Set Authorization -> Bearer Token.
5. GET /me and GET /dashboard/catalog. Choose an authorized warehouse/plant.
   Read material/supplier masters, source stock and bin lookups. Fill the
   variables from YOUR server responses; examples are not seeded fixtures.
6. For JSON, select Body -> raw -> JSON. Copy only between JSON BODY BEGIN
   and JSON BODY END. Those marker lines are not part of the request.
7. Numeric IDs in quoted variables (example plant_id) resolve to strings
   such as "1"; current request models coerce them to integers. Preserve JSON
   booleans/arrays. For a strict external validator, use actual JSON numbers.
8. Use quantity "1", matching UOM and currently free test stock. Serial count
   must match quantity. Never copy Swagger's huge generated decimal examples.
9. Read the permission, prerequisites and expected state on EACH entry.
   Use a disposable warehouse/test database for stock writes, deletes, account
   changes, email and configuration. Save current configuration before PUT.

ID RULES - READ BEFORE SENDING
- IDs in API responses are generated server-side. Do not include response-only
  fields in transfer-order create bodies: id, status, scans, created_at,
  executed quantities. Some other APIs explicitly accept status; follow THEIR
  request body below rather than copying a whole response.
- transfer_order_id = create response.id.
- transfer_order_item_id = the MATCHING create response.items[].id.
- scan_id = the scan response.scans[].id. quant_id = source stock row.id.
- request_id = UUID YOU generate for a new scan/confirm/dispatch/receive.
  On macOS run uuidgen. Reuse it only to retry the SAME action and SAME body.
- The material of an order_item_id must equal scanned material_code.
- goods_receipt_id, issue_document_id, return_document_id and pi_document_id
  are different document types. Never reuse one simply because all are UUIDs.
- User/role/permission/plant IDs are integers; warehouse/bin/task/stock/order
  identifiers are generally UUIDs. The parameter listing gives actual types.
- Printed UUID examples in the variable reference are format samples only.
  Do not send them as existing record IDs. The matching resource must exist.

RECOMMENDED TEST ORDER
A. Login -> /me -> catalog/lookups -> dashboard and read-only list/detail APIs.
B. Scratch admin setup: plant -> warehouse -> storage location -> rack/bin;
   material/supplier; permission/role; then test-user creation. Use new codes.
C. GR create/import -> QI if enabled -> label print -> putaway task material/
   serial scan -> destination bin scan -> confirm -> verify inventory/ledger.
D. Create order/reservation -> issue -> pick tasks -> source scans/confirm ->
   eligible return -> confirm return. Re-read remaining quantities each time.
E. Transfer order: create DRAFT -> release -> scan -> destination scan if used
   -> confirm (BIN/SL) OR dispatch then receive (WAREHOUSE/PLANT).
F. Physical scan: create DRAFT -> count/update lines -> complete -> reports.
G. PI adjustment: create -> start counting -> counts -> recount if required ->
   submit-approval -> approve -> post-adjustment -> inventory/ledger check.
   Reject/cancel/delete are alternative branches; use separate test records.
H. ERP testing: get M2M token -> import a uniquely numbered receipt/order/
   transfer -> read stock deltas/snapshot. Keep the M2M and user tokens separate.
I. Run email/configuration/delete tests separately and restore configuration.

PER-REQUEST TEST CHECKLIST
- Positive: expected status, content type, returned IDs and business state.
- Negative authentication: omit token; protected APIs should reject 401/403.
- Negative authorization: role without required permission; foreign warehouse
  must reject 403. Known unguarded endpoints currently violate this expectation.
- Negative input: omit a required field, invalid UUID, stock-movement quantity
  0/-1, wrong UOM,
  or scan a material inconsistent with its order item. Expect a clear 4xx.
  A physical-inventory count of zero is valid; a negative count is not.
- Re-read after mutation and check only the intended record/stock changed.
- Idempotency: transfer-order actions reuse the same request_id for exact
  retries and must not duplicate posting. Do not assume every legacy POST has
  an idempotency contract; confirm its behavior on isolated fixtures first.
'''

def render_putaway_walkthrough():
    from modules.warehouse.schema import WarehouseTaskScanRequest,PutawayTaskConfirmRequest
    steps=[
        ('1. Non-serial material scan',BASE+'/warehouse/tasks/{{task_id}}/scan',
            dict(scan_type='MATERIAL_QR',scan_value=var('material_qr_payload')),WarehouseTaskScanRequest),
        ('2. Destination bin scan',BASE+'/warehouse/tasks/{{task_id}}/scan',
            dict(scan_type='BIN',scan_value=var('destination_bin_code')),WarehouseTaskScanRequest),
        ('3. Confirm putaway',BASE+'/warehouse/putaway/tasks/{{task_id}}/confirm',
            dict(destination_bin_id=var('destination_bin_id'),confirmed_qty='1'),PutawayTaskConfirmRequest),
        ('Alternative to step 1 for serial-managed material: repeat per serial',BASE+'/warehouse/tasks/{{task_id}}/scan',
            dict(scan_type='SERIAL_QR',scan_value=var('serial_number')),WarehouseTaskScanRequest),
    ]
    out=['\nPUTAWAY MATERIAL -> BIN -> CONFIRM EXAMPLE','='*72,
        'GET '+BASE+'/warehouse/putaway/queue?warehouse_code={{warehouse_code}}&page=1&page_size=5',
        'Choose the intended task, then GET '+BASE+'/warehouse/tasks/{{task_id}}.',
        'Copy its exact material_qr_payload. Read task planned/confirmed/remaining quantities.',
        'GET '+BASE+'/warehouse/putaway/tasks/{{task_id}}/bin-options and select the destination in this task warehouse.',
        'Send the following POST bodies with the authorized user bearer token.',
        'For serial-managed material use the serial alternative instead of the ordinary material scan; scan every required available serial before bin/confirm.',
        'The example confirm quantity 1 must not exceed task remaining/scanned quantity.']
    for title,url,body,model in steps:
        model.model_validate(concrete(body))
        out.extend([title,'POST '+url,'JSON BODY BEGIN',json.dumps(body,indent=2),'JSON BODY END'])
    return out


ENDING='''
REVIEW FINDINGS DATED 2026-12-10 / INTERPRETING RESULTS
========================================================================
These were recorded in the linked review. Recheck them after backend fixes;
they are not expected successful test behavior:
- Label pending/list/print/reprint serializers read missing packaging model
  attributes and can return 500. Print may commit before its response fails;
  re-read the database/task/labels before retrying a failed print.
- MFA-enabled login can fail because MfaService is not imported.
- PI serial recount can fail because MaterialSerial is not imported; history
  responses can lose stored events because json is missing in the serializer.
- Some missing scan/QI/supplier-return PDF records return 500 rather than 404.
- Use /submit-approval for PI. /submit-for-approval is NOT mounted.
- Integration settings/logs/retries and some admin routes lack proper guards.
  A successful anonymous write is a security failure, not a passed test.
- Source warehouse scope is missing on some PI/QI/label/return/report paths.
- Stock reservation protection, ERP quantity totals, revoked/disabled sessions,
  integration secret rotation and outbound retry/delivery have confirmed gaps.
- GET /warehouse/quality-inspections can create rows; it is not read-only.
- Legacy /reports/generate currently returns a disabled-module error.
See docs/API_REVIEW_2026-12-10.md for evidence, conditions and source references.

TEST RESULT RECORD (copy per request)
Endpoint ID:
Date/time and backend revision:
User/role and warehouse (no passwords or bearer tokens):
Resolved URL and redacted request JSON:
Expected status/state:
Actual status/state and response content type:
Created resource IDs / transaction number:
Stock before and after, if applicable:
Pass / Fail / Blocked by known defect / Not applicable:
Failure detail and server traceback reference:

REGENERATE AFTER CODE CHANGES
From the warehouse-management-system directory:
  python3 scripts/export_all_api_test_txt.py
Verify that the TXT matches current code:
  python3 scripts/export_all_api_test_txt.py --check
The generator validates templates against request models; it does not post
anything to the server. No successful live API run is claimed. The Postman
CLI is unavailable in this environment, so collection runs/lint were not run.
'''


if __name__=='__main__':
    main()
