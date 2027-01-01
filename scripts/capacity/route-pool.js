import {Worker} from 'node:worker_threads';
import {once} from 'node:events';
import {radiusOf} from '../../src/engine/config.js';
import {withRouteLookup} from '../../src/engine/navigation.js?v=navmesh1';
import {regionPlanner} from './regions.js';

const point=({x,y})=>({x,y});
const same=(a,b)=>a.x===b.x&&a.y===b.y;

// Prior goals are hints, never a replay of the serial reference. Only request
// static paths likely to be needed on this tick. Live inputs must still match.
export function batches(state,groups,count,dt){
 const bins=Array.from({length:count},()=>[]);
 const actors=new Map(state.units.map(u=>[u.id,u]));
 for(const group of groups){
  const jobs=[];
  for(const id of group.actors){
   const u=actors.get(id),goal=state.exploration.goals?.[id];
   if(!goal||u.attack||u.cast||u.focus!=null||same(u,goal))continue;
   const plan=u.assistedRoute,nav=u.navigation;
   if(plan&&state.time+dt<plan.until&&same(plan.goal,goal)&&nav?.travelGoal&&same(nav.travelGoal,goal))continue;
   jobs.push({id,start:point(u),end:point(goal),radius:radiusOf(u)+3});
  }
  // Keep each candidate region on one worker, including a crowded post.
  const bin=bins.reduce((a,b)=>a.length<=b.length?a:b);
  bin.push(...jobs);
 }
 return bins;
}

export function routeLookup(world,tick,entries,metrics){
 const arena=world.arena;
 return (start,end,map,radius)=>{
  const row=entries.get(start.id);
  if(map!==arena||world.state.tick!==tick||!row||row.radius!==radius||
     !same(row.start,start)||!same(row.end,end))return undefined;
  metrics.hits++;
  if(row.path===null)return null;
  // Preserve the original endpoint object (e.g. its goal metadata).
  return row.path.map((p,i)=>i===row.path.length-1?end:point(p));
 };
}

export async function routePool(world,count){
 if(![1,2,4].includes(count))throw Error('Choose 1, 2 or 4 workers');
 const epoch=world.epoch,arena=world.arena,plan=regionPlanner(),workers=[];
 const metrics={jobs:0,hits:0,failures:0,batches:0};
 let broken=false,busy=false;
 const close=async()=>{broken=true;await Promise.all(workers.map(w=>w.terminate()));};
 try{
  await Promise.all(Array.from({length:count},async()=>{
   const w=new Worker(new URL('./route-worker.js',import.meta.url),{workerData:{epoch}});
   workers.push(w);
   w.on('error',()=>{broken=true;});
   w.on('exit',()=>{broken=true;});
   const [hello]=await once(w,'message',{signal:AbortSignal.timeout(15000)});
   if(!hello.ready||hello.epoch!==epoch)throw Error('Wrong map');
  }));
 }catch(error){await close();throw error;}

 async function step(dt,advance){
  if(busy)throw Error('Overlapping advances');
  if(broken||arena!==world.arena||epoch!==world.epoch){metrics.failures++;return advance();}
  busy=true;
  try{
   const state=world.state,tick=state.tick+1;
   const bins=batches(state,plan(state),count,dt),entries=new Map();
   try{
    await Promise.all(bins.map(async(jobs,i)=>{
     if(!jobs.length)return;
     metrics.jobs+=jobs.length;metrics.batches++;
     const w=workers[i];
     w.postMessage({tick,jobs});
     const [reply]=await once(w,'message',{signal:AbortSignal.timeout(5000)});
     if(reply.tick!==tick||reply.epoch!==epoch||reply.rows.length!==jobs.length)throw Error('Stale route batch');
     for(const [j,row] of reply.rows.entries()){
      if(row.id!==jobs[j].id)throw Error('Mismatched actor');
      entries.set(row.id,{...jobs[j],path:row.path});
     }
    }));
   }catch{
    broken=true;metrics.failures++;
    return advance();
   }
   if(world.state!==state||world.epoch!==epoch||world.arena!==arena||state.tick+1!==tick){
    metrics.failures++;return advance();
   }
   return withRouteLookup(routeLookup(world,tick,entries,metrics),advance);
  }finally{busy=false;}
 }
 return {step,close,metrics};
}
