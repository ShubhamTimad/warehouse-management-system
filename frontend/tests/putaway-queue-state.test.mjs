import test from 'node:test';
import assert from 'node:assert/strict';
import { mergePutawayQueuePage } from '../src/features/inbound/putaway-queue-state.js';

test('partial putaway retains sibling lines when the document leaves the Open tab', () => {
  const tasks = [{ id: 'line1', document_id: 'gr1' }, { id: 'line2', document_id: 'gr1' }, { id: 'old', document_id: 'old-gr' }];
  const page = { tasks: [{ id: 'next', document_id: 'gr2' }], goods_receipts: [{ id: 'gr2' }] };
  const result = mergePutawayQueuePage(tasks, [{ id: 'gr1' }, { id: 'old-gr' }], 'gr1', page);
  assert.deepEqual(result.tasks.map(task => task.id), ['line1', 'line2', 'next']);
  assert.deepEqual(result.pageDocumentIds, ['gr2']);
  assert.deepEqual(result.goodsReceipts.map(doc => doc.id), ['gr1', 'gr2']);
});

test('server updates replace old task state; a fresh list discards retained detail rows', () => {
  const tasks = [{ id: 'line1', document_id: 'gr1' }, { id: 'line2', document_id: 'gr1' }];
  const page = { tasks: [{ id: 'line1', document_id: 'gr1', status: 'COMPLETED' }], goods_receipts: [{ id: 'gr1' }] };
  const selected = mergePutawayQueuePage(tasks, [{ id: 'gr1' }], 'gr1', page);
  assert.equal(selected.tasks.find(task => task.id === 'line1').status, 'COMPLETED');
  assert.equal(selected.tasks.find(task => task.id === 'line2').document_id, 'gr1');
  assert.deepEqual(mergePutawayQueuePage(tasks, [{ id: 'gr1' }], null, page).tasks, page.tasks);
});

test('slim queue pages retain open-document tasks when the list returns no line payloads', () => {
  const tasks = [{ id: 'line1', document_id: 'gr1' }, { id: 'line2', document_id: 'gr1' }];
  const page = {
    tasks: [],
    goods_receipts: [
      { id: 'gr2', document_no: 'GR-2', line_count: 1, pending_qty: 4 },
    ],
  };
  const result = mergePutawayQueuePage(tasks, [{ id: 'gr1' }], 'gr1', page);
  assert.deepEqual(result.tasks.map(task => task.id), ['line1', 'line2']);
  assert.deepEqual(result.pageDocumentIds, ['gr2']);
  assert.deepEqual(result.goodsReceipts.map(doc => doc.id), ['gr1', 'gr2']);
});
