import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createExtractionGate, createMetadataCache, upstreamError} from '../server/lib/x-reliability.js';
test('extraction gate serializes requests with a gap and stops requests during rate-limit cooldown', async()=>{
 let time=0,active=0,peak=0;const starts=[];
 const gate=createExtractionGate({gap:5,cooldown:60,now:()=>time,sleep:async ms=>{time+=ms;}});
 const action=async()=>{starts.push(time);peak=Math.max(peak,++active);await Promise.resolve();active--;};
 await Promise.all([gate(action),gate(action),gate(action)]);assert.equal(peak,1);assert.deepEqual(starts,[0,5,10]);
 await assert.rejects(gate(()=>{throw upstreamError('HTTP 429');}),{status:429});
 let called=false;await assert.rejects(gate(()=>{called=true;}),{status:429});assert.equal(called,false);
 time+=61;await gate(action);assert.equal(starts.at(-1),76);
});
test('metadata cache coalesces duplicate requests, expires data, bounds storage, and never caches errors', async()=>{
 let time=0,calls=0;const load=createMetadataCache(async key=>{calls++;if(key==='fail')throw new Error('failed');return {key,calls};},{ttl:10,limit:2,now:()=>time});
 const [a,b]=await Promise.all([load('a'),load('a')]);assert.deepEqual(a,b);assert.equal(calls,1);
 await load('a');assert.equal(calls,1);time=11;await load('a');assert.equal(calls,2);
 await load('b');await load('c');await load('a');assert.equal(calls,5);
 await assert.rejects(load('fail'));await assert.rejects(load('fail'));assert.equal(calls,7);
});
test('upstream messages do not expose credential-bearing URLs',()=>{
 const error=upstreamError('HTTP 429 https://user:secret@proxy.example');assert.equal(error.status,429);assert.ok(!error.message.includes('secret'));assert.equal(error.retryAfter,60);
});

test('recognizes X registered-user responses and keeps the message readable', () => {
  const error = upstreamError('This video is only available for registered users. Use --cookies for authentication.');
  assert.equal(error.status, 422);
  assert.match(error.message, /protected/);
  assert.doesNotMatch(error.message, /cookies/);
});
