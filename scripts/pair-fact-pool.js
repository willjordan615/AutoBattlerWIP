// Research-only read-through geometry cache. Immutable numerical publication
// once per tick; original math remains authoritative for every cache miss.
import {Worker} from 'node:worker_threads';
import {performance} from 'node:perf_hooks';
import {PROJECTILE_RADIUS} from '../src/engine/config.js?v=engine-360-r16';
import {installPairFactExperiment} from '../src/engine/pair-fact-experiment.js?v=engine-360-r16';
import {fillPairFacts} from './pair-fact-kernel.js';

export async function createPairFactPool(state,total=2,{audit=false,minimum=96}={}){
 if(![1,2,4].includes(total))throw RangeError('Expected 1, 2 or 4 total threads');
 const units=state.units.slice(),n=units.length;
 if(n>240)throw RangeError('Pair fact fixture supports up to 240 actors');
 const arena=state.arena,indices=new WeakMap(units.map((u,i)=>[u,i]));
 // Only cache sight for immutable, static obstacle geometry. Dynamic terrain,
 // arbitrary projectile padding and other arenas always use the original path.
 const obstacles=Object.isFrozen(arena)&&!arena.terrain?.length&&Array.isArray(arena.obstacles)&&Object.isFrozen(arena.obstacles)&&arena.obstacles.every(Object.isFrozen)?arena.obstacles:[];
 const pointsBuffer=new SharedArrayBuffer(n*3*8),points=new Float64Array(pointsBuffer);
 const distanceBuffer=new SharedArrayBuffer(n*n*8),distances=new Float64Array(distanceBuffer);
 const sightBuffer=new SharedArrayBuffer(n*n),sight=new Uint8Array(sightBuffer);
 const controlBuffer=new SharedArrayBuffer(total*2*4),control=new Int32Array(controlBuffer);
 const workers=[],usedDistance=audit?new Uint8Array(n*n):null,usedSight=audit?new Uint8Array(n*n):null;
 const counters={frames:0,publishedPairs:0,publishedSightPairs:0,distanceHits:0,sightHits:0,uniqueDistancePairs:0,uniqueSightPairs:0,stalePairs:0,packMs:0,computeMs:0,waitMs:0};
 let seq=0,failure=null,closed=false,remove=()=>{};
 function waitFor(slot,expected,limit=15000){
  const deadline=performance.now()+limit;
  for(;;){
   const value=Atomics.load(control,slot);
   if(value===expected)return;
   if(value===-expected||failure)throw failure||Error('Pair fact worker failed');
   const left=deadline-performance.now();
   if(left<=0)throw Error('Pair fact barrier timeout');
   Atomics.wait(control,slot,value,left);
  }
 }
 function pairIndex(a,b){
  const i=indices.get(a),j=indices.get(b);
  if(i===undefined||j===undefined)return -1;
  const p=i*3,q=j*3;
  if(!points[p+2]||!points[q+2]||a.x!==points[p]||a.y!==points[p+1]||b.x!==points[q]||b.y!==points[q+1]){
   counters.stalePairs++;return -1;
  }
  return i*n+j;
 }
 const view={
  distance(a,b){
   const k=pairIndex(a,b);if(k<0)return undefined;
   counters.distanceHits++;
   if(usedDistance&&!usedDistance[k]){
    const i=Math.floor(k/n),j=k%n;
    usedDistance[k]=usedDistance[j*n+i]=1;counters.uniqueDistancePairs++;
   }
   return distances[k];
  },
  clearLine(a,b,currentArena,pad){
   if(!obstacles.length||currentArena!==arena||(pad!==0&&pad!==PROJECTILE_RADIUS))return undefined;
   const k=pairIndex(a,b);if(k<0)return undefined;
   const bit=pad===0?1:2;
   counters.sightHits++;
   if(usedSight&&!(usedSight[k]&bit)){usedSight[k]|=bit;counters.uniqueSightPairs++;}
   return !!(sight[k]&bit);
  }
 };
 function prepare(live){
  if(closed||failure)throw failure||Error('Closed pair fact pool');
  if(live!==state||n<minimum||live.units.length!==n||live.arena!==arena)return null;
  const start=performance.now();let count=0;
  for(let i=0;i<n;i++){
   const u=live.units[i];if(u!==units[i])return null;
   const x=u.x,y=u.y,eligible=u.hp>0&&Number.isFinite(x)&&Number.isFinite(y);
   points[i*3]=x;points[i*3+1]=y;points[i*3+2]=Number(eligible);count+=Number(eligible);
  }
  if(count<minimum)return null;
  usedDistance?.fill(0);usedSight?.fill(0);
  counters.packMs+=performance.now()-start;
  counters.frames++;counters.publishedPairs+=count*(count+1)/2;
  if(obstacles.length)counters.publishedSightPairs+=2*count*count;
  const t=performance.now(),generation=++seq;
  Atomics.store(control,0,generation);Atomics.notify(control,0);
  fillPairFacts(points,distances,sight,obstacles,0,total);
  const wait=performance.now();
  for(let i=1;i<total;i++)waitFor(i,generation);
  counters.waitMs+=performance.now()-wait;counters.computeMs+=performance.now()-t;
  return view;
 }
 async function close(){
  if(closed)return;closed=true;remove();
  Atomics.store(control,0,-1);Atomics.notify(control,0);
  await Promise.all(workers.map(w=>w.terminate()));
 }
 try{
  for(let index=1;index<total;index++){
   const w=new Worker(new URL('./pair-fact-thread.js',import.meta.url),{workerData:{pointsBuffer,distanceBuffer,sightBuffer,obstacles,controlBuffer,index,total}});
   w.on('error',error=>{failure=error;});workers.push(w);
  }
  for(let i=1;i<total;i++)waitFor(total+i,1,30000);
  remove=installPairFactExperiment(state,{prepare});
  return {counters,close,prepare,view};
 }catch(error){await close();throw error;}
}
