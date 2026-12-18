import test from 'node:test';
import assert from 'node:assert/strict';
import { countReceiptSummaries } from './label-summary-count.js';

test('counts receipts rather than pending lines for the shared footer', async () => {
  const total = await countReceiptSummaries(async () => Array.from({length: 11}, () => ({pending_items: 3})));
  assert.equal(total, 11);
});
test('counts beyond one summary API page with the same filters', async () => {
  const calls = [];
  const total = await countReceiptSummaries(async params => {
    calls.push(params);
    return Array.from({length: params.offset === 0 ? 200 : 25}, () => ({}));
  }, {search:'Supplier'});
  assert.equal(total, 225);
  assert.equal(calls[1].offset, 200);
  assert.equal(calls[1].search, 'Supplier');
});
