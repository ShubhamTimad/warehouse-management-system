import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const calls = [];
globalThis.__labelApiTest = { get: async url => { calls.push(url); return []; } };
const source = (await readFile(new URL('../../services/labelService.js', import.meta.url), 'utf8')).replace('import { api } from "@/lib/api";', 'const api = globalThis.__labelApiTest;');
const { labelService } = await import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`);

test('web summary requests use mobile endpoints with server search and offset', async () => {
  await labelService.getReceiptSummary('print', {limit:11, offset:10, search:'GR-123'});
  await labelService.getReceiptSummary('reprint', {limit:11, offset:20});
  assert.equal(calls[0], '/warehouse/labels/pending-print/summary?limit=11&offset=10&search=GR-123');
  assert.equal(calls[1], '/warehouse/labels/summary?limit=11&offset=20');
});

test('opening a receipt uses only document-scoped mobile detail endpoints', async () => {
  await labelService.getPendingPrintByDocument('document-1');
  await labelService.getLabelsByDocument('document-1');
  assert.deepEqual(calls.slice(-2), ['/warehouse/labels/pending-print/document-1','/warehouse/labels/by-document/document-1']);
});
