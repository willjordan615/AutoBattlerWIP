import test from 'node:test';
import assert from 'node:assert/strict';
import {local,stream} from '../scripts/capacity/local.js';
import {mixes} from '../scripts/capacity/smoke.js';

test('mixed workloads count people and keep complete four-human groups',()=>{
 for(const [name,mix] of Object.entries(mixes)){
  assert.equal(mix.reduce((a,b)=>a+b),Number(name.replace('mixed',''))||10);
  assert.equal(mix[0]%4,0);
 }
});

test('capacity fixture confines traffic to its local server and records status codes',async()=>{
 const result=await local(async({guest})=>{
  const user=await guest(1);
  await assert.rejects(user.request('https://example.invalid/'),{name:'AssertionError'});
  const res=await user.request('/api/wallet');
  assert.equal((await res.json()).crowns,0);
  return {passed:true};
 });
 assert.deepEqual(result.routes['GET /api/wallet'].codes,{200:1});
});

test('stream reader distinguishes a queued Join from a later rejection across chunks',async()=>{
 const body=new ReadableStream({start(c){
  for(const text of ['retry: 2000\n\ndata: {"active":false}\n\nda','ta: {"error":"full"}\n\ndata: {"squads":[{"used":false}]}\n\n'])
   c.enqueue(new TextEncoder().encode(text));
  c.close();
 }});
 const s=await stream({request:async()=>new Response(body)});
 assert.deepEqual(await s.next(d=>d.active),{error:'full'});
 assert.equal((await s.next()).squads[0].used,false);
});
