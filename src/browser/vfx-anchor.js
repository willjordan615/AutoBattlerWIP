// Shared cosmetic body anchors. Simulation and ground footprints stay unchanged.
import {CHASSIS,radiusOf} from '../simulation.js?v=engine-360-r11';
import {standeeShieldBounds} from '../standee-renderer.js?v=2026-11-30-shape-language-529';
export function bodyBounds(u,time,standee=false,animate=true){
 const r=CHASSIS[u.type]&&u.chassis?radiusOf(u):11;
 if(!standee)return {x:u.x,y:u.y,rx:r,ry:r,angle:0,scale:1,headY:u.y-r};
 const b=standeeShieldBounds({id:u.id,type:u.type,x:u.x,y:u.y,r,facing:u.facing,moving:Math.hypot(u.intent?.x||0,u.intent?.y||0)>.1,attackPhase:u.attack?.phase},time,animate);
 return {...b,scale:Math.max(1,Math.min(2.4,b.ry/31)),headY:Math.max(5,b.y-b.ry*.83)};
}
export function bodyPoint(b,horizontal=0,vertical=0){
 const dx=horizontal*b.rx,dy=vertical*b.ry,c=Math.cos(b.angle),s=Math.sin(b.angle);
 return {x:b.x+dx*c-dy*s,y:b.y+dx*s+dy*c};
}
// Legacy events sometimes provide only ground coordinates. Resolve nearby units
// conservatively; retain the event origin even if the unit has since moved.
export function eventBody(units,x,y,time,standee,animate,{id,owner,enemyOf}={}){
 if(!standee)return {x,y,rx:0,ry:0,scale:1,headY:y};
 let u=id===undefined?null:units.find(v=>v.id===id);
 if(!u&&id===undefined){let best=Infinity;for(const v of units){
  if(owner!==undefined&&v.owner!==owner||enemyOf!==undefined&&v.owner===enemyOf)continue;
  const d=Math.hypot(v.x-x,v.y-y),r=CHASSIS[v.type]&&v.chassis?radiusOf(v):11;
  if(d<=r+5&&(d<best||d===best&&v.id<u?.id)){best=d;u=v;}
 }}
 if(!u)return {x,y,rx:0,ry:0,scale:1,headY:y};
 const b=bodyBounds(u,time,true,animate),dx=x-u.x,dy=y-u.y;
 return {...b,x:b.x+dx,y:b.y+dy,headY:Math.max(5,b.headY+dy)};
}

// Foot-space stays near the ground plane even with taller illustrated models.
// Use model width for trail size, but never lift a speed cue to the torso.
export function feetBounds(u,time,standee=false,animate=true){
 const b=bodyBounds(u,time,standee,animate);
 return {x:u.x,y:u.y,rx:standee?b.rx*.8:b.rx,ry:standee?Math.max(7,b.ry*.35):b.ry*.6,scale:b.scale};
}
