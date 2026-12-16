import test from 'node:test';
import assert from 'node:assert/strict';
import { loadLabelQueueData } from './label-queue-loading.js';

function services() {
  const calls = [];
  const method = name => async (...args) => { calls.push([name,...args]); return [name]; };
  return { calls, labelService: { getLabelHistory:method('history'), getPendingLabels:method('pending') }, goodsReceiptService:{getGoodsReceipts:method('receipts'),getMaterials:method('materials')} };
}
test('initial Label Print list makes two requests, without loading label history or material master', async () => {
  const deps = services();
  deps.labelService.getLabelHistory = () => { throw Error('History must not delay the list'); };
  deps.goodsReceiptService.getMaterials = () => { throw Error('Material master must not delay the list'); };
  const result = await loadLabelQueueData(deps,{includeHistory:false,includeMaterials:false,warehouseCode:'W1'});
  assert.deepEqual(deps.calls.map(call=>call[0]),['pending','receipts']);
  assert.deepEqual(result.pendingItems,['pending']);
  assert.deepEqual(result.receipts,['receipts']);
  assert.equal(result.labels,undefined);
});
test('reprint continues loading warehouse-filtered history without receipt or pending queries', async () => {
  const deps=services();
  await loadLabelQueueData(deps,{includePending:false,includeReceipts:false,warehouseCode:'W1'});
  assert.deepEqual(deps.calls,[['history',{limit:300,warehouse_code:'W1'}]]);
});
test('refresh still fetches all print metadata and tolerates missing material master', async () => {
  const deps=services();deps.goodsReceiptService.getMaterials=async()=>{throw Error('unavailable');};
  const result=await loadLabelQueueData(deps);
  assert.deepEqual(result.materials,[]);
  assert.deepEqual(result.labels,['history']);
});

test('GR search reaches server queries instead of searching only the initial capped rows', async () => {
  const deps = services();
  await loadLabelQueueData(deps, {
    search: 'GR-20261204-0004', warehouseCode: 'P01-WH01',
    includeReceipts: false, includeMaterials: false,
  });
  assert.deepEqual(deps.calls.find(call => call[0] === 'pending')[1], {
    limit: 100, search: 'GR-20261204-0004',
  });
  assert.deepEqual(deps.calls.find(call => call[0] === 'history')[1], {
    limit: 300, warehouse_code: 'P01-WH01', search: 'GR-20261204-0004',
  });
});
