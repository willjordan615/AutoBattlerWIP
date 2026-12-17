// Compare baseline, serial batched policy and threaded batched policy in
// independent seeded full simulations. The new policy intentionally need not
// match the baseline, but serial and parallel implementations must match exactly.
import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {availableParallelism} from 'node:os';
import {makeScalingState,fingerprint} from './scalability-benchmark.js';
import {tick} from '../src/engine/loop.js?v=engine-360-r16';
import {STEP,ARENAS} from '../src/engine/config.js?v=engine-360-r16';
import {createBatchedMovementPool} from './batched-movement-pool.js';

function timing(values){
 const sorted=values.slice().sort((a,b)=>a-b);
 return {meanMs:values.reduce((s,v)=>s+v,0)/values.length,p95Ms:sorted[Math.ceil(sorted.length*.95)-1],samples:values.length};
}
function check(a,b){
 assert.equal(fingerprint(a),fingerprint(b),'Same-policy fingerprint');
 for(const key of ['units','projectiles','zones','events','visualEvents','damageDealt','eliminations','workloadCounts','decisionCadenceCounts','movementCadenceCounts'])assert.deepEqual(a[key],b[key],key);
}
function summary(state){
 return {alive:state.units.filter(u=>u.hp>0).length,
  hp:state.units.reduce((s,u)=>s+Math.max(0,u.hp),0),
  damage:state.units.reduce((s,u)=>s+(u.combatStats?.damage||0),0),
  damageTaken:state.units.reduce((s,u)=>s+(u.combatStats?.damageTaken||0),0),
  hits:state.units.reduce((s,u)=>s+(u.combatStats?.hits||0),0),
  attacks:state.units.reduce((s,u)=>s+(u.combatStats?.attacks||0),0),
  teams:state.players.map((_,owner)=>{
   const rows=state.units.filter(u=>u.owner===owner);
   return {owner,alive:rows.filter(u=>u.hp>0).length,hp:rows.reduce((s,u)=>s+Math.max(0,u.hp),0),damage:rows.reduce((s,u)=>s+(u.combatStats?.damage||0),0)};
  }),fingerprint:fingerprint(state)};
}
async function compare(count,seed,arenaIndex){
 const arms=[0,1,2,4].map(threads=>{
  const state=makeScalingState(count,seed);state.arena=ARENAS[arenaIndex];
  return {threads,state,pool:null,timings:[],startMs:0};
 });
 let disagreement=0,observed=0,positionError=0;
 try{
  for(const arm of arms.slice(1)){
   const t=performance.now();arm.pool=await createBatchedMovementPool(arm.state,arm.threads);arm.startMs=performance.now()-t;
  }
  const warmup=10,samples=count===12?30:90;
  for(let frame=0;frame<warmup+samples;frame++){
   for(let j=0;j<arms.length;j++){
    const arm=arms[(j+frame)%arms.length],t=performance.now();
    const ended=tick(arm.state,STEP),elapsed=performance.now()-t;
    assert.equal(ended,null,'Unexpected terminal encounter');
    if(frame>=warmup)arm.timings.push(elapsed);
    for(const u of arm.state.units)assert.ok(Number.isFinite(u.x)&&Number.isFinite(u.y)&&Number.isFinite(u.hp),'Non-finite state');
   }
   check(arms[1].state,arms[2].state);check(arms[1].state,arms[3].state);
   if(count<96)check(arms[0].state,arms[1].state);
   if(frame>=warmup){
    const a=arms[0].state.units,b=arms[1].state.units;
    for(let i=0;i<a.length;i++){
     if(a[i].hp<=0||b[i].hp<=0)continue;
     observed++;positionError+=Math.hypot(a[i].x-b[i].x,a[i].y-b[i].y);
     if(a[i].focus!==b[i].focus||a[i].moveDecision?.x!==b[i].moveDecision?.x||a[i].moveDecision?.y!==b[i].moveDecision?.y)disagreement++;
    }
   }
  }
  for(const arm of arms){
   const result={count,seed,arena:ARENAS[arenaIndex].name,threads:arm.threads,startupMs:arm.startMs,...timing(arm.timings),...summary(arm.state),...arm.pool?.counters,
    movementCandidates:arm.state.workloadCounts?.movementCandidates??0,movementSweeps:arm.state.workloadCounts?.movementSweeps??0};
   console.log('BATCHED_MOVEMENT '+JSON.stringify(result));
  }
  assert.ok(count<96||arms[1].pool.counters.accepted>0,'No batched proposals accepted');
  for(const key of ['frames','planned','used','accepted','holdFallbacks','guardFallbacks','liveScoresSaved']){
   assert.deepEqual(arms[1].pool.counters[key],arms[2].pool.counters[key],key);
   assert.deepEqual(arms[1].pool.counters[key],arms[3].pool.counters[key],key);
  }
  console.log('BATCHED_PARITY '+JSON.stringify({count,seed,arena:ARENAS[arenaIndex].name,samePolicyExact:true,baselineExact:fingerprint(arms[0].state)===fingerprint(arms[1].state),disagreement,observed,meanPositionDelta:positionError/Math.max(1,observed)}));
 }finally{await Promise.all(arms.map(a=>a.pool?.close()));}
}
console.log('BATCHED_HOST '+JSON.stringify({availableParallelism:availableParallelism(),node:process.version}));
for(const count of [12,120,240])for(const seed of [17,71])await compare(count,seed,seed===17?0:1);
