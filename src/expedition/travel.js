import {physicalLineClear} from '../engine/navigation.js?v=engine-360-r16';
import {makeWorldBounds} from '../engine/world-bounds.js?v=engine-360-r16';
import {CHASSIS} from '../engine/config.js?v=engine-360-r16';
import {W,H,col,row,open} from './world.js?v=harvest1';
import {field,steer} from './rally.js?v=harvest1';

export const scale=20;
const tile=20*scale;
export const formation=[
 {type:'ranged',dx:-6,dy:3},{type:'bruiser',dx:0,dy:-4},{type:'rogue',dx:6,dy:3}
];
const clearance=Math.max(...formation.map(f=>Math.hypot(f.dx,f.dy)*scale+CHASSIS[f.type].radius));
const speed=Math.min(...formation.map(f=>CHASSIS[f.type].speed));
const center=id=>({id,x:(col(id)+.5)*tile,y:(row(id)+.5)*tile});
export function landscape(w){
 const obstacles=[];
 const rooms=new Set(w.rooms.map(s=>s.id-W));
 for(let i=0;i<W*H;i++)if(!open(w,i)){
  if(rooms.has(i)){
   const x=col(i)*tile,y=row(i)*tile;
   obstacles.push({x,y,w:tile,h:40},{x,y,w:36,h:tile},{x:x+tile-36,y,w:36,h:tile},
    {x,y:y+tile-40,w:124,h:40},{x:x+tile-124,y:y+tile-40,w:124,h:40});
   continue;
  }
  obstacles.push({x:col(i)*tile,y:row(i)*tile,w:tile,h:tile});
 }
 const terrain=w.fields.map(f=>Object.freeze({x:f.x*scale,y:f.y*scale,w:f.w*scale,h:f.h*scale,tags:Object.freeze(["obscure"])}));
 return Object.freeze({contactSight:8*scale,bounds:makeWorldBounds(W*tile,H*tile),obstacles:Object.freeze(obstacles.map(Object.freeze)),terrain:Object.freeze(terrain)});
}
export function deploy(id){
 return {...center(id),distance:0,facing:1};
}
export function rally(w,s,goal){
 s.id=Math.floor(s.y/tile)*W+Math.floor(s.x/tile);
 return {goal,costs:field(w,goal),target:null};
}
// Look ahead only across terrain that clears the full squad footprint.
// Mid-stride redirects may need to return to the current clearing first.
function aim(w,arena,s,order){
 let id=s.id,best=center(id);
 for(let step=0;step<6&&id!==order.goal;step++){
  id=steer(w,order.costs,id,order.goal);
  const candidate=center(id);
  if(!physicalLineClear(s,candidate,arena,clearance))break;
  best=candidate;
 }
 return best;
}
export function advance(w,arena,s,order,seconds){
 let remaining=seconds*speed;
 while(remaining>0){
  const target=order.target??=aim(w,arena,s,order);
  const dx=target.x-s.x,dy=target.y-s.y,length=Math.hypot(dx,dy);
  if(Math.abs(dx)>.01)s.facing=Math.sign(dx);
  s.distance+=Math.min(length,remaining);
  if(length>remaining){
   s.x+=dx*remaining/length;s.y+=dy*remaining/length;
   return false;
  }
  Object.assign(s,target);remaining-=length;order.target=null;
  if(s.id===order.goal)return true;
  if(length===0)throw Error('Unreachable rally point');
 }
 return false;
}
