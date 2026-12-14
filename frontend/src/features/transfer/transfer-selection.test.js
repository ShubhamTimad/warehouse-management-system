import test from 'node:test';
import assert from 'node:assert/strict';
import { addSelectedTransferMaterials } from './transfer-selection.js';

const rows = [
  { bin_code: 'B1', material_code: 'M1', uom: 'EA' },
  { bin_code: 'B1', material_code: 'M2', uom: 'KG' },
  { bin_code: 'B2', material_code: 'M1', uom: 'EA' },
  { bin_code: 'B3', material_code: 'M1', uom: 'EA' },
];
test('adds only selected stock combinations across multiple bins and materials', () => {
  const result = addSelectedTransferMaterials([{}], rows, ['B1', 'B2'], ['M1', 'M2']);
  assert.equal(result.addedCount, 3);
  assert.deepEqual(result.items.map(item => [item.source_bin_code, item.material_code]), [['B1','M1'], ['B1','M2'], ['B2','M1']]);
  assert.ok(result.items.every(item => item.quantity === ''));
});
test('retains entered quantity and destination, and repeated selection adds no duplicates', () => {
  const existing = { source_bin_code: 'B1', material_code: 'M1', quantity: '2', uom: 'EA', destination_bin_code: 'DEST' };
  const result = addSelectedTransferMaterials([existing], rows, ['B1'], ['M1', 'M2']);
  assert.equal(result.items[0], existing);
  assert.equal(result.addedCount, 1);
  assert.equal(addSelectedTransferMaterials(result.items, rows, ['B1'], ['M1', 'M2']).addedCount, 0);
});
test('enforces the API line limit before changing the form', () => {
  const existing = Array.from({length:200}, (_, i) => ({source_bin_code:'B0',material_code:`M${i}`,uom:'EA',quantity:'1'}));
  assert.throws(() => addSelectedTransferMaterials(existing, rows, ['B1'], ['M1']), /200/);
  assert.equal(existing.length, 200);
});
