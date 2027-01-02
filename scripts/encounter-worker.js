import {parentPort,workerData,isMainThread} from 'node:worker_threads';
import {tick} from '../src/simulation.js?v=engine-360-r16';
import {rules} from '../server/extraction-diplomacy.js';
import {mayPursue} from '../server/extraction-leash.js';
import {sealLandscape} from '../server/extraction-terrain.js';
import {bakeObstacleIndex} from '../src/engine/baked-obstacle-index.js?v=navmesh1';
import {bakeGridNavigation} from '../src/engine/baked-grid-navigation.js?v=engine-360-r16';

export function simulate({state,parties,dt},arena){
 state.arena=arena;
 state.random=()=>{throw Error('shared RNG required');};
 for(const p of parties.values())p.state=state;
 Object.assign(state.exploration,rules(parties),{mayPursue});
 // Keep launch order even when a projectile expires in its first tick.
 const launches=[],impacts=[];
 // Attribute impact cues to their original projectile for global noise order.
 const initial=state.projectiles;
 Object.defineProperty(initial,Symbol.iterator,{value:function*(){
  for(let i=0;i<this.length;i++){
   const first=state.visualEvents.length,shot=this[i];
   yield shot;
   for(let j=first;j<state.visualEvents.length;j++)
    if(state.visualEvents[j].kind==='impact')impacts.push({id:shot.id,event:state.visualEvents[j]});
  }
 }});
 Object.defineProperty(state.projectiles,'push',{configurable:true,value(...shots){
  launches.push(...shots.map(s=>({id:s.id,sourceId:s.source.id})));
  return Array.prototype.push.apply(this,shots);
 }});
 tick(state,dt);
 delete state.projectiles.push;
 const {units,projectiles,visualEvents,nextAttackId,nextProjectileId,damageDealt}=state;
 return {units,projectiles,visualEvents,nextAttackId,nextProjectileId,damageDealt,launches,impacts,
  alerts:new Map([...parties].map(([id,p])=>[id,p.alerts]))};
}

if(!isMainThread&&workerData?.encounter){
 const {arena,port,signal}=workerData;
 sealLandscape(arena);
 if(arena.routeGrid)bakeGridNavigation(arena.routeGrid);
 bakeObstacleIndex(arena);
 parentPort.on('message',({job,id})=>{
  try{port.postMessage({id,result:simulate(job,arena)});}
  catch(e){port.postMessage({id,error:String(e)});}
  Atomics.store(signal,0,id);Atomics.notify(signal,0);
 });
 parentPort.postMessage('ready');
}
