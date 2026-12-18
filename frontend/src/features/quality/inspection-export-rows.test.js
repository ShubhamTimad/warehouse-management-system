import test from 'node:test';
import assert from 'node:assert/strict';
import { inspectionExportRows } from './inspection-export-rows.js';

test('different materials with the same UOM retain separate quantities', () => {
  const rows = inspectionExportRows([{ document_no: 'GR1', po_no: 'PO1', supplier_name: 'Supplier', items: [
    { material_code: 'M1', received_qty: '10', accepted_qty: '8', rejected_qty: '2', uom: 'PCS', status: 'ACCEPTED' },
    { material_code: 'M2', received_qty: '20', accepted_qty: '20', rejected_qty: '0', uom: 'PCS', status: 'ACCEPTED' },
  ] }]);
  assert.equal(rows.length, 2);
  assert.deepEqual(rows.map(row => [row[0], row[4], row[7], row[8], row[9], row[10]]), [[1,'M1',10,8,2,'PCS'],[2,'M2',20,20,0,'PCS']]);
});

test('pending inspections do not export unconfirmed accepted or rejected quantities', () => {
  const [row] = inspectionExportRows([{ items: [{ material_code:'M1', received_qty:5, uom:'KG', status:'PENDING' }] }]);
  assert.equal(row[7], 5);
  assert.equal(row[8], '');
  assert.equal(row[9], '');
});
