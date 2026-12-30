import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorld,join,advance} from '../server/extraction-world.js';
import {captureWorld,restoreWorld} from '../server/extraction-checkpoint.js';
import {extractionRate} from '../server/extraction-rate.js';
import {snapshot} from '../server/extraction-stream.js';
import {command} from '../server/extraction-party.js';
import {stockCheckpoint} from '../server/extraction-stock.js';
import {openHistory} from '../server/history.js';
import {takeCargo} from '../src/expedition/cargo.js';

function setup(){
 const world=createWorld(128,100),goal=world.world.sites.find(s=>s.kind==='start').id;
 const party=join(world,'one',{goal,types:['bruiser','ranged']});
 return {world,party,goal};
}
test('checkpoint restores shared graph, RNG, loot, diplomacy, rivals and exact continuation',()=>{
 const {world:r,party:p}=setup();
 const goal=r.world.sites.filter(s=>s.kind==='start')[1].id;
 command(p,{action:'Rally',goal},100);
 for(let i=0;i<450;i++)advance(r,100+i/30);
 const unit=p.team[0];
 takeCargo(p.bag,p,unit,[{name:'Coin',kind:'relic',value:25}],unit);
 const cache=r.stock.caches.values().next().value;
 cache.items=[];cache.refillAt=600;
 p.bag.jobs=[cache];p.bag.sweepToken={};cache.workerToken=p.bag.sweepToken;
 p.bag.patient=unit;p.bag.until=r.state.time+8;
 const rate=extractionRate();rate.quanta=450;
 const data=captureWorld(r,rate,'boot',42),saved=restoreWorld(data),q=saved.run,restored=q.parties.get('one');
 assert.equal(saved.boot,'boot');assert.equal(saved.eventSeq,42);assert.deepEqual(saved.rate,rate);
 assert.equal(restored.state.time,r.state.time);assert.equal(restored.state.arena,q.arena);
 assert.equal(restored.team[0],q.state.units.find(u=>u.id===unit.id));
 assert.equal(restored.bag.patient,restored.team[0]);
 assert.equal(restored.bag.caches,q.stock.caches);assert.equal(restored.bag.jobs[0],q.stock.caches.values().next().value);
 assert.equal(restored.bag.jobs[0].workerToken,restored.bag.sweepToken);
 assert.equal(restored.roster,q.roster);assert.equal(q.roster.get(restored.runId),restored);
 assert.ok([...q.parties].some(([k,p])=>p.rival&&p.rival.key===k),'rival identity restored');
 assert.deepEqual(snapshot(q,restored),snapshot(r,p));
 assert.equal(q.random.checkpoint(),r.random.checkpoint());
 assert.equal(q.state.random.checkpoint(),r.state.random.checkpoint());
 assert.equal(q.factory.live.spawnRandom.checkpoint(),r.factory.live.spawnRandom.checkpoint());
 for(let i=450;i<510;i++){const clock=100+i/30;advance(r,clock);advance(q,clock);}
 assert.deepEqual(snapshot(q,restored),snapshot(r,p));
 assert.equal(q.random.checkpoint(),r.random.checkpoint());
 assert.equal(q.state.random.checkpoint(),r.state.random.checkpoint());
 assert.equal(q.factory.live.spawnRandom.checkpoint(),r.factory.live.spawnRandom.checkpoint());
});
test('world, entry and cumulative Crown receipts commit together or all roll back',()=>{
 const h=openHistory();try{
  h.accounts.ensureDevice({id:'one',name:'Test'});
  const {world:r,party:p}=setup(),rate=extractionRate(),save=h.extractionCheckpoint;
  const pending=h.extractionEntries.reserve('one',r.epoch,'starter',{pending:true});assert.ok(pending);
  const bytes=captureWorld(r,rate,'boot');
  const award={receipt:'boot/'+p.runId,secured:25,result:null};
  save.save(bytes,stockCheckpoint(r),[{key:'one',accepted:pending.ticket,clear:true},{key:'one',award}]);
  assert.equal(h.extractionBank.read('one').total,25);
  h.extractionEntries.releasePending();assert.equal(h.extractionEntries.list('one',r.epoch)[0].used,true);
  const initial=save.read();
  r.clock+=1;
  const newer=captureWorld(r,rate,'boot');
  assert.throws(()=>save.save(newer,stockCheckpoint(r),[{key:'one',award:{...award,secured:50}},{key:'one',award:{...award,secured:-1}}]));
  assert.deepEqual(save.read(),initial);assert.equal(h.extractionBank.read('one').total,25);
  save.save(newer,stockCheckpoint(r),[{key:'one',award:{...award,secured:50}}]);
  save.save(newer,stockCheckpoint(r),[{key:'one',award:{...award,secured:50}}]);
  assert.equal(h.extractionBank.read('one').total,50);
  const next=h.extractionEntries.reserve('one',r.epoch+1,'starter',{pending:true});assert.ok(next);
  h.extractionEntries.releasePending();assert.equal(h.extractionEntries.list('one',r.epoch+1)[0].used,false);
 }finally{h.close();}
});

test('restored offline gate countdown settles once, and expired worlds settle at rotation',{timeout:10000},async t=>{
 const {Worker}=await import('node:worker_threads');
 const {exitSeconds}=await import('../server/extraction-exit.js');
 const path=new URL('../server/extraction-worker.js',import.meta.url).href;
 const {world:r,party:p}=setup(),u=p.team[0];
 // Only one living carrier, already through most of the gate channel.
 r.state.units=[u];p.team=[u];p.risk.initial=1;
 takeCargo(p.bag,p,u,[{name:'Relic',kind:'relic',value:150,weight:1}],u);
 command(p,{action:'Extract'},null);
 Object.assign(u,p.state.exploration.goals[u.id]);
 p.risk.channels.set(u.id,{id:u.id,start:r.state.time-exitSeconds,progress:exitSeconds});
 const bytes=captureWorld(r,extractionRate(),'stable');
 function spawnAt(world,clock){
  const worker=new Worker(`
   const {workerData}=require('node:worker_threads');
   const real=Date.now,start=real();Date.now=()=>workerData.now+real()-start;
   import(${JSON.stringify(path)});
  `,{eval:true,workerData:{world,now:clock}});
  t.after(()=>worker.terminate());return worker;
 }
 function settle(worker){
  return new Promise((resolve,reject)=>{
   worker.on('error',reject);worker.on('message',m=>{
    const award=m.effects?.find(e=>e.award)?.award;
    if(award)resolve({award,bytes:m.worldCheckpoint});
   });
  });
 }
 const settled=await settle(spawnAt(bytes,r.epoch*5400000+100000));
 assert.equal(settled.award.receipt,'stable/'+p.runId);
 assert.equal(settled.award.secured,150);assert.equal(settled.award.result.reason,'extracted');
 const recovered=restoreWorld(settled.bytes).run.parties.get('one');
 assert.equal(recovered.done,'extracted');assert.equal(recovered.published,recovered.risk.revision);
 const rotated=await settle(spawnAt(bytes,(r.epoch+1)*5400000+1000));
 assert.equal(rotated.award.receipt,'stable/'+p.runId);assert.equal(rotated.award.result.reason,'rotation');
 assert.equal(rotated.award.secured,0);assert.equal(restoreWorld(rotated.bytes).run.epoch,r.epoch+1);
});
