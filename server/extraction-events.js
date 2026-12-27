import {escortSalvage} from '../src/expedition/scenery-loot.js';
import {roster,drawRoster} from './extraction-roster.js';
import {assemble,advanceFiles,station} from './extraction-formations.js';
// Seeded world-clock events. Combat and movement are still the shared engine;
// presentation gets only landmark rumors, never a hidden actor's coordinates.
import {initializeUnit} from '../src/engine/round.js';
import {makeChassis,distance,rng} from '../src/simulation.js';
import {deploy} from '../src/expedition/travel.js';
import {W,open,col,row} from '../src/expedition/world.js';
import {spotted} from '../src/expedition/cover.js';
import {classifySpawn} from './extraction-spawning.js';
import {procession} from './extraction-routes.js';
import {sound} from './extraction-presence.js';

export const guardianTypes={
 warden:{type:'bruiser',body:'skeletal',mods:{hp:4,damage:2,whirlwind:1,hook:1,steadfast:1},passives:['anchor'],reward:100},
 oracle:{type:'ranged',body:'withered',mods:{hp:5,damage:1,quake:1,dodge:1,range:2},passives:[],reward:100}
};
const duration=5400;
export const dusk=time=>Math.max(0,Math.min(1,(time-4800)/600));
export function eventPlan(seed,world,cycle){
 const random=rng(seed^0x6e7a51ce),plan=[],chosen=drawRoster(seed);
 for(let shift=0;shift<9;shift++){
  const base=shift*600,primary=cycle[shift].id,secondary=cycle[(shift+1)%cycle.length].id;
  const stash=world.stashes[Math.floor(random()*world.stashes.length)];
  const settlements=world.rooms.filter(s=>!s.secondary&&s.sprite===4&&s.id!==primary&&s.id!==secondary);
  const choices=settlements.length?settlements:world.rooms.filter(s=>!s.secondary);
  const settlement=choices[Math.floor(random()*choices.length)].id;
  const start=20+Math.floor(random()*30),carrier=170+Math.floor(random()*65),bell=330+Math.floor(random()*55),cache=80+Math.floor(random()*70);
  for(const [kind,site,from,to] of [[shift%2?'oracle':'warden',primary,start,510],['carrier',secondary,carrier,carrier+130],['bell',settlement,bell,bell+65],['cache',stash.id,cache,cache+100]]){
   const e={key:shift+'-'+kind,kind,site,start:base+from,end:Math.min(duration,base+to)};
   if(!isGuard(kind)){
    if(kind!=='bell'||chosen.get(shift)!=='tower')plan.push(e);
    continue;
   }
   const theme=chosen.get(shift),spec=roster[theme];
   if(!spec){plan.push({...e,patrol:procession(world,site)});continue;}
   if(spec.keep)e.site=world.sites.find(s=>s.sprite===7&&s.kind==='poi')?.id??site;
   if(theme==='tower')e.site=settlement;
   const route=spec.road?procession(world,e.site):[];
   for(const member of guardianEncounter(e,['warden','oracle'])){
    plan.push({...member,theme,title:spec.title,patrol:route});
   }
  }
 }
 return plan;
}
export function createEvents(seed,world,cycle){
 return {plan:eventPlan(seed,world,cycle),used:new Set(),completed:new Set(),actors:new Map(),migrants:new Set(),bell:null};
}
const alive=u=>u.hp>0;
const isGuard=kind=>Object.hasOwn(guardianTypes,kind);
// Expand an explicitly authored encounter into independently admitted actors.
// A blocked member retries until the shared window ends. Each slot owns its
// own completion and reward, even when several use the same guardian type.
export function guardianEncounter({key,site,start,end},kinds){
 if(!key||!kinds.length||!kinds.every(isGuard))throw Error('Invalid guardian encounter');
 return kinds.map((kind,slot)=>({key:key+'/'+slot,encounter:key,slot,kind,site,start,end}));
}
const heroes=r=>r.state.units.filter(u=>u.owner!==1&&alive(u));
const nearby=(people,p,radius)=>people.some(h=>distance(h,p)<radius);
const active=(e,t)=>t>=e.start&&t<e.end;
export const eventFrame=r=>r.dynamic.plan.filter(e=>active(e,r.clock)&&(!r.dynamic.completed.has(e.key)||
  e.theme==='tower'&&e.slot===0&&[...r.dynamic.actors.values()].some(a=>a.encounter===e.encounter&&a.kind==='ringer')))
 .filter((e,i,list)=>!e.title||list.findIndex(a=>a.encounter===e.encounter)===i)
 .map(({kind,site,end,title})=>title?{kind,site,end,title}:{kind,site,end});
function safePosition(r,e,people){
 const target=deploy(e.site),room=deploy(e.site-W);
 // Prefer an unseen building, then nearby walkable ground, never materialize in sight.
 const options=[room];
 for(let k=0;k<16;k++){
  const a=k*Math.PI/8;
  options.push({x:target.x+Math.cos(a)*430,y:target.y+Math.sin(a)*430});
 }
 for(const p of options){
  const safe=classifySpawn(r,p,people,r.state.units);
  if(safe)return {...p,...safe};
 }
 return null;
}
function addActor(r,e,people,position){
 const guard=isGuard(e.kind),spec=guardianTypes[e.kind],home=deploy(e.site);
 if(!nearby(people,home,2200))return;
 // Keep ordinary solo windows and carriers singletons across shift changes.
 if(guard&&[...r.dynamic.actors.values()].some(a=>isGuard(a.kind)&&a.encounter!==e.encounter))return;
 if(!e.encounter&&[...r.dynamic.actors.values()].some(a=>!a.encounter&&isGuard(a.kind)===guard))return;
 if(!guard&&r.state.units.filter(u=>u.owner===1&&u.chassis.aiPolicy==='shambler').length>=36)return;
 const pos=position??safePosition(r,e,people);
 if(!pos)return;
 const archer=e.kind==='bow'||e.kind==='arrows';
 const c=makeChassis(guard?spec.type:archer?'ranged':'rogue');
 if(guard){Object.assign(c.mods,spec.mods,roster[e.theme]?.[e.kind]);c.passives=[...spec.passives];}
 else {c.aiPolicy='shambler';Object.assign(c.mods,{hp:-1,damage:-6,speed:-2.4,rate:-2});}
 if(archer)Object.assign(c.mods,{speed:e.theme==='hunt'?1:0,damage:-3});
 if(e.kind==='ringer')c.mods.hp=0;
 const unit=initializeUnit(c,1,r.nextId++,1,pos,r.arena,rng(r.seed^Math.imul(e.start,0x85ebca6b)^Math.imul(e.slot??0,0x9e3779b1)));
 unit.bodyModOverride=guard?spec.body:'skeletal';unit.eventKind=e.kind;
 if(e.escort){
  if(['ringer','barricade','brazier'].includes(e.kind)||e.theme==='dig'&&e.kind==='coffin')unit.propSite={x:pos.x,y:pos.y};
  unit.bodyModOverride=e.theme==='plague'||['wreath','urn','coffin'].includes(e.kind)?'withered':'skeletal';
  unit.menuOutfitOverride=e.patrol.length?{head:'head-03',armor:'armor-12',outer:''}:{head:'head-01',armor:'armor-01',outer:''};
 }
 unit.awarenessDistance=guard?520:e.kind==='ringer'?90:300;
 if(e.theme==='king'&&e.kind==='warden')unit.eventLabel='Crownless King';
 // Reuse animated game bodies with distinctive original crest/portrait art.
 if(guard)unit.menuOutfitOverride=e.kind==='warden'?{head:'head-01',armor:'armor-01',outer:''}:{head:'head-03',armor:'armor-12',outer:''};
 const route=e.patrol?.length?e.patrol:[guard&&e.slot!==0?deploy(e.site-W):home];
 if(!guard&&!e.escort){
  const target=r.world.stashes.map(s=>deploy(s.id)).filter(p=>distance(home,p)<2800).sort((a,b)=>distance(a,home)-distance(b,home))[0];
  if(target)route.push(target);
  else {
   const choices=[e.site-2,e.site+2,e.site-2*W,e.site+2*W].filter(id=>open(r.world,id)&&Math.abs(col(id)-col(e.site))<=2&&Math.abs(row(id)-row(e.site))<=2);
   if(choices.length)route.push(deploy(choices[0]));
  }
 }
 r.state.units.push(unit);r.dynamic.actors.set(unit.id,{...e,home,route,way:0,exit:guard&&!e.patrol?.length&&e.slot!==0?null:pos.exit});
 r.dynamic.used.add(e.key);
}
function clearMarch(r,id){
 delete r.state.exploration.patrols[id];delete r.state.exploration.goals[id];
}
function removeActor(r,u){
 r.state.units=r.state.units.filter(a=>a!==u);
 r.state.projectiles=r.state.projectiles.filter(p=>p.source?.id!==u.id);
 clearMarch(r,u.id);r.dynamic.actors.delete(u.id);
}
export function idleEvents(r){
 // An empty world clears actors without reissuing the same reward on rejoin.
 for(const [id,e] of r.dynamic.actors){r.dynamic.completed.add(e.key);clearMarch(r,id);}
 r.dynamic.actors.clear();r.dynamic.migrants.clear();r.dynamic.bell=null;
}
function cacheEvent(r,e){
 const c=r.stock.caches.get(e.site);
 if(!c||c.refillAt!=null)return;
 if(!r.dynamic.used.has(e.key)){
  c.items.push({kind:'relic',name:'Gilded locket',value:80,eventKey:e.key});
  r.dynamic.used.add(e.key);
 }
}
function silence(r){
 const d=r.dynamic;
 for(const id of d.migrants)clearMarch(r,id);
 d.migrants.clear();d.bell=null;
}
function bellEvent(r,e,people,source){
 const bell=source?.propSite??deploy(e.site),d=r.dynamic;
 if(!nearby(people,bell,2000)){if(d.bell)silence(r);return;}
 const first=d.bell!==e.key;
 if(first){silence(r);d.bell=e.key;d.bellStart=Math.floor(r.clock);d.used.add(e.key);}
 const second=Math.floor(r.clock);
 const pulse=first||second!==d.lastToll&&(second-d.bellStart)%5===0;
 if(pulse)d.lastToll=second;
 if(pulse)sound(r,bell,'bell');
 for(const id of d.migrants)if(!r.state.units.some(u=>u.id===id&&alive(u)))d.migrants.delete(id);
 const candidates=r.state.units.filter(u=>u.owner===1&&u.chassis.aiPolicy==='shambler'&&!u.eventKind&&alive(u)&&!u.attack&&u.focus==null&&distance(u,bell)<1800&&distance(u,bell)>100)
  .sort((a,b)=>distance(a,bell)-distance(b,bell)||a.id-b.id);
 let summoned=0;
 if(pulse)for(const u of candidates){
  if(d.migrants.size>=6)break;
  if(source&&summoned>=2)break;
  if(d.migrants.has(u.id))continue;
  summoned++;
  d.migrants.add(u.id);
 }
 for(const u of candidates)if(d.migrants.has(u.id))r.state.exploration.patrols[u.id]=bell;
}
export function updateEvents(r){
 const d=r.dynamic,people=heroes(r),now=r.clock;
 // Expire only unclaimed temporary stock. Collected items are ordinary loot.
 for(const e of d.plan)if(e.kind==='cache'&&d.used.has(e.key)&&!d.completed.has(e.key)){
  const c=r.stock.caches.get(e.site);
  if(now>=e.end){c.items=c.items.filter(i=>i.eventKey!==e.key);d.completed.add(e.key);}
  else if(!c.items.some(i=>i.eventKey===e.key))d.completed.add(e.key);
 }
 for(const [id,e] of d.actors){
  const u=r.state.units.find(a=>a.id===id);
  if(!u){d.actors.delete(id);d.completed.add(e.key);clearMarch(r,id);continue;}
  if(now>=e.end&&!u.attack&&u.focus==null&&!spotted(r.arena,people,u)){
   removeActor(r,u);d.completed.add(e.key);
  }
 }
 const tower=d.plan.find(e=>e.theme==='tower'&&active(e,now));
 // Event enemies drop a single shared physical reward. Unclaimed event loot expires.
 for(let i=r.stock.drops.length-1;i>=0;i--)if(r.stock.drops[i].eventUntil!=null&&r.stock.drops[i].eventUntil<=now)r.stock.drops.splice(i,1);
 for(const e of d.plan){
  if(!active(e,now)||d.completed.has(e.key))continue;
  if(e.kind==='cache')cacheEvent(r,e);
  else if(e.kind==='bell')continue;
  else if(e.title&&!d.used.has(e.key))assemble(r,e,people,addActor);
  else if(!d.used.has(e.key))addActor(r,e,people);
 }
 const source=tower&&r.state.units.find(u=>u.eventKind==='ringer'&&alive(u)&&d.actors.get(u.id)?.encounter===tower.encounter);
 const bell=tower?(source&&d.actors.get(source.id)):d.plan.find(e=>e.kind==='bell'&&active(e,now));
 if(bell&&(!source||distance(source,source.propSite)<100))bellEvent(r,bell,people,source);
 else if(d.bell)silence(r);
}
export function eventGoals(r){
 advanceFiles(r);
 for(const [id,e] of r.dynamic.actors){
  const u=r.state.units.find(a=>a.id===id);
  if(!u||u.hp<=0)continue;
  if(e.exit&&distance(u,e.exit)<40)e.exit=null;
  let point=e.formation?station(e):e.exit??e.route[e.way];
  if(!e.title&&!e.exit&&e.route.length>1&&distance(u,point)<45){
   e.way=(e.way+1)%e.route.length;point=e.route[e.way];
  }
  if(isGuard(e.kind)){
   r.state.exploration.goals[id]=point;
   u.pursuit=point;u.orderRange=760;
  }
  else {
   if(e.escort){u.pursuit=point;u.orderRange=e.kind==='ringer'?100:520;}
   r.state.exploration.patrols[id]=point;
  }
 }
}
export function eventDeaths(r,dead){
 for(const u of dead){
  const e=r.dynamic.actors.get(u.id);
  if(!e)continue;
  r.dynamic.actors.delete(u.id);r.dynamic.completed.add(e.key);clearMarch(r,u.id);
  if(e.kind==='ringer'&&r.dynamic.bell===e.key)silence(r);
  if(e.escort){
   const item=escortSalvage(e.kind);
   if(item)r.stock.drops.push({x:u.x,y:u.y,value:item.value,items:[item],ready:r.state.time+1,eventUntil:r.clock+120});
   continue;
  }
  const value=isGuard(e.kind)?guardianTypes[e.kind].reward:85;
  r.stock.drops.push({x:u.x,y:u.y,value,items:[{name:e.theme&&e.kind==='warden'?roster[e.theme].relic:e.kind==='oracle'?'Moon dial':e.kind==='warden'?'Royal signet':'Silver astrolabe',kind:'relic',value}],
   ready:r.state.time+1,eventUntil:r.clock+120});
 }
}

