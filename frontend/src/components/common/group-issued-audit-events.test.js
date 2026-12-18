import test from 'node:test';
import assert from 'node:assert/strict';
import { groupIssuedAuditEvents } from './group-issued-audit-events.js';

test('combines document issuance summaries while retaining every material and other events', () => {
  const events = [{action:'CREATED',id:'created'},
    {id:'a',action:'ISSUED',title:'Stock Picked & Issued (M1)',description:'10 PCS of M1',sortTime:'2026-12-17T10:00:00Z'},
    {id:'b',action:'ISSUED',title:'Stock Picked & Issued (M2)',description:'20 KG of M2',sortTime:'2026-12-17T10:01:00Z'},
    {action:'COMPLETED',id:'completed'}];
  const result = groupIssuedAuditEvents(events);
  assert.equal(result.length,3);
  assert.equal(result[1].fields.length,2);
  assert.match(result[1].title,/2 Materials/);
  assert.equal(result[1].sortTime,events[2].sortTime);
  assert.equal(events.length,4);
});
test('leaves a single material entry unchanged', () => {
  const events=[{action:'ISSUED',id:'a'}];
  assert.equal(groupIssuedAuditEvents(events),events);
});
