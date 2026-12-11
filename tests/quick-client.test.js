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

test('temporary outage retains seat, requests full state and reports recovery',async()=>{
 const calls=[],states=[],errors=[];let offline=false;
 const c=new QuickClient({pollMs:1e9,onState:s=>states.push(s),onError:(e,t)=>errors.push(t),fetcher:async(path,opts)=>{
  calls.push(path);if(path.endsWith('join'))return response({token:'seat',status:'matched',revision:1});
  if(path.endsWith('connection'))return response({ok:true});
  if(offline)throw new TypeError('Failed to fetch');return response({status:'matched',revision:2,seat:1,match:{round:2}});
 }});
 try{await c.start('rogue');offline=true;await c.poll();assert.equal(c.token,'seat');assert.equal(c.closed,false);assert.equal(c.revision,null);assert.deepEqual(errors,[false]);offline=false;await c.wake();assert.equal(states.at(-1).match.round,2);assert.ok(calls.includes('./api/quick/state'));assert.ok(calls.includes('./api/quick/connection'));}finally{c.stop(false);}
});
test('401 checks authenticated active seat before clearing token; recovery uses complete snapshot',async()=>{
 const calls=[],states=[];let old=true;
 const c=new QuickClient({pollMs:1e9,onState:s=>states.push(s),fetcher:async(path,opts)=>{
  calls.push(path);if(path.endsWith('recover'))return response({token:'replacement'});
  if(path.endsWith('connection'))return response({ok:true});
  if(old){old=false;return response({error:'Session expired'},401);}
  assert.equal(opts.headers.Authorization,'Bearer replacement');return response({status:'matched',revision:9,seat:2,match:{round:4}});
 }});
 try{await c.resume('stale');assert.equal(c.token,'replacement');assert.equal(c.closed,false);assert.equal(states.at(-1).seat,2);assert.equal(c.revision,9);assert.ok(calls.includes('./api/quick/recover'));}finally{c.stop(false);}
});
test('verified absent active seat ends explicitly rather than creating a replacement match',async()=>{
 let error;const calls=[];const c=new QuickClient({pollMs:1e9,onError:(e,t)=>{if(t)error=e.message;},fetcher:async(path)=>{calls.push(path);return path.endsWith('recover')?response({token:null}):response({error:'Session expired'},401);}});
 await c.resume('expired');assert.equal(c.closed,true);assert.match(error,/expired/);assert.ok(!calls.some(p=>p.endsWith('join')));
});
test('lost join response recovers existing seat without creating another queue entry',async()=>{
 const calls=[],states=[];const c=new QuickClient({pollMs:1e9,onState:s=>states.push(s),fetcher:async(path)=>{calls.push(path);if(path.endsWith('join'))throw new TypeError('connection lost');if(path.endsWith('recover'))return response({token:'existing'});if(path.endsWith('connection'))return response({ok:true});return response({status:'queued',queueCount:1});}});
 try{await c.start('rogue');assert.equal(c.token,'existing');assert.equal(states.at(-1).status,'queued');assert.equal(calls.filter(p=>p.endsWith('join')).length,1);}finally{c.stop(false);}
});
test('explicit leave that failed offline is retried before recovery lookup',async()=>{
 const old=globalThis.sessionStorage,mem=new Map();Object.defineProperty(globalThis,'sessionStorage',{configurable:true,value:{getItem:k=>mem.get(k)??null,setItem:(k,v)=>mem.set(k,v),removeItem:k=>mem.delete(k)}});
 const calls=[];let offline=false;const c=new QuickClient({pollMs:1e9,fetcher:async(path,opts)=>{calls.push(path);if(offline)throw new TypeError('offline');return path.endsWith('join')?response({token:'old',status:'queued'}):path.endsWith('recover')?response({token:null}):response({ok:true});}});
 try{await c.start('rogue');offline=true;c.stop();await Promise.resolve();offline=false;assert.equal(await new QuickClient({fetcher:c.fetcher}).lookup(),null);assert.deepEqual(calls.slice(-2),['./api/quick/leave','./api/quick/recover']);}
 finally{c.stop(false);if(old===undefined)delete globalThis.sessionStorage;else Object.defineProperty(globalThis,'sessionStorage',{configurable:true,value:old});}
});

test('Quick Play records real successful request latency without additional requests',async()=>{
 let calls=0;const client=new QuickClient({pollMs:1e9,fetcher:async()=>{calls++;return response({token:'secret',status:'matched',revision:1});}});
 try{assert.equal(client.lastLatencyMs,null);await client.start('rogue');assert.ok(Number.isFinite(client.lastLatencyMs)&&client.lastLatencyMs>=0);assert.equal(calls,1);}finally{client.stop(false);}
});

test('highlight changes stage private revision-bound intent without submitting a pick',async()=>{
 const calls=[];
 const c=new QuickClient({pollMs:1e9,fetcher:async(path,opts)=>{
  calls.push({path,body:opts.body&&JSON.parse(opts.body)});
  return path.endsWith('join')?response({token:'seat',status:'matched',phase:'draft',revision:4,seat:0,turn:0,draftIntentSeq:7}):response({ok:true});
 }});
 try{
  await c.start('rogue');
  c.stageDraft({uid:'1-0',slot:0,passiveSlot:1});c.stageDraft(null);
  assert.deepEqual(calls.slice(1).map(x=>x.body),[{uid:'1-0',slot:0,passiveSlot:1,revision:4,seq:8},{clear:true,revision:4,seq:9}]);
  assert.ok(calls.slice(1).every(x=>x.path.endsWith('/stage')));
  assert.equal(c.revision,4);
 }finally{c.stop(false);}
});

test('queued chassis update uses authenticated ready endpoint and does not rejoin',async()=>{
 const calls=[],states=[];const c=new QuickClient({pollMs:1e9,onState:s=>states.push(s),fetcher:async(path,opts)=>{calls.push({path,opts});if(path.endsWith('join'))return response({token:'secret',status:'queued',type:'bruiser'});return response({status:'queued',ready:false,type:'rogue'});}});
 try{await c.start('bruiser');assert.equal(await c.setReady(false,'rogue'),true);assert.deepEqual(JSON.parse(calls.at(-1).opts.body),{ready:false,type:'rogue'});assert.equal(states.at(-1).type,'rogue');assert.equal(calls.filter(x=>x.path.endsWith('join')).length,1);}finally{c.stop(false);}
});
