import {makeWorldBounds} from '../engine/world-bounds.js?v=engine-360-r16';
import {W,H,col,row,open} from './world.js?v=discoveries1';

export const scale=20;
const tile=20*scale;
const center=id=>({id,x:(col(id)+.5)*tile,y:(row(id)+.5)*tile});
export function landscape(w){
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
 return Object.freeze({routeGrid:{width:W,size:tile,cells,doors},partitionNavigation:true,contactSight:24*scale,bounds:makeWorldBounds(W*tile,H*tile),obstacles:Object.freeze(obstacles.map(Object.freeze)),terrain:Object.freeze(terrain)});
}
export function deploy(id){
 return center(id);
}
