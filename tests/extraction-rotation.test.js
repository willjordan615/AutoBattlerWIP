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
    if(m.award){awards.push(m.award);return;}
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
