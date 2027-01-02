import {Worker} from 'node:worker_threads';
import {once} from 'node:events';
import {terrainLayer} from '../../src/engine/terrain.js?v=engine-360-r16';
import {withWallJob} from '../../src/engine/projectiles.js?v=engine-360-r16';
import {outdoorSites} from '../../src/expedition/story-sites.js';
import {snapshot} from '../../server/extraction-stream.js';

const point=({x,y,hp})=>({x,y,hp});
const receive=async worker=>(await once(worker,'message',{signal:AbortSignal.timeout(5000)}))[0];

// One-shot result buffers. A late response can never modify a later tick.
// Only unchanged first segments can consume a result. Never wait for it.
export function wallLookup(arena,projectiles,dt,send,metrics){
 const slots=new Map(),shots=[];
 for(const shot of projectiles.slice(0,256)){
  const travel=Math.min(shot.speed*dt,shot.remaining),{x,y,vx,vy,radius}=shot;
  if(!(travel>1e-7))continue;
  slots.set(shot,shots.length);
  shots.push({from:{x,y},to:{x:x+vx*travel,y:y+vy*travel},radius});
 }
 if(!shots.length)return;
 const result=new Int32Array(new SharedArrayBuffer(4*(1+shots.length)));
 send({shots,result});
 metrics.submitted+=shots.length;
 return (map,shot,from,to)=>{
  const i=slots.get(shot),row=shots[i];
  if(map!==arena||!row||!Atomics.load(result,0)||row.radius!==shot.radius||
     row.from.x!==from.x||row.from.y!==from.y||row.to.x!==to.x||row.to.y!==to.y)return;
  const index=result[i+1],wall=terrainLayer(arena,'projectiles')[index];
  if(index!==-1&&!wall)return;
  metrics.used++;
  return index===-1?[]:[wall];
 };
}

export async function fieldPool(world,indexed=false){
 const {arena,state,epoch}=world;
 const worker=new Worker(new URL('./field-worker.js',import.meta.url),{workerData:{arena,indexed}});
 const metrics={submitted:0,used:0,views:0};
 let failure;
 worker.on('error',e=>{failure=e;});
 try{
  if(await receive(worker)!=='ready')throw Error('Unexpected worker startup');
 }catch(e){await worker.terminate();throw e;}
 function check(){
  if(failure)throw failure;
  if(world.state!==state||world.epoch!==epoch||state.arena!==arena)throw Error('World changed during benchmark');
 }
 return {metrics,close:()=>worker.terminate(),
  advance(dt,step){
   check();
   const lookup=wallLookup(arena,state.projectiles,dt,data=>worker.postMessage(data),metrics);
   return lookup?withWallJob(state,lookup,step):step();
  },
  async frames(parties,events,dead,inventory){
   check();
   // No world mutation or next tick until this batch is fully serialized.
   // Compute visibility for the second half while encoding the first half.
   const split=Math.ceil(parties.length/2),tail=parties.slice(split);
   const encode=(p,view)=>JSON.stringify(snapshot(world,p,events,dead,inventory,view));
   if(!tail.length)return parties.map(p=>encode(p));
   const pending=receive(worker);
   worker.postMessage({teams:tail.map(p=>p.team.map(point)),units:state.units.map(point),
    stashes:outdoorSites(world.world).map(s=>point(world.stock.caches.get(s.id).center))});
   const result=parties.slice(0,split).map(p=>encode(p));
   const views=await pending;
   check();
   if(views.length!==tail.length)throw Error('Missing visibility rows');
   metrics.views+=views.length;
   return result.concat(tail.map((p,i)=>encode(p,views[i])));
  }
 };
}
