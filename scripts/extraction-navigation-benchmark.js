// Offline matched controls: same routes, geometry, orders, fixed tick count.
// No production traffic, rate adaptation, or claims of real-time capacity.
import assert from 'node:assert/strict';
import {createWorld,join,advance} from '../server/extraction-world.js';
import {command} from '../server/extraction-party.js';
import {generateWorld,randomStream} from '../src/expedition/world.js';
import {landscape,deploy} from '../src/expedition/travel.js';
import {gridRoute} from '../src/engine/grid-route.js';
import {physicalLineClear,navigationPath} from '../src/engine/navigation.js';
const round=v=>+v.toFixed(2);
const median=a=>a.slice().sort((x,y)=>x-y)[Math.floor(a.length/2)];
const w=generateWorld(56789,'Blackwood'),rand=randomStream(2),dest=w.sites.map(s=>deploy(s.id));
const cells=Array.from(landscape(w).routeGrid.cells.keys()).filter(i=>w.blocked.has(i)===false&&!w.water.has(i));
const pairs=Array.from({length:600},(_,i)=>[deploy(cells[Math.floor(rand()*cells.length)]),dest[i%dest.length]]);
const a=[],b=[];for(let k=0;k<5;k++)for(const baked of k%2?[true,false]:[false,true]){
 const t=performance.now(),arena=landscape(w,{baked}),build=performance.now()-t;
 const run=fn=>{const start=performance.now();let n=0;for(const [p,q] of pairs)if(fn(p,q))n++;return {ms:performance.now()-start,n};};
 const raw=run((p,q)=>gridRoute(arena.routeGrid,p,q,()=>true));
 const exact=run((p,q)=>navigationPath(p,q,arena,21));
 const clear=run((p,q)=>physicalLineClear(p,{x:p.x+(q.x-p.x)*.02,y:p.y+(q.y-p.y)*.02},arena,21,true));
 (baked?b:a).push({build,raw:raw.ms,exact:exact.ms,clear:clear.ms,rawCount:raw.n,exactCount:exact.n,clearCount:clear.n});
}
const summary=rows=>Object.fromEntries(Object.keys(rows[0]).map(k=>[k,round(median(rows.map(r=>r[k])))]));
console.log(JSON.stringify({kind:'routes',requests:pairs.length,reference:summary(a),baked:summary(b)}));
function sample(count,dense,bakedNavigation){
 const r=createWorld(128,0,{bakedNavigation}),posts=r.world.sites.filter(s=>s.kind==='start'),gate=r.world.sites.find(s=>s.kind==='exit').id;
 for(let i=0;i<count;i++){
  const p=join(r,String(i),{goal:posts[dense?0:i%posts.length].id});
  command(p,{action:'Rally',goal:gate});
 }
 r.lastSecond=0;
 const start=performance.now(),cpu=process.cpuUsage();
 for(let i=0;i<120;i++)advance(r,0);
 const used=process.cpuUsage(cpu),ms=performance.now()-start;
 return {ms,cpu:(used.user+used.system)/1000,units:r.state.units};
}
sample(5,false,true);sample(5,false,false);
for(const count of [5,10,20])for(const dense of [false,true]){
 const reference=[],baked=[];
 for(let repetition=0;repetition<3;repetition++){
  const order=repetition%2?[true,false]:[false,true],results={};
  for(const option of order)results[option]=sample(count,dense,option);
  assert.deepEqual(results.true.units,results.false.units);
  reference.push(results.false.ms/120);baked.push(results.true.ms/120);
 }
 console.log(JSON.stringify({kind:'simulation',squads:count,dense,ticks:120,repetitions:3,referenceMsPerTick:round(median(reference)),bakedMsPerTick:round(median(baked)),exactFinalState:true}));
}
