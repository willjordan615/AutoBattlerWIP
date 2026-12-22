import {makeWorldBounds} from '../engine/world-bounds.js?v=engine-360-r16';
import {W,H,col,row,open} from './world.js?v=expansion1';

export const scale=20;
const tile=20*scale;
const center=id=>({id,x:(col(id)+.5)*tile,y:(row(id)+.5)*tile});
export function landscape(w){
 const obstacles=[],cells=new Uint8Array(W*H).fill(1);
 const rooms=new Set(w.rooms.map(s=>s.id-W));
 for(let i=0;i<W*H;i++)if(!open(w,i)){
  cells[i]=rooms.has(i)?2:0;
  if(rooms.has(i)){
   const x=col(i)*tile,y=row(i)*tile;
   obstacles.push({x,y,w:tile,h:40},{x,y,w:36,h:tile},{x:x+tile-36,y,w:36,h:tile},
    {x,y:y+tile-40,w:124,h:40},{x:x+tile-124,y:y+tile-40,w:124,h:40});
   continue;
  }
  obstacles.push({x:col(i)*tile,y:row(i)*tile,w:tile,h:tile});
 }
 const terrain=w.fields.flatMap(f=>f.patches).map(f=>Object.freeze({x:f.x*scale,y:f.y*scale,w:f.w*scale,h:f.h*scale,tags:Object.freeze(["obscure"])}));
 return Object.freeze({routeGrid:{width:W,size:tile,cells},partitionNavigation:true,contactSight:24*scale,bounds:makeWorldBounds(W*tile,H*tile),obstacles:Object.freeze(obstacles.map(Object.freeze)),terrain:Object.freeze(terrain)});
}
export function deploy(id){
 return center(id);
}
