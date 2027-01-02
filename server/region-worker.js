import {parentPort,workerData} from 'node:worker_threads';
import {bakeObstacleIndex} from '../src/engine/baked-obstacle-index.js?v=navmesh1';
import {perceivedOpponents} from '../src/engine/exploration.js?v=engine-360-r16';
import {sealLandscape} from './extraction-terrain.js';

const {arena,signal,output,limit}=workerData;
sealLandscape(arena);
if(arena.routeGrid)bakeObstacleIndex(arena);
parentPort.on('message',({id,rows,time,range,teamwork})=>{
 for(const units of rows){
  units.forEach((u,k)=>{u.ordinal=k;});
  const exploration={awarenessDistance:range,canAttack:(u,e)=>u.allowed[e.ordinal]};
  const state={arena,units,time,terrainTeamwork:teamwork,exploration};
  for(const u of units){
   const offset=u.i*limit;
   output.fill(0,offset,offset+limit);
   for(const e of perceivedOpponents(state,u))output[offset+e.i]=1;
  }
 }
 Atomics.store(signal,0,id);
 Atomics.notify(signal,0);
});
parentPort.postMessage('ready');
