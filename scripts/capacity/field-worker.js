import {parentPort,workerData} from 'node:worker_threads';
import {sealLandscape} from '../../server/extraction-terrain.js';
import {spotted} from '../../src/expedition/cover.js';
import {terrainLayer} from '../../src/engine/terrain.js?v=engine-360-r16';
import {segmentBoxHit} from '../../src/engine/geometry.js?v=engine-360-r16';
import {bakeObstacleIndex} from '../../src/engine/baked-obstacle-index.js?v=navmesh1';
import {enableIndexedLines,indexedShapes} from '../../src/engine/indexed-lines.js?v=engine-360-r16';

const arena=sealLandscape(workerData.arena);
if(workerData.indexed){bakeObstacleIndex(arena);enableIndexedLines(arena);}
const walls=terrainLayer(arena,'projectiles'),order=new Map(walls.map((o,i)=>[o,i]));
parentPort.on('message',({shots,result,teams,units,stashes})=>{
 if(shots){
  for(const [i,{from,to,radius}] of shots.entries()){
   let first=Infinity,index=-1;
   for(const o of indexedShapes(arena,from,to,radius,'projectiles',true)??walls){
    const t=segmentBoxHit(from,to,o,radius);
    if(t!==null&&(t<first-1e-8||Math.abs(t-first)<=1e-8)){first=t;index=order.get(o);}
   }
   result[i+1]=index;
  }
  Atomics.store(result,0,1);
  Atomics.notify(result,0);
 }else{
  parentPort.postMessage(teams.map(team=>({
   units:units.map(u=>spotted(arena,team,u)),
   stashes:stashes.map(s=>spotted(arena,team,s))
  })));
 }
});
parentPort.postMessage('ready');
