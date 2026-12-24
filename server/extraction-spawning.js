// Authoritative placement only. Never spawn inside any living player's sight.
import {distance} from '../src/simulation.js';
import {physicalLineClear} from '../src/engine/navigation.js';
import {terrainContains} from '../src/engine/terrain.js';
import {visible,sightRadius,contactRadius} from '../src/expedition/cover.js';
import {W,open} from '../src/expedition/world.js';
import {deploy} from '../src/expedition/travel.js';
import {heatAt} from '../src/expedition/heat.js';

export const clearance=100,roomQuiet=75;
const tile=400,body=22;
export const offset=(p,a,d)=>({x:p.x+Math.cos(a)*d,y:p.y+Math.sin(a)*d});
export const walkable=(p,arena)=>p.x>=42&&p.y>=42&&p.x<=arena.bounds.right-42&&p.y<=arena.bounds.bottom-42&&physicalLineClear(p,p,arena,body);
const lot=p=>Math.floor(p.x/tile)+W*Math.floor(p.y/tile);
export function roomLots(world){
 return new Map(world.rooms.map(room=>[room.id-W,{room,center:deploy(room.id-W),exits:room.plan.doors.map(d=>deploy(d.id))}]));
}
export function markVisited(run,heroes){
 for(const [id,r] of run.roomLots){
  if(heroes.some(h=>distance(h,r.center)<510))run.roomVisited.set(id,run.clock);
  else if(run.clock-(run.roomVisited.get(id)??-Infinity)>roomQuiet)run.roomVisited.delete(id);
 }
}
// Geometry for an actual open doorway, rather than assuming a building tile
// is walkable. Only accept points with a clear path to the outside waypoint.
function roomExit(pos,r,arena){
 return (r.exits??[r.exit]).find(exit=>walkable(exit,arena)&&physicalLineClear(pos,exit,arena,body))??null;
}
export function classifySpawn(run,p,heroes,occupied=[]){
 const {arena,world}=run;
 const id=lot(p),building=run.roomLots.get(id);
 if(p.x<42||p.y<42||p.x>arena.bounds.right-42||p.y>arena.bounds.bottom-42||
    !building&&!open(world,id)||occupied.some(u=>distance(u,p)<58))return null;
 // Even hidden spawns need a safety buffer and no player may see them.
 let outside=true,behind=true;
 for(const h of heroes){
  const d=distance(h,p);
  if(d<contactRadius+60)return null;
  if(d>=sightRadius+clearance)continue;
  outside=false;
  if(visible(arena,h,p))return null;
  if(physicalLineClear(h,p,arena,0))behind=false;
 }
 if(!walkable(p,arena))return null;
 if(building){
  if(run.clock-(run.roomVisited.get(id)??-Infinity)<roomQuiet||heroes.some(h=>distance(h,building.center)<510))return null;
  const exit=roomExit(p,building,arena);
  return exit?{tier:3,exit}:null;
 }
 // Require at least one immediately navigable escape direction. Strategic
 // map generation already connects open tiles; this rejects pinched edges.
 if(![0,Math.PI/2,Math.PI,Math.PI*1.5].some(a=>{
  const q=offset(p,a,70);return walkable(q,arena)&&physicalLineClear(p,q,arena,body);
 }))return null;
 if(outside)return {tier:0};
 if(behind)return {tier:1};
 const wheat=arena.terrain.some(t=>t.tags?.includes('obscure')&&terrainContains(p,t));
 return wheat?{tier:2}:null;
}
// Rank a bounded set of candidate centers, then stop at the first complete
// safe formation in the preferred tier. Never retry every idea after success.
export function findPack(run,anchor,count,heroes,zombies,hot){
 const {random}=run;
 let best=[];
 function offer(center,a,maxTier){
  const points=[];
  for(let i=0;i<count;i++){
   const p=offset(center,a+Math.PI/2,62*(i-(count-1)/2));
   const safe=classifySpawn(run,p,heroes,[...zombies,...points]);
   if(safe&&safe.tier<=maxTier)points.push({...p,...safe});
  }
  const tier=p=>Math.max(...p.map(q=>q.tier));
  if(points.length&&(!best.length||tier(points)<tier(best)||tier(points)===tier(best)&&points.length>best.length))best=points;
  return points.length===count&&tier(points)===maxTier;
 }
 function ring(attempts,base,span){
  const candidates=[];
  for(let i=0;i<attempts;i++){
   const a=random()*Math.PI*2,p=offset(anchor,a,base+random()*span);
   candidates.push({p,a,weight:heatAt(hot,p)+random()*.15});
  }
  return candidates.sort((a,b)=>b.weight-a.weight);
 }
 for(const {p,a} of ring(28,sightRadius+clearance+110,250))if(offer(p,a,0))return best;
 if(best.length)return best;
 for(const {p,a} of ring(24,contactRadius+125,300))if(offer(p,a,1))return best;
 if(best.length)return best;
 // Sample actual wheat patches, not open furrows.
 for(const t of run.arena.terrain){
  const p={x:t.x+t.w/2,y:t.y+t.h/2};
  if(distance(anchor,p)<1300&&offer(p,random()*Math.PI*2,2))return best;
 }
 if(best.length)return best;
 for(const r of run.roomLots.values())if(distance(anchor,r.center)<1350&&offer(r.center,Math.PI/2,3))return best;
 return best;
}


// Seed one broad patrol corridor, placing ranks of at most five. Every
// individual still uses the standard hidden-spawn classifier.
export function findLargePatrol(run,anchor,count,heroes,zombies,hot){
 let best=[],bestGoal=null;
 for(let attempt=0;attempt<5;attempt++){
  const points=[],bearing=run.random()*Math.PI*2;
  const center=offset(anchor,bearing,sightRadius+clearance+280);
  const goal=offset(anchor,bearing+Math.PI/4,450);
  for(let row=0;row<4&&points.length<count;row++){
   for(let rank=0;rank<5&&points.length<count;rank++){
    const p=offset(offset(center,bearing,row*70),bearing+Math.PI/2,(rank-2)*70);
    const safe=classifySpawn(run,p,heroes,[...zombies,...points]);
    if(safe&&safe.tier===0)points.push({...p,...safe});
   }
  }
  if(points.length>best.length){best=points;bestGoal=goal;}
  if(best.length===count)break;
 }
 if(best.length<Math.min(6,count))return findPack(run,anchor,Math.min(count,3),heroes,zombies,hot);
 best.patrolGoal=bestGoal;
 return best;
}
