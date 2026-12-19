import test from 'node:test';
import assert from 'node:assert/strict';
import {setTimeout as delay} from 'node:timers/promises';
import {EventEmitter} from 'node:events';
import {createQuickRoundPool,lockedRound} from '../server/quick-round-pool.js';
import {prepareQuickRound} from '../server/quick-round-worker.js';
import {createMatch,draftPool,autoDraft,beginCombat,completeCombat,applyCombatResult} from '../src/headless.js';
import {completedCombatLog} from '../src/engine/combat-log.js';
import {STEP,tick,rng,makeChassis} from '../src/simulation.js';
import {createQuickPlay,RULES} from '../server/quick-play.js';

const prepare=(pool,snapshot)=>new Promise((resolve,reject)=>pool.submit(snapshot,(error,result)=>error?reject(error):resolve(result)));
function fixture(seed=12345,full=false){
 const match=createMatch(undefined,seed);draftPool(match);autoDraft(match);
 if(full)for(const p of match.players)while(p.squad.length<3)p.squad.push(makeChassis(p.squad[0].type));
 return match;
}
function runSync(match){
 const battle=beginCombat(match,{roundLedger:true,combatLog:true});
 let done=null;for(let i=0;i<900;i++){done=tick(battle,STEP);battle.events.length=0;if(done!==null)break;}
 assert.notEqual(done,null);
 return {spawnSlots:match.lastSpawnSlots,result:completeCombat(match,battle),log:completedCombatLog(battle)};
}
test('worker prebatch preserves full result, log, slots and private next-draft RNG',async()=>{
 const pool=createQuickRoundPool();try{
  for(const seed of [12345,944]){
   const expected=fixture(seed,seed===944),actual=fixture(seed,seed===944);
   const snapshot=lockedRound(actual);assert.deepEqual(Object.keys(snapshot),['seed','round','phase','players','lastSpawnSlots']);
   const job=prepare(pool,snapshot),reference=runSync(expected),prepared=await job;
   assert.deepEqual(prepared,reference);assert.equal(actual.phase,'combat');assert.equal(actual.history.length,0);
   actual.lastSpawnSlots=prepared.spawnSlots;applyCombatResult(actual,prepared.result);
   const {random:a,...after}=actual,{random:b,...before}=expected;assert.deepEqual(after,before);assert.equal(a(),b());
   assert.throws(()=>applyCombatResult(actual,prepared.result),/already resolved/);
  }
 }finally{pool.close();}
});
function service(pool){
 let t=1000,n=0;const q=createQuickPlay({now:()=>t,makeSeed:()=>12345,makeDraftRandom:()=>rng(12345),makeToken:()=>String(++n),rules:{...RULES,abandonedMs:1e9},roundPool:pool});
 const seats=Array.from({length:4},()=>q.join('bruiser').token);
 for(const seat of seats){const s=q.get(seat);q.pick(seat,{revision:s.revision,skip:true});}
 return {q,seats,advance:ms=>{t+=ms;q.pump();}};
}
test('locked draft has one shared countdown, late round waits, result commits only after playback',()=>{
 let deliver;const pool={submit(snapshot,done){deliver=()=>done(null,prepareQuickRound(snapshot));return ()=>{};},close(){}};
 const {q,seats,advance}=service(pool);const seat=seats[0];let s=q.get(seat);
 assert.equal(s.phase,'preparing');assert.equal(s.turn,null);assert.equal(s.deadline-s.serverNow,3000);assert.equal(s.result,null);
 assert.throws(()=>q.pick(seat,{revision:s.revision,skip:true}),/Not your draft turn/);
 advance(5000);assert.equal(q.get(seat).phase,'preparing');deliver();s=q.get(seat);
 assert.equal(s.phase,'combat');assert.equal(s.startedAt-s.serverNow,1500);assert.equal(s.result,null);
 assert.equal(s.match.history.length,0);assert.equal(seats.every(id=>q.get(id).startedAt===s.startedAt),true);
 advance(s.deadline-s.serverNow-1);assert.equal(q.get(seat).phase,'combat');advance(1);
 s=q.get(seat);assert.equal(s.phase,'results');assert.equal(s.match.history.length,1);assert.equal(s.result.round,1);
});
test('early completion respects three-second minimum and abandoned rounds cancel',()=>{
 let work,cancelled=0;const pool={submit(snapshot,done){work=()=>done(null,prepareQuickRound(snapshot));return ()=>cancelled++;},close(){}};
 const {q,seats,advance}=service(pool);work();assert.equal(q.get(seats[0]).phase,'preparing');
 advance(1499);assert.equal(q.get(seats[0]).phase,'preparing');advance(1);
 assert.equal(q.get(seats[0]).startedAt,4000);
 const other=service(pool);for(const seat of other.seats)other.q.leave(seat);assert.equal(cancelled,1);work();assert.equal(other.q.counts().matches,0);
});
test('worker failure retries once then expires without recording a match',async()=>{
 let attempts=0;const pool={submit(_snapshot,done){attempts++;queueMicrotask(()=>done(Error('worker failed')));return ()=>{};},close(){}};
 const {q,seats}=service(pool);await delay(0);assert.equal(attempts,2);assert.equal(q.counts().matches,0);assert.throws(()=>q.get(seats[0]),/expired/);
});
class FakeWorker extends EventEmitter{
 unref(){}ref(){}postMessage(message){this.message=message;}terminate(){return Promise.resolve();}
}
test('pool bounds pending work, cancels queued work and recovers after worker exit',async()=>{
 const workers=[];const pool=createQuickRoundPool({maxJobs:2,makeWorker:()=>{const w=new FakeWorker();workers.push(w);return w;}});
 try{
  const running=prepare(pool,{});const runningCheck=assert.rejects(running,/exited/);let called=false;const cancel=pool.submit({},()=>called=true);
  assert.deepEqual(pool.counts(),{active:1,queued:1,workers:1});assert.throws(()=>pool.submit({},()=>{}),/full/);
  cancel();const queued=prepare(pool,{});workers[0].emit('exit',1);await runningCheck;
  workers[1].emit('message',{id:workers[1].message.id,prepared:{ok:true}});
  assert.deepEqual(await queued,{ok:true});assert.equal(called,false);assert.equal(pool.counts().active,0);
 }finally{pool.close();}
});
test('sixteen simultaneous rounds stay in one bounded worker and leave the main loop responsive',async()=>{
 const pool=createQuickRoundPool({maxJobs:16});let heartbeats=0;
 const heartbeat=setInterval(()=>heartbeats++,20);const start=performance.now();
 try{
  const jobs=Array.from({length:16},(_,i)=>prepare(pool,lockedRound(fixture(9000+i))));
  assert.deepEqual(pool.counts(),{active:1,queued:15,workers:1});
  const results=await Promise.all(jobs);
  assert.equal(results.length,16);assert.ok(heartbeats>0);assert.equal(pool.counts().active,0);
  console.log('16 simultaneous preparations: '+Math.round(performance.now()-start)+' ms, '+heartbeats+' main-loop heartbeats');
 }finally{clearInterval(heartbeat);pool.close();}
});
test('real pool integrates with the coordinator without committing a result before playback',async()=>{
 const pool=createQuickRoundPool();
 let done;const completed=new Promise(resolve=>done=resolve);
 const wrapped={submit(snapshot,callback){return pool.submit(snapshot,(error,prepared)=>{callback(error,prepared);done(error);});},close:()=>pool.close()};
 const asyncService=service(wrapped),syncService=service(null);
 try{
  const seat=asyncService.seats[0],syncSeat=syncService.seats[0];
  assert.equal(asyncService.q.get(seat).phase,'preparing');
  assert.equal(await completed,null);
  asyncService.advance(1500);
  const ready=asyncService.q.get(seat),original=syncService.q.get(syncSeat);
  assert.equal(ready.phase,'combat');assert.deepEqual(ready.match,original.match);assert.equal(ready.result,null);
  asyncService.advance(ready.deadline-ready.serverNow);syncService.advance(original.deadline-original.serverNow);
  assert.deepEqual(asyncService.q.get(seat).match,syncService.q.get(syncSeat).match);
  assert.deepEqual(asyncService.q.get(seat).result,syncService.q.get(syncSeat).result);
 }finally{asyncService.q.close();syncService.q.close();}
});
test('pool times out active and queued work without leaving occupied slots',async()=>{
 const pool=createQuickRoundPool({maxJobs:2,timeoutMs:25,makeWorker:()=>new FakeWorker()});
 try{
  const a=assert.rejects(prepare(pool,{}),/timed out/),b=assert.rejects(prepare(pool,{}),/timed out/);
  await Promise.all([a,b,delay(60)]);assert.equal(pool.counts().active,0);assert.equal(pool.counts().queued,0);
 }finally{pool.close();}
});
