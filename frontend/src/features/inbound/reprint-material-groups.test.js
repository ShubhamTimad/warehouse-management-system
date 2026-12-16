import test from 'node:test';
import assert from 'node:assert/strict';
import { groupReprintMaterials, labelSerialNo } from './reprint-material-groups.js';

test('serials share a material row while each original label remains selectable', () => {
  const labels = [
    { id: 1, document_no: 'GR1', warehouse_code: 'WH1', material_code: 'M1', serial_no: 'SN1' },
    { id: 2, document_no: 'GR1', warehouse_code: 'WH1', material_code: 'M1', qr_payload: { serial_no: 'SN2' } },
  ];
  const groups = groupReprintMaterials(labels);
  assert.equal(groups.length, 1);
  assert.deepEqual(groups[0].labels.map(labelSerialNo), ['SN1', 'SN2']);
  assert.equal(groups[0].labels[1], labels[1]);
});

test('different receipts, warehouses and materials remain separate', () => {
  const base = { id: 1, document_no: 'GR1', warehouse_code: 'WH1', material_code: 'M1' };
  assert.equal(groupReprintMaterials([
    base, { ...base, id: 2, document_no: 'GR2' },
    { ...base, id: 3, warehouse_code: 'WH2' }, { ...base, id: 4, material_code: 'M2' },
  ]).length, 4);
});

test('receipt list combines all materials under one GR while preserving selectable labels', async () => {
  const { groupReprintReceipts } = await import('./reprint-material-groups.js');
  const labels = [
    { id: 1, document_no: 'GR1', material_code: 'M1' },
    { id: 2, document_no: 'GR1', material_code: 'M2', serial_no: 'SN1' },
    { id: 3, document_no: 'GR2', material_code: 'M1' },
  ];
  const groups = groupReprintReceipts(labels);
  assert.equal(groups.length, 2);
  assert.deepEqual(groups[0].labels.map(label => label.id), [1, 2]);
});
