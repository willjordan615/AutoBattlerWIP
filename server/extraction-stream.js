import {sources} from '../src/expedition/heat.js';
import {outdoorSites} from '../src/expedition/story-sites.js';
import {environmentFrame} from './extraction-environment.js';
import {idleExitAdvice} from './extraction-idle-exit.js';
import {cargoFrame} from '../src/expedition/cargo.js';
import {fighterActivity} from './extraction-status.js';
import {gateStatus} from './extraction-exit.js';
import {hostile,defending} from './extraction-diplomacy.js';
import {lootFrame} from '../src/expedition/loot-events.js';
import {W} from '../src/expedition/world.js';
import {deploy} from '../src/expedition/travel.js';
import {spotted,visible} from '../src/expedition/cover.js';
import {containers} from '../src/expedition/furniture.js';
import {lifetime} from './extraction-world.js';
import {chunkOf,occupancy,wave} from './extraction-pressure.js';

import {clueFrame,soundFrame} from "./extraction-clues.js";

import {eventFrame,dusk} from "./extraction-events.js";

function actor(u,seat){
 const {id,type,x,y,hp,maxHp,bodyModOverride,menuSpawnTime,facing,move,intent,attack,focus,cd,shield,shieldUntil,cast,holdingPosition}=u;
 return {id,type,x,y,hp,maxHp,bodyModOverride,displayTint:u.displayTint,menuOutfitOverride:u.menuOutfitOverride,eventKind:u.eventKind,eventLabel:u.eventLabel,propSite:u.propSite,menuSpawnTime,facing,move,intent,attack,focus,cd,shield,shieldUntil,cast,holdingPosition,
  owner:u.owner===seat?0:u.owner===1?1:2,range:u.chassis.mods.range,damage:u.chassis.mods.damage,speed:u.chassis.mods.speed};
}
const cacheValue=c=>c.refillAt!=null?-1:c.items.reduce((n,i)=>Math.max(n,i.value),0);
const itemVisual=({name,kind,value})=>({name,kind,value});
function publicFrame(r){
 const cells=occupancy(r.parties.values());
 const data={epoch:r.epoch,seed:r.seed,left:Math.ceil(lifetime-r.clock),events:eventFrame(r),dusk:dusk(r.clock)>0,count:[...cells.values()].reduce((n,a)=>n+a.length,0)};
 // Only availability of the two advertised prizes is public.
 data.claimed=sources(r.stock.cycle,r.clock).reduce((bits,site,i)=>
  r.stock.caches.get(site.id).refillAt==null?bits:bits|(1<<i),0);
 return {cells,data};
}
function carriedWealth(r){
 const wealth=new Map();
 for(const party of r.parties.values())for(const item of party.bag.items){
  if(item.kind==='relic'||item.kind==='treasure')wealth.set(item.looterId,(wealth.get(item.looterId)??0)+item.value);
 }
 return wealth;
}

export function snapshot(r,p,events=[],dead=[],inventory=true){
 return view(r,p,events,dead,inventory);
}

// One synchronous broadcast only. Every recipient still supplies its own
// visibility, relations, inventory, activities and event filters.
export function snapshotBatch(r,events=[],dead=[]){
 const frame={...publicFrame(r),wealth:carriedWealth(r),outdoor:outdoorSites(r.world),
  units:new Map(),shots:new Map(),events:new Map()};
 return (p,inventory=true)=>view(r,p,events,dead,inventory,frame);
}

function encoded(cache,item,project){
 let text=cache.get(item);
 if(text===undefined){
  text=JSON.stringify(project(item));
  cache.set(item,text);
 }
 return text;
}
function view(r,p,events,dead,inventory,frame){
 const {cells,data}=frame??publicFrame(r);
 if(!p){
  const occupied=r.world.sites.filter(site=>{
   if(site.kind!=='start')return false;
   const pos=deploy(site.id);
   return r.state.units.some(u=>u.owner!==1&&u.hp>0&&Math.hypot(u.x-pos.x,u.y-pos.y)<800);
  }).map(site=>site.id);
  const lobby={...data,occupied};
  return frame?JSON.stringify(lobby):lobby;
 }
 const {state,team,bag,owner,order,queue,stance,message,done}=p;
 const n=team.length?cells.get(chunkOf(team[Math.floor(team.length/2)]))?.length:0;
 const seen=u=>!done&&(u.owner===owner||spotted(r.arena,team,u));
 const units=state.units.filter(seen);
 const relations=[];
 const known=new Set();
 for(const u of units){
  if(!u.partyId||u.owner===owner||known.has(u.partyId))continue;
  known.add(u.partyId);
  relations.push({id:u.partyId,...(r.roster.get(u.partyId)?.rival?{npc:true}:{}),type:u.type,hostile:hostile(p,u.partyId),
   override:p.overrides.has(u.partyId),alert:defending(p,u.partyId)});
 }
 // Show only coarse carried wealth on currently visible contacts.
 const wealth=frame?.wealth??carriedWealth(r);
 const ids=new Set(units.map(u=>u.id));
 const local=e=>team.some(u=>Math.hypot(u.x-e.x,u.y-e.y)<760);
 const shown=events.filter(e=>ids.has(e.sourceId)||ids.has(e.targetId)||local(e));
 const projectiles=state.projectiles.filter(local);
 const shot=({source,...q})=>({...q,owner:q.owner===owner?0:q.owner===1?1:2,source:source&&actor(source,owner)});
 const {value,potions,until,patientName}=bag;
 const drops=bag.drops.filter(d=>d.owner===p.runId||spotted(r.arena,team,d));
 const cargo=cargoFrame(bag,team),autoExtract=idleExitAdvice(p,r.clock,cargo);
 const payload={value,potions,until,patientName,cargo,autoExtract,patient:bag.patient?{hp:bag.patient.hp}:null,
  droppedValue:drops.reduce((n,d)=>n+(d.owner===p.runId?d.value:0),0),
  drops:drops.map(({x,y,value,items})=>({x,y,value,items:items.slice().sort((a,b)=>b.value-a.value).slice(0,4).map(itemVisual)}))};
 const outdoor=frame?.outdoor??outdoorSites(r.world);
 if(inventory){
  payload.items=bag.items;
  payload.caches=[...bag.caches].filter(([id])=>!outdoor.some(s=>s.id===id)).map(([id,c])=>[id,c.cycle,...containers(c).map(cacheValue)]);
 }
 // Keep the interior visible while a party is walking out after the last search.
 const interior=(!p.room?.outdoor?p.room:null)??r.world.rooms.find(room=>{
  const c=deploy(room.id-W);
  return team.some(u=>u.hp>0&&Math.abs(u.x-c.x)<180&&Math.abs(u.y-c.y)<180);
 });
 const current=interior&&bag.caches.get(interior.id);
 const furniture=current&&containers(current).map(c=>({value:cacheValue(c),start:c.search?.start??null}));
 const stashes=outdoor.filter(s=>!done&&spotted(r.arena,team,bag.caches.get(s.id).center)).map(s=>{
  const c=bag.caches.get(s.id);
  return {id:s.id,empty:c.refillAt!=null,start:c.search?.start??null,value:cacheValue(c),...(s.fixture==='bell'?{bellReward:!!c.bellReward,bellPhase:c.bellPhase??null,bellRemaining:c.bellRemaining??0}:{})};
 });
 const header={...data,environment:done?[]:environmentFrame(r,team),clues:done?[]:clueFrame(r,team),sounds:done?[]:soundFrame(r,team),stashes,loot:lootFrame(bag,state.time,e=>e.owner===p.runId||spotted(r.arena,team,e)&&spotted(r.arena,team,{x:e.tx,y:e.ty})),furnitureRoom:interior?.id,furniture,active:true,gate:gateStatus(p),risk:{secured:p.risk.secured,escaped:p.risk.escaped,dead:p.risk.dead,recovered:p.risk.recovered},result:p.result,relations,hostile:p.hostile,hostility:p.hostility,priority:p.priority,directive:p.directive,rallyReceipt:p.rallyReceipt,runId:p.runId,done,message:autoExtract?message+' · Auto exit '+Math.floor(autoExtract.seconds/60)+':'+String(autoExtract.seconds%60).padStart(2,'0')+' if idle':message,stance,order,queue,room:p.room?.id,bag:payload,
  wave:!!wave(n,r.clock)};
 const unit=u=>({...actor(u,owner),partyId:u.partyId,...(u.owner===owner?{activity:fighterActivity(p,u)}:{}),wealth:Math.min(3,Math.ceil((wealth.get(u.id)??0)/75))});
 const timing={tick:state.tick,time:state.time};
 const fallen=dead.filter(u=>u.owner===owner||team.some(h=>h.hp>0&&visible(r.arena,h,u))).map(u=>actor(u,owner));
 const zones=state.zones.filter(local);
 if(!frame)return {...header,units:units.map(unit),...timing,dead:fallen,projectiles:projectiles.map(shot),visualEvents:shown,zones};

 // Only non-owner projections are interchangeable. A projectile and
 // its source may have different owners. Never reuse either private view.
 const rows=units.map(u=>u.owner===owner?JSON.stringify(unit(u)):encoded(frame.units,u,unit));
 const shots=projectiles.map(q=>q.owner===owner||q.source?.owner===owner?
  JSON.stringify(shot(q)):encoded(frame.shots,q,shot));
 const visuals=shown.map(e=>encoded(frame.events,e,identity));
 // Join complete JSON values in the same field order as snapshot().
 // All variable content goes through JSON.stringify, including text fields.
 return JSON.stringify(header).slice(0,-1)+',"units":['+rows.join(',')+'],'+
  JSON.stringify({...timing,dead:fallen}).slice(1,-1)+',"projectiles":['+shots.join(',')+
  '],"visualEvents":['+visuals.join(',')+'],"zones":'+JSON.stringify(zones)+'}';
}
const identity=value=>value;
