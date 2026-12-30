import {starter} from './extraction-fixtures.js';
import {archetypeAt} from '../src/expedition/archetypes.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {Worker} from 'node:worker_threads';
import {generateWorld} from '../src/expedition/world.js';

test('worker settles occupied world once and rejoins the same client after rotation',{timeout:10000},async t=>{
 const module=new URL('../server/extraction-worker.js',import.meta.url);
 const worker=new Worker(`
  const {parentPort}=require('node:worker_threads');
  let now=129*5400000-1000;
  Date.now=()=>now;
  parentPort.on('message',m=>{if(m.rotate)now+=1000;});
  import(${JSON.stringify(module.href)}).then(()=>parentPort.postMessage({ready:true}));
 `,{eval:true});
 t.after(()=>worker.terminate());
 const awards=[];
 await new Promise((resolve,reject)=>{
  let phase=0;
  worker.on('error',reject);
  worker.on('message',m=>{
   try{
    if(m.ready)return worker.postMessage({key:'one',kind:'connect'});
    if(m.worldCheckpoint){awards.push(...m.effects.flatMap(e=>e.award?[e.award]:[]));return;}
    if(!m.text)return;
    const d=JSON.parse(m.text);
    assert.ok(!d.error,d.error);
    if(phase===0||phase===2){
     if(phase===2&&d.epoch===128)return;
     assert.equal(d.epoch,128+phase/2);
     assert.equal(d.count,0);
     const goal=generateWorld(d.seed,archetypeAt(d.epoch)).sites.find(s=>s.kind==='start').id;
     phase++;
     worker.postMessage({key:'one',kind:'command',deployment:starter(d.epoch),cmd:{action:'Join',epoch:d.epoch,goal}});
    }else if(d.active){
     assert.equal(d.count,1);
     if(phase===1){
      phase++;
      worker.postMessage({rotate:true,key:'one',kind:'connect'});
     }else{
      assert.equal(d.epoch,129);
      assert.deepEqual(awards.map(a=>a.result.reason),['rotation']);
      resolve();
     }
    }
   }catch(error){reject(error);}
  });
 });
});

test('last viewer can disconnect beyond former grace, resume the same run, and settle offline at rotation',{timeout:10000},async t=>{
 const module=new URL('../server/extraction-worker.js',import.meta.url);
 const worker=new Worker(`
  const {parentPort}=require('node:worker_threads');
  const realNow=Date.now,started=realNow();
  let offset=128*5400000+100000;
  Date.now=()=>offset+realNow()-started;
  // Change the clock after the message handler returns, so a normal
  // interval (with zero connected clients) must process the elapsed time.
  parentPort.on('message',m=>{
   if(m.jump)setTimeout(()=>{
    offset+=m.jump;
    setTimeout(()=>parentPort.postMessage({jumped:true}),200);
   },50);
  });
  import(${JSON.stringify(module.href)}).then(()=>parentPort.postMessage({ready:true}));
 `,{eval:true});
 t.after(()=>worker.terminate());
 const awards=[];
 worker.on('message',m=>{if(m.worldCheckpoint)awards.push(...m.effects.flatMap(e=>e.award?[e.award]:[]));});
 function wait(check,action){
  return new Promise((resolve,reject)=>{
   function clean(){worker.off('message',receive);worker.off('error',fail);}
   function fail(e){clean();reject(e);}
   function receive(m){
    try{if(check(m)){clean();resolve(m);}}
    catch(e){fail(e);}
   }
   worker.on('message',receive);worker.on('error',fail);action?.();
  });
 }
 const key='offline';
 const frame=(check,action)=>wait(m=>m.key===key&&m.text&&check(JSON.parse(m.text)),action).then(m=>JSON.parse(m.text));
 const post=m=>worker.postMessage({key,...m});
 await wait(m=>m.ready);
 const lobby=await frame(d=>!d.active,()=>post({kind:'connect'}));
 const goal=generateWorld(lobby.seed,archetypeAt(lobby.epoch)).sites.find(s=>s.kind==='start').id;
 const joined=await frame(d=>d.active,()=>post({kind:'command',deployment:starter(lobby.epoch),cmd:{action:'Join',epoch:lobby.epoch,goal}}));
 const held=await frame(d=>d.directive==='Hold',()=>post({kind:'command',cmd:{action:'Hold',epoch:lobby.epoch}}));
 post({kind:'disconnect'});
 await wait(m=>m.jumped,()=>post({jump:25000}));
 assert.equal(awards.length,0,'connection loss must not settle a run');
 const resumed=await frame(d=>d.active,()=>post({kind:'connect'}));
 assert.equal(resumed.runId,joined.runId);
 assert.equal(resumed.count,1);
 assert.equal(resumed.directive,'Hold');
 assert.ok(resumed.tick>held.tick,'simulation advanced with no connected viewers');
 assert.deepEqual(resumed.units.filter(u=>u.owner===0).map(u=>u.id),joined.units.filter(u=>u.owner===0).map(u=>u.id));
 post({kind:'disconnect'});
 await wait(m=>m.jumped,()=>post({jump:5400000}));
 assert.equal(awards.length,1);
 assert.equal(awards[0].result.runId,joined.runId);
 assert.equal(awards[0].result.reason,'rotation');
 const rotated=await frame(d=>d.epoch===lobby.epoch+1,()=>post({kind:'connect'}));
 assert.equal(rotated.count,0);
 assert.ok(!rotated.active);
 assert.equal(awards.length,1,'reconnect must not settle a run twice');
});
