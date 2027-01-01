import {bakeGridNavigation} from '../engine/baked-grid-navigation.js?v=engine-360-r16';
import {bakeObstacleIndex} from '../engine/baked-obstacle-index.js?v=navmesh1';
import {makeWorldBounds} from '../engine/world-bounds.js?v=engine-360-r16';
import {W,H,col,row,open} from './world.js?v=land1';

export const scale=20;
const tile=20*scale;
const center=id=>({id,x:(col(id)+.5)*tile,y:(row(id)+.5)*tile});
// Fold larger teams into rows inside the destination tile. Keep ordinary
// one-to-three-fighter goals identical, including precise right-click orders.
export function formationPoint(p,index,size,spacing){
 const columns=size<=3?size:Math.min(5,Math.ceil(Math.sqrt(size)));
 const rows=Math.ceil(size/columns),row=Math.floor(index/columns);
 const width=Math.min(columns,size-row*columns);
 return {x:p.x+(index%columns-(width-1)/2)*spacing,
  y:p.y+(row-(rows-1)/2)*Math.min(spacing,260/Math.max(1,rows-1))};
}
export function landscape(w,{baked=true}={}){
 const obstacles=[],cells=new Uint8Array(W*H).fill(1);
 const rooms=new Map(w.rooms.map(s=>[s.plan.lot,s.plan])),doors={};
 for(let i=0;i<W*H;i++)if(!open(w,i)){
  cells[i]=rooms.has(i)?2:0;
  if(rooms.has(i)){
   const plan=rooms.get(i),origin=center(i);
   doors[i]=plan.doors.map(d=>d.id);
   for(const wall of plan.walls)obstacles.push({...wall,x:origin.x+wall.x,y:origin.y+wall.y});
   continue;
  }
  obstacles.push({x:col(i)*tile,y:row(i)*tile,w:tile,h:tile});
 }
 const terrain=w.fields.flatMap(f=>f.patches).map(f=>Object.freeze({x:f.x*scale,y:f.y*scale,w:f.w*scale,h:f.h*scale,tags:Object.freeze(["obscure"])}));
 const arena=Object.freeze({routeGrid:{width:W,size:tile,cells,doors},partitionNavigation:true,contactSight:24*scale,bounds:makeWorldBounds(W*tile,H*tile),obstacles:Object.freeze(obstacles.map(Object.freeze)),terrain:Object.freeze(terrain)});
 if(baked){
  bakeGridNavigation(arena.routeGrid,[...w.sites.map(s=>s.id),...w.rooms.map(s=>s.plan.lot),...(w.stashes??[]).map(s=>s.id)]);
  bakeObstacleIndex(arena);
 }
 return arena;
}
export function deploy(id){
 return center(id);
}
