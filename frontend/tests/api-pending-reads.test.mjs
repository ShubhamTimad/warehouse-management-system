import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { build } from '../node_modules/esbuild/lib/main.js';

// Bundle the actual browser API client with its normal build-time constant.
// All fetches below are mocked; no local server or login credentials are used.
const bundled = await build({
  entryPoints: [fileURLToPath(new URL('../src/lib/api.js', import.meta.url))],
  bundle: true, write: false, format: 'esm', platform: 'node',
  define: { 'import.meta.env.VITE_API_URL': '"/api"' },
});
const { api } = await import(`data:text/javascript;base64,${Buffer.from(bundled.outputFiles[0].text).toString('base64')}`);

function mockBrowser(t, fetch) {
  const oldWindow = globalThis.window;
  const oldFetch = globalThis.fetch;
  const storage = new Map([['wms_access_token', 'test-user-1'], ['wms_refresh_token', 'test-refresh']]);
  globalThis.window = { localStorage: { getItem: key => storage.get(key) ?? null } };
  globalThis.fetch = fetch;
  t.after(() => { globalThis.window = oldWindow; globalThis.fetch = oldFetch; });
  return storage;
}
const response = value => new Response(JSON.stringify(value), { headers: { 'content-type': 'application/json' } });

test('opt-in API reads share fetch and completed data is fetched again', async t => {
  let finish;
  let calls = 0;
  mockBrowser(t, () => { calls++; return new Promise(resolve => { finish = resolve; }); });
  const first = api.get('/dashboard/overview?warehouse_code=W0', { auth: true, dedupe: true });
  const second = api.get('/dashboard/overview?warehouse_code=W0', { auth: true, dedupe: true });
  assert.equal(calls, 1);
  finish(response({ total: 1 }));
  assert.deepEqual(await first, await second);
  const later = api.get('/dashboard/overview?warehouse_code=W0', { auth: true, dedupe: true });
  assert.equal(calls, 2);
  finish(response({ total: 2 }));
  assert.deepEqual(await later, { total: 2 });
});

test('each login uses its own fetch and authorization header', async t => {
  const calls = [];
  const storage = mockBrowser(t, (url, options) => {
    calls.push({ authorization: options.headers.get('authorization'), finish: null });
    return new Promise(resolve => { calls.at(-1).finish = resolve; });
  });
  const first = api.get('/dashboard/catalog', { dedupe: true });
  storage.set('wms_access_token', 'test-user-2');
  const second = api.get('/dashboard/catalog', { dedupe: true });
  assert.deepEqual(calls.map(c => c.authorization), ['Bearer test-user-1', 'Bearer test-user-2']);
  calls[0].finish(response({ user: 1 }));
  calls[1].finish(response({ user: 2 }));
  assert.deepEqual(await first, { user: 1 });
  assert.deepEqual(await second, { user: 2 });
});

test('successful API writes separate new queue reads from pending old reads', async t => {
  const finishes = [];
  mockBrowser(t, (url, options) => options.method === 'POST' ? Promise.resolve(response({ ok: true })) :
    new Promise(resolve => { finishes.push(resolve); }));
  const before = api.get('/warehouse/putaway/queue', { dedupe: true });
  await api.post('/warehouse/putaway/tasks/test/confirm', {});
  const after = api.get('/warehouse/putaway/queue', { dedupe: true });
  assert.equal(finishes.length, 2);
  finishes[0](response({ total: 2 })); finishes[1](response({ total: 1 }));
  assert.deepEqual(await before, { total: 2 });
  assert.deepEqual(await after, { total: 1 });
});

test('existing reads without opt-in and cancellable reads keep independent fetches', async t => {
  let calls = 0;
  mockBrowser(t, () => { calls++; return Promise.resolve(response({ ok: true })); });
  await Promise.all([
    api.get('/independent'), api.get('/independent'),
    api.get('/cancellable', { dedupe: true, signal: new AbortController().signal }),
    api.get('/cancellable', { dedupe: true, signal: new AbortController().signal }),
  ]);
  assert.equal(calls, 4);
});
