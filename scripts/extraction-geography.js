// Offline matched-seed check. Five simultaneous walkers take shortest cardinal
// routes to the exit. Count proximity episodes before arrival, not combat.
import assert from 'node:assert/strict';
import {generateWorld,W,H,col,row,open} from '../src/expedition/world.js';
import {rotation} from '../src/expedition/archetypes.js';
import {pack} from '../src/expedition/loot.js';

function audit(w){
 const starts=w.sites.filter(s=>s.kind==='start'),gate=w.sites.find(s=>s.kind==='exit').id;
 const bag=pack(w),all=[...w.sites,...w.cottages,...w.stashes];
 assert.equal(starts.length,5);
 assert.equal(new Set(all.map(s=>s.id)).size,all.length);
 assert.equal(new Set(bag.cycle.map(s=>s.id)).size,9);
 assert.equal(bag.caches.size,17);
 const next=new Int32Array(W*H).fill(-1),queue=[gate];
 next[gate]=gate;
 for(const i of queue)for(const j of [i-W,i+W,i-1,i+1]){
  if(open(w,j)&&Math.abs(col(i)-col(j))<=1&&next[j]<0){next[j]=i;queue.push(j);}
 }
 const legal=id=>assert(open(w,id)&&next[id]>=0,'access '+id);
 for(const s of all){legal(s.id);assert(!w.water.has(s.id),'wet site');}
 for(const id of bag.caches.keys())legal(id);
 for(const f of w.fields)for(const p of f.patches)legal(p.id);
 const roads=new Set(w.roads.flatMap(r=>r.ids));
 for(const r of w.rooms){
  assert(w.blocked.has(r.plan.lot)&&!w.water.has(r.plan.lot));
  assert(r.plan.doors.length);
  for(const d of r.plan.doors){legal(d.id);assert(roads.has(d.id),'door road');}
 }
 for(const y of w.bridges)for(let dx=-1;dx<=2;dx++)legal(y*W+w.river[y]+dx);
 const paths=starts.map(s=>{
  const path=[];
  for(let i=s.id;i!==gate;i=next[i])path.push(i);
  return path;
 });
 let contacts=0,steps=0;
 for(const [i,a] of paths.entries()){
  steps+=a.length;
  for(const b of paths.slice(i+1)){
   let near=false;
   for(let t=0;t<Math.min(a.length,b.length);t++){
    const close=Math.hypot(col(a[t])-col(b[t]),row(a[t])-row(b[t]))<=2;
    if(close&&!near)contacts++;
    near=close;
   }
  }
 }
 return [steps*400/48/5,w.bridges.size,contacts,w.blocked.size];
}
for(const name of rotation){
 const sums=[0,0,0,0,0];
 let errors=0;
 for(let i=0;i<500;i++){
  const seed=Math.imul(i,0x9e3779b1)>>>0;
  try{
   const begin=performance.now(),w=generateWorld(seed,name),ms=performance.now()-begin;
   assert.equal(w.archetype,name);
   [...audit(w),ms].forEach((v,j)=>sums[j]+=v);
  }catch(e){if(errors++<3)console.error(name,seed,e.message,e.stack.split('\n')[1]);}
 }
 console.log(name,errors,'failures. seconds, bridges, contacts, blockers, ms',sums.map(x=>(x/(500-errors)).toFixed(2)));
 if(errors)process.exitCode=1;
}
