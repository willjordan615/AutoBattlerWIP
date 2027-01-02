// 18H opt-in. The Extraction grid indexes walls, never the wheat over them.
// Keep every non-wall region and use the engine's exact intersection routine.
import {bakedObstacleCandidates} from './baked-obstacle-index.js?v=navmesh1';
import {terrainLayer} from './terrain.js?v=engine-360-r16';

const maps=new WeakMap();
export function enableIndexedLines(arena){
 const walls=arena.obstacles;
 if(!Object.isFrozen(arena)||!walls||!arena.routeGrid)return false;
 const extras={};
 for(const key of ['sight','projectiles','voluntary']){
  const all=terrainLayer(arena,key);
  if(!walls.every((wall,i)=>wall===all[i]))return false;
  extras[key]=all.slice(walls.length);
 }
 maps.set(arena,{extras,order:new Map(walls.map((wall,i)=>[wall,i]))});
 return true;
}

export function indexedShapes(arena,a,b,pad,key,ordered=false){
 const map=maps.get(arena);
 if(!map)return null;
 const nearby=bakedObstacleCandidates(arena,a,b,pad);
 if(!nearby)return null;
 // Projectile ties favor the last hit in terrain order. A wall that spans
 // several bins must only participate once.
 const walls=ordered&&nearby.length>1?
  [...new Set(nearby)].sort((x,y)=>map.order.get(x)-map.order.get(y)):nearby;
 const extra=map.extras[key];
 return extra.length?walls.concat(extra):walls;
}
