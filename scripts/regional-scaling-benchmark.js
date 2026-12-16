// Whole-world benchmark: explicit population vs genuinely advancing actors.
import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {createScaleSession,ACTOR_STRIDE} from '../src/engine/scaling-session.js?v=engine-360-r16';
for(const [count,layout] of [[120,'distributed'],[240,'distributed'],[1000,'frontier'],[1000,'distributed']]){
 const session=createScaleSession({count,seed:17,layout,workload:'local'}),initial=session.snapshot(),samples=[];
 session.advance(2);
 for(let i=0;i<10;i++){const start=performance.now(),r=session.advance(1);samples.push(performance.now()-start);assert.equal(r.completed,1);}
 const end=session.snapshot();assert.equal(end.actors.length/ACTOR_STRIDE,count);assert.equal(end.tick,12);
 assert.ok(end.actors.every(Number.isFinite));
 if(layout==='frontier')assert.ok(end.dormantActors>900);
 else assert.equal(end.dormantActors,0);
 const sorted=samples.slice().sort((a,b)=>a-b),mean=samples.reduce((s,x)=>s+x,0)/samples.length;
 console.log('REGIONAL_SCALE '+JSON.stringify({count,layout,activeRegions:end.activeRegions,initialActive:initial.activeActors,activeActors:end.activeActors,dormantActors:end.dormantActors,width:end.width,height:end.height,meanMs:mean,p95Ms:sorted[Math.ceil(sorted.length*.95)-1],ticks:12,samples:10}));
}
