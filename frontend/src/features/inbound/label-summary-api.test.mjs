import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const calls = [];
globalThis.__labelApiTest = {
  get: async url => { calls.push(['get', url]); return []; },
  getPage: async url => { calls.push(['getPage', url]); return { items: [], total: 0 }; },
};
const source = (await readFile(new URL('../../services/labelService.js', import.meta.url), 'utf8')).replace('import { api } from "@/lib/api";', 'const api = globalThis.__labelApiTest;');
const { labelService } = await import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`);

test('web summary page requests use getPage with server search and offset', async () => {
  await labelService.getReceiptSummaryPage('print', {limit:11, offset:10, search:'GR-123'});
  await labelService.getReceiptSummaryPage('reprint', {limit:11, offset:20});
  assert.equal(calls[0][0], 'getPage');
  assert.equal(calls[0][1], '/warehouse/labels/pending-print/summary?limit=11&offset=10&search=GR-123');
  assert.equal(calls[1][1], '/warehouse/labels/summary?limit=11&offset=20');
});

test('legacy getReceiptSummary still returns items array', async () => {
  const rows = await labelService.getReceiptSummary('print', { page: 1, page_size: 20 });
  assert.deepEqual(rows, []);
});

test('opening a receipt uses only document-scoped mobile detail endpoints', async () => {
  await labelService.getPendingPrintByDocument('document-1');
  await labelService.getLabelsByDocument('document-1');
  assert.deepEqual(calls.slice(-2).map((entry) => entry[1] ?? entry), [
    '/warehouse/labels/pending-print/document-1',
    '/warehouse/labels/by-document/document-1',
  ]);
});
