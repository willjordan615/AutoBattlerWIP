import test from 'node:test';
import assert from 'node:assert/strict';
import {QuickClient} from '../src/quick-client.js';
const response=(body,status=200,type='application/json')=>new Response(JSON.stringify(body),{status,headers:{'Content-Type':type}});
test('client serializes authenticated revision-bound picks and never forwards token to UI',async()=>{
 const calls=[],states=[];const client=new QuickClient({onState:s=>states.push(s),pollMs:1e9,fetcher:async(path,opts)=>{calls.push({path,opts});return path.endsWith('join')?response({token:'secret',status:'matched',revision:1}):response({status:'matched',revision:2});}});
 try{await client.start('rogue');assert.equal(states[0].token,undefined);assert.equal(calls[0].opts.headers.Authorization,undefined);assert.ok(await client.pick('1-0',0,1));assert.equal(calls[1].opts.headers.Authorization,'Bearer secret');assert.deepEqual(JSON.parse(calls[1].opts.body),{uid:'1-0',slot:0,passiveSlot:1,revision:1});assert.equal(client.revision,2);}finally{client.stop(false);}
});
test('static-only hosting returns actionable Quick Play error',async()=>{
 let error;const client=new QuickClient({onError:(e,t)=>error=[e.message,t],fetcher:async()=>response({},404,'text/html')});await client.start('bruiser');assert.match(error[0],/hosted multiplayer server/);assert.equal(error[1],true);client.stop(false);
});

test('confirm during a poll waits for the poll instead of silently dropping the pick',async()=>{
 let unblock;const calls=[];const client=new QuickClient({pollMs:1e9,fetcher:async(path,opts)=>{
  calls.push(path);if(path.endsWith('join'))return response({token:'secret',status:'matched',revision:1});
  if(path.includes('state'))return new Promise(resolve=>{unblock=()=>resolve(response({status:'matched',revision:1}));});
  return response({status:'matched',revision:2});
 }});
 try{await client.start('ranged');const poll=client.poll();const pick=client.pick('1-0',0,0);unblock();await poll;assert.equal(await pick,true);assert.equal(calls.filter(x=>x.endsWith('pick')).length,1);}finally{client.stop(false);}
});

 test('default browser fetch is invoked with the global receiver',async()=>{
 const original=globalThis.fetch,states=[];let error;
 globalThis.fetch=function(path,opts){assert.equal(this,globalThis,'native fetch requires Window receiver');assert.equal(path,'./api/quick/join');return Promise.resolve(response({token:'test',status:'queued',queueCount:1}));};
 const client=new QuickClient({onState:s=>states.push(s),onError:e=>error=e,pollMs:1e9});
 try{await client.start('rogue');assert.equal(error,undefined);assert.equal(states[0]?.status,'queued');}finally{client.stop(false);globalThis.fetch=original;}
});

test('client submits an explicit revision-bound skip using the authenticated draft path',async()=>{
 const calls=[];const client=new QuickClient({pollMs:1e9,fetcher:async(path,opts)=>{calls.push({path,opts});return path.endsWith('join')?response({token:'secret',status:'matched',revision:1}):response({status:'matched',revision:2});}});
 try{await client.start('rogue');assert.ok(await client.skip());assert.equal(calls[1].opts.headers.Authorization,'Bearer secret');assert.deepEqual(JSON.parse(calls[1].opts.body),{skip:true,revision:1});}finally{client.stop(false);}
});

test('ready vote waits for polling, uses own bearer token and can be withdrawn',async()=>{
 let unblock;const calls=[],states=[];
 const c=new QuickClient({pollMs:1e9,onState:s=>states.push(s),fetcher:async(path,opts)=>{
  calls.push({path,opts});if(path.endsWith('join'))return response({token:'secret',status:'queued',ready:false,readyCount:0});
  if(path.includes('state'))return new Promise(r=>{unblock=()=>r(response({status:'queued',ready:false,readyCount:0}));});
  const {ready}=JSON.parse(opts.body);return response({status:'queued',ready,readyCount:ready?1:0});
 }});
 try{await c.start('rogue');const poll=c.poll(),vote=c.setReady(true);unblock();await poll;assert.equal(await vote,true);
  assert.equal(states.at(-1).ready,true);assert.equal(calls.at(-1).opts.headers.Authorization,'Bearer secret');
  assert.deepEqual(JSON.parse(calls.at(-1).opts.body),{ready:true});assert.equal(await c.setReady(false),true);assert.equal(states.at(-1).ready,false);
 }finally{c.stop(false);}
});
test('ready vote does not submit after an in-flight poll matches the player',async()=>{
 let unblock;const calls=[];const c=new QuickClient({pollMs:1e9,fetcher:async(path,opts)=>{
  calls.push(path);if(path.endsWith('join'))return response({token:'secret',status:'queued'});
  return new Promise(r=>{unblock=()=>r(response({status:'matched',revision:1}));});
 }});
 try{await c.start('rogue');const poll=c.poll(),vote=c.setReady(true);unblock();await poll;assert.equal(await vote,false);assert.equal(calls.filter(x=>x.endsWith('ready')).length,0);}finally{c.stop(false);}
});
