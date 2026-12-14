import test from 'node:test';
import assert from 'node:assert/strict';
import { addSelectedTransferMaterials, groupTransferOrderLines, selectableTransferMaterials, validateUniqueTransferMaterials, validateSingleTransferSourceBin } from './transfer-selection.js';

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

test('materials from the same source bin share a card and keep their flat indexes', () => {
  const items = [{source_bin_code:'B1',material_code:'M1',quantity:'10'}, {source_bin_code:'B2',material_code:'M1',quantity:'5'}, {source_bin_code:'B1',material_code:'M2',quantity:'3'}];
  const groups = groupTransferOrderLines(items);
  assert.equal(groups.length, 2);
  assert.deepEqual(groups[0].entries.map(entry => entry.index), [0,2]);
  assert.equal(groups[0].entries[1].item, items[2]);
  assert.equal(groups[1].binCode, 'B2');
});
test('new unselected bin cards stay separate until their bin is chosen', () => {
  assert.equal(groupTransferOrderLines([{source_bin_code:''},{source_bin_code:''}]).length,2);
});

test('already selected materials are excluded within the same bin but allowed in another bin', () => {
  const items = [{source_bin_code:'B1',material_code:'M1'}, {source_bin_code:'B1',material_code:''}, {source_bin_code:'B2',material_code:''}];
  assert.deepEqual(selectableTransferMaterials(rows,items,1).map(row=>row.material_code),['M2']);
  assert.deepEqual(selectableTransferMaterials(rows,items,0).map(row=>row.material_code),['M1','M2']);
  assert.deepEqual(selectableTransferMaterials(rows,items,2).map(row=>row.material_code),['M1']);
});
test('submission rejects existing duplicate materials in a bin', () => {
  assert.throws(()=>validateUniqueTransferMaterials([{source_bin_code:'B1',material_code:'M1'}, {source_bin_code:'B1',material_code:'M1'}]),/already selected/);
  assert.doesNotThrow(()=>validateUniqueTransferMaterials([{source_bin_code:'B1',material_code:'M1'}, {source_bin_code:'B2',material_code:'M1'}]));
});

test('single-bin transfer keeps all materials in one card and rejects mixed source bins', () => {
  const items = [{source_bin_code:'B1',material_code:'M1'}, {source_bin_code:'B1',material_code:'M2'}];
  const groups = groupTransferOrderLines(items,true);
  assert.equal(groups.length,1);
  assert.equal(groups[0].entries.length,2);
  assert.equal(groups[0].binCode,'B1');
  assert.doesNotThrow(()=>validateSingleTransferSourceBin(items));
  const mixed = [...items,{source_bin_code:'B2',material_code:'M3'}];
  assert.throws(()=>validateSingleTransferSourceBin(mixed),/one source bin/);
  assert.equal(groupTransferOrderLines(mixed,true)[0].binCode,'');
});
