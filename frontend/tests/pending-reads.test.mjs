import test from 'node:test';
import assert from 'node:assert/strict';
import { createPendingReads } from '../src/lib/pending-reads.js';

test('concurrent mounts share one read and later visits fetch fresh data', async () => {
  const reads = createPendingReads();
  let calls = 0;
  let finish;
  const load = () => { calls++; return new Promise(resolve => { finish = resolve; }); };
  const first = reads.read('user1:W0:queue', load);
  const second = reads.read('user1:W0:queue', load);
  assert.equal(first, second);
  await Promise.resolve();
  assert.equal(calls, 1);
  finish({ total: 3 });
  assert.deepEqual(await second, { total: 3 });
  assert.deepEqual(await reads.read('user1:W0:queue', () => ({ total: 2 })), { total: 2 });
});

test('failed reads can retry; session, warehouse and query keys stay isolated', async () => {
  const reads = createPendingReads();
  await assert.rejects(reads.read('user1:W0:queue', () => { throw new Error('offline'); }));
  assert.equal(await reads.read('user1:W0:queue', () => 1), 1);
  const values = await Promise.all([
    reads.read('user1:W0:queue?page=1', () => 1),
    reads.read('user1:W0:queue?page=2', () => 2),
    reads.read('user1:W1:queue?page=1', () => 3),
    reads.read('user2:W0:queue?page=1', () => 4),
  ]);
  assert.deepEqual(values, [1, 2, 3, 4]);
});

test('a successful write allows a fresh read even while an older one is pending', async () => {
  const reads = createPendingReads();
  let finishOld, finishNew;
  const beforeWrite = reads.read('queue', () => new Promise(resolve => { finishOld = resolve; }));
  await Promise.resolve();
  reads.clear();
  const afterWrite = reads.read('queue', () => new Promise(resolve => { finishNew = resolve; }));
  await Promise.resolve();
  finishOld('old');
  await beforeWrite;
  // Completion of the old request must not evict the new request.
  assert.equal(reads.read('queue', () => 'unexpected'), afterWrite);
  finishNew('new');
  assert.equal(await afterWrite, 'new');
});
