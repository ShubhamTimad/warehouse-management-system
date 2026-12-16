import test from 'node:test';
import assert from 'node:assert/strict';
import { createFormOptionsLoader } from './form-options-loader.js';

test('reopening the GR form reuses recent options and concurrent opens share a request', async () => {
  let calls=0,finish;
  const loader=createFormOptionsLoader(()=>{calls++;return new Promise(resolve=>finish=resolve);});
  const first=loader.load();const second=loader.load();
  assert.equal(first,second);
  await Promise.resolve();assert.equal(calls,1);
  finish({suppliers:[{supplier_code:'S1'}],materials:[]});
  const options=await first;
  assert.equal(loader.isFresh(),true);
  assert.equal(await loader.load(),options);
  assert.equal(calls,1);
});
test('expired form data is refreshed and failures can be retried', async () => {
  let clock=0,calls=0;
  const loader=createFormOptionsLoader(async()=>{calls++;if(calls===2) throw Error('network failure');return {suppliers:[],materials:[]};},{ttl:100,now:()=>clock});
  await loader.load();clock=101;
  assert.equal(loader.isFresh(),false);
  await assert.rejects(loader.load(),/network failure/);
  await loader.load();assert.equal(calls,3);
  assert.equal(loader.isFresh(),true);
});
