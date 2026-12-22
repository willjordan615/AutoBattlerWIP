import {deploy} from '../src/expedition/travel.js';
import {spotted} from '../src/expedition/cover.js';
import {containers} from '../src/expedition/furniture.js';
import {lifetime} from './extraction-world.js';
import {chunkOf,occupancy,wave} from './extraction-pressure.js';

function actor(u,seat){
 const {id,type,x,y,hp,maxHp,bodyModOverride,menuSpawnTime,facing,move,intent,attack,focus,cd,shield,cast,holdingPosition}=u;
 return {id,type,x,y,hp,maxHp,bodyModOverride,menuSpawnTime,facing,move,intent,attack,focus,cd,shield,cast,holdingPosition,
  owner:u.owner===seat?0:u.owner===1?1:2,range:u.chassis.mods.range,damage:u.chassis.mods.damage,speed:u.chassis.mods.speed};
}
export function snapshot(r,p,events=[],dead=[],inventory=true){
 const cells=occupancy(r.parties.values());
 const data={epoch:r.epoch,seed:r.seed,left:Math.ceil(lifetime-r.clock),count:[...cells.values()].reduce((n,a)=>n+a.length,0)};
 if(!p){
  data.occupied=r.world.sites.filter(site=>{
   if(site.kind!=='start')return false;
   const pos=deploy(site.id);
   return r.state.units.some(u=>u.owner!==1&&u.hp>0&&Math.hypot(u.x-pos.x,u.y-pos.y)<800);
  }).map(site=>site.id);
  return data;
 }
 const {state,team,bag,owner,order,queue,stance,message,done}=p;
 const n=team.length?cells.get(chunkOf(team[Math.floor(team.length/2)]))?.length:0;
 const seen=u=>!done&&(u.owner===owner||spotted(r.arena,team,u));
 const units=state.units.filter(seen);
 const ids=new Set(units.map(u=>u.id));
 const local=e=>team.some(u=>Math.hypot(u.x-e.x,u.y-e.y)<760);
 const shown=events.filter(e=>ids.has(e.sourceId)||ids.has(e.targetId)||local(e));
 const projectiles=state.projectiles.filter(local).map(({source,...q})=>({...q,owner:q.owner===owner?0:q.owner===1?1:2,source:source&&actor(source,owner)}));
 const {value,potions,until,patientName}=bag;
 const payload={value,potions,until,patientName,patient:bag.patient?{hp:bag.patient.hp}:null,
  drops:bag.drops.map(({x,y,value})=>({x,y,value}))};
 if(inventory){
  payload.items=bag.items;
  payload.caches=[...bag.caches].map(([id,c])=>[id,c.cycle,...containers(c).map(x=>x.refillAt!=null?-1:x.items.reduce((a,i)=>a+i.value,0))]);
 }
 return {...data,active:true,runId:p.runId,done,message,stance,order,queue,room:p.room?.id,bag:payload,
  wave:!!wave(n,r.clock),units:units.map(u=>actor(u,owner)),tick:state.tick,time:state.time,
  dead:dead.filter(u=>u.owner===owner||local(u)).map(u=>actor(u,owner)),
  projectiles,visualEvents:shown,zones:state.zones.filter(local)};
}
