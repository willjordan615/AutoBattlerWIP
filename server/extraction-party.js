import {allowedDuringExit} from '../src/expedition/exit-rules.js';
import {playerActivity,idleExitDue,autonomyPaused} from './extraction-idle-exit.js';
import {fixtureUseful} from '../src/expedition/fixture-effects.js';
import {canImprove} from '../src/expedition/cargo.js';
import {idleChoice,remember,visibleThreats,overwhelming} from './extraction-autonomy.js';
import {entrances} from '../src/expedition/buildings.js';
import {casualties,canExtract,exitTick,finishRun} from './extraction-exit.js';
import {diplomacy,defending} from './extraction-diplomacy.js';
import {W,H,open} from '../src/expedition/world.js';
import {deploy} from '../src/expedition/travel.js';
import {distance} from '../src/simulation.js';
import {preciseRally} from './extraction-rally.js';
import {physicalLineClear} from '../src/engine/navigation.js';
import {nearestOpen,directive,defended,escapePoint,respondToPressure} from '../src/expedition/orders.js';
import {assignPoint} from '../src/expedition/undead.js';
import {stocked} from '../src/expedition/furniture.js';
import {sweep,cancelSweep} from '../src/expedition/sweep.js';
import {updatePotions} from '../src/expedition/loot.js';
import {updateRelics} from '../src/expedition/relics.js';

import {spotted} from "../src/expedition/cover.js";
import {searchSites,searchLot,advertised} from "../src/expedition/story-sites.js";

const valid=(w,id)=>Number.isInteger(id)&&id>=0&&id<W*H&&open(w,id);
const nearDoor=(u,site)=>entrances(site).some(id=>distance(u,deploy(id))<245);
function approach(p,site){
 const cost=id=>Math.min(...p.team.map(u=>distance(u,deploy(id))));
 return entrances(site).sort((a,b)=>cost(a)-cost(b))[0];
}
const stance=s=>['Defensive','Normal','Aggressive'].includes(s);
function stop(p){
 for(const u of p.team)delete u.pursuit;
 p.risk.channels.clear();cancelSweep(p.bag);p.room=null;p.order=null;p.drop=null;p.autoDrop=false;p.autoRoom=false;
 assignPoint(p,null);
}
function move(p,mode,goal,point){
 stop(p);directive(p,mode);p.autoAt=p.state.time+4;
 if(mode==='Hold'){
  for(const u of p.team)p.state.exploration.goals[u.id]={x:u.x,y:u.y};
 }else{
  assignPoint(p,goal);
  p.order={goal,extract:mode==='Extract'};
  const precise=preciseRally(point,deploy(goal),p.team,p.arena.bounds,x=>physicalLineClear(x,x,p.arena,25));
  if(precise){
   p.order.point=point;
   p.state.exploration.march=point;
   precise.forEach(({id,target})=>p.state.exploration.goals[id]=target);
  }
 }
 p.message=mode==='Extract'?'Extracting independently at Crown Gate.':mode+' ordered.';
}
// An approach tile can serve multiple buildings. Keep the requested
// destination through the walk and recheck that same site on arrival.
function investigate(p,site,goal){
 move(p,'Investigate',goal);
 if(site)p.order.siteId=site.id;
}
const discoverable=(p,s)=>advertised(s)||spotted(p.arena,p.team,p.bag.caches.get(s.id).center);
function enter(p,room,automatic=false){
 if(!room||!discoverable(p,room)||defended(p)){p.message='Guarded area. Choose Aggressive to contest it.';return;}
 if(room.fixture&&!fixtureUseful(p,room,p.bag.caches.get(room.id))){p.message=room.name+' · unavailable or not needed.';return;}
 stop(p);p.room=room;p.autoRoom=automatic;p.autoAt=p.state.time+2;directive(p,'Loot');assignPoint(p,searchLot(room,W));
 p.message=(room.fixture?'Using ':'Searching ')+room.name;
}
export function command(p,c,activityClock=p.state.time){
 const w=p.world;
 if(p.done)return;
 if(c.action==='Extract'&&!canExtract(p)){p.message='Collect loot before extracting.';return;}
 if(activityClock!==null)playerActivity(p,activityClock);
 if(c.action==='Activity')return;
 if(p.risk.channels.size&&!allowedDuringExit(c.action)){
  p.message='Extraction underway. Survive the countdown.';
  return;
 }
 if(c.action==='Default'||c.action==='Relation')return diplomacy(p,c);
 if(c.action==='Priority'){
  if(['Nearest','Value','Healing','Gear'].includes(c.value)){
   p.priority=c.value;cancelSweep(p.bag);p.message='Loot first · '+c.value;
  }
  return;
 }
 if(c.action==='Regroup'){
  const lead=p.team.find(u=>u.id===c.leader)??p.team[0];
  const goal=nearestOpen(w,lead);
  if(goal!=null){p.queue=[];move(p,'Regroup',goal,lead);}
  return;
 }
 if(c.action==='Investigate'&&valid(w,c.goal)){
  const site=searchSites(w).find(s=>s.id===c.goal);
  p.queue=[];investigate(p,site,site?approach(p,site):c.goal);return;
 }
 if(c.action==='Stance'){
  if(stance(c.value)){p.stance=c.value;directive(p,p.directive);p.message=({Defensive:'Engage close threats.',Normal:'Engage at medium range.',Aggressive:'Engage at long range and contest guarded loot.'})[p.stance];}
  return;
 }
 if(c.action==='Undo'){
  if(!p.queue.pop())command(p,{action:'Hold'},null);
  return;
 }
 if(c.action==='Queue'&&(p.directive==='Extract'||p.directive==='Flee')){
  p.message='Finish or cancel the current run before queuing a waypoint.';
  return;
 }
 if(c.action==='Queue'&&valid(w,c.goal)&&p.order){
  if(p.queue.length<12)p.queue.push({goal:c.goal});
  return;
 }
 const point=Number.isFinite(c.x)&&Number.isFinite(c.y)&&c.x>=0&&c.x<400*W&&c.y>=0&&c.y<400*H?{x:c.x,y:c.y}:null;
 if(c.action==='Extract'){
  if(p.directive==='Extract')return;
  p.queue=[];move(p,'Extract',w.sites.find(s=>s.kind==='exit').id);
 }else if((c.action==='Flee'||c.action==='Avoid')&&point){
  const goal=escapePoint(p,w,point,c.action==='Avoid'?[point]:visibleThreats(p));
  if(valid(w,goal)){p.queue=[];move(p,c.action,goal);}
 }else if(c.action==='Hold'){
  p.queue=[];move(p,'Hold');
 }else if(c.action==='Loot'){
  if(p.room){p.queue=[];move(p,'Regroup',approach(p,p.room));return;}
  const site=searchSites(w).find(s=>s.id===c.goal);
  if(!site||!discoverable(p,site)||defended(p)){p.message='Cannot loot here. Check stance and nearby threats.';return;}
  p.queue=[];
  if(p.team.some(u=>nearDoor(u,site)))enter(p,site);
  else {investigate(p,site,approach(p,site));if(site.fixture)p.order.fixtureUse=true;}
 }else if(c.action==='Recover'&&point){
  const drop=p.bag.drops.find(d=>distance(d,point)<5);
  if(!drop||p.order?.extract||p.directive==='Flee')return;
  p.queue=[];move(p,'Hold');directive(p,'Rally');p.drop=drop;
  for(const u of p.team)p.state.exploration.goals[u.id]={x:drop.x,y:drop.y};
  p.message='Recovering relics.';
 }else if(['Queue','Rally'].includes(c.action)&&valid(w,c.goal)){
  p.queue=[];move(p,'Rally',c.goal,point);
  if(c.action==='Rally'&&point){
   p.order.direct=true;
   if(Number.isSafeInteger(c.request)&&c.request>=0)p.rallyReceipt=c.request;
  }
 }
}
// Passive forbids player retaliation. If the victim has no onward
// movement, break contact instead of standing still through repeated hits.
function evadePlayerFire(p){
 if(p.hostility!=='Passive'||!p.alerts.size||p.directive==='Extract'||p.directive==='Flee')return;
 const {time,units,exploration:{goals}}=p.state;
 for(const u of p.team){
  if(!(u.guardUntil>time)||u.hp<=0||goals[u.id]&&distance(u,goals[u.id])>45)continue;
  const attacker=units.find(v=>v.id===u.lastAttacker&&v.hp>0&&v.partyId&&defending(p,v.partyId));
  if(!attacker||!spotted(p.arena,p.team,attacker))continue;
  const goal=escapePoint(p,p.world,u,[attacker]);
  if(!valid(p.world,goal))continue;
  const hold=p.directive==='Hold';
  move(p,'Avoid',goal);
  if(!hold){p.order.auto=true;p.order.started=time;}
  p.message='Breaking contact with an attacking party.';
  return;
 }
}
export function prepare(p){
 evadePlayerFire(p);
 respondToPressure(p,p.world);updatePotions(p.bag,p);
 for(const u of p.team)u.extractionRun=p.directive==='Extract'||p.directive==='Flee';
}
export function resolveParty(p,dead,clock=p.state.time){
 const {bag,world}=p;
 const notice=updateRelics(bag,p,dead);
 if(notice)p.message=notice;
 else if(dead.some(u=>p.team.includes(u)))p.message='Fighter fallen · unsecured gear lost.';
 casualties(p,dead);
 p.team=p.team.filter(u=>u.hp>0);
 if(!p.team.length){finishRun(p,p.risk.escaped?'partial':'defeat');p.message='No fighters remain in the field.';stop(p);return;}
 if(p.directive==='Extract'&&!canExtract(p)){
  stop(p);directive(p,'Rally');p.autoAt=p.state.time;
  p.message='Cargo lost. Collect loot before extracting.';
  return;
 }
 if(exitTick(p)){
  p.message=p.risk.escaped+' safe at Crown Gate · '+p.risk.secured+' Crowns secured.';
  if(!p.team.length){finishRun(p,p.risk.dead?'partial':'extracted');stop(p);return;}
 }
 if(p.directive==='Extract')return;
 if(idleExitDue(p,clock)){command(p,{action:'Extract'},null);p.message='Auto-extracting after five minutes without input.';return;}
 if(p.drop&&!bag.drops.includes(p.drop)){const resume=p.autoDrop;p.drop=null;move(p,'Hold');if(resume){stop(p);directive(p,'Rally');p.autoAt=p.state.time+2;}}
 if(p.drop&&p.team.some(u=>distance(u,p.drop)<65)&&!p.team.some(u=>distance(u,p.drop)<65&&p.drop.items.some(i=>canImprove(bag,p,i,u)))){
  stop(p);directive(p,'Rally');p.autoAt=p.state.time+3;p.message='Keeping the more useful cargo.';
 }
 if(p.autoDrop&&p.state.time>=(p.autoAt??Infinity)){stop(p);directive(p,'Rally');}
 if(p.room){
  if(p.autoRoom&&p.state.time>=p.autoAt){
   p.autoAt=p.state.time+2;const threats=visibleThreats(p);
   if(overwhelming(p,threats)){const goal=escapePoint(p,world,p.team[0],threats);if(valid(world,goal)){move(p,'Avoid',goal);p.order.auto=true;p.order.started=p.state.time;p.message='Abandoning unsafe search.';return;}}
  }
  const finds=sweep(bag,p,p.room);
  if(finds.length)p.message=bag.lastSwap===p.state.time?'Repacked with better loot.':'Found '+finds.length+' items in '+p.room.name;
  if(!stocked(bag.caches.get(p.room.id))||!fixtureUseful(p,p.room,bag.caches.get(p.room.id),p.autoRoom)){const notice=p.message,isFixture=!!p.room.fixture;move(p,'Rally',approach(p,p.room));if(finds.length||isFixture)p.message=notice;}
  return;
 }
 const goals=p.state.exploration.goals;
 if(p.order&&p.team.every(u=>goals[u.id]&&distance(u,goals[u.id])<45)){
  if(p.directive==='Flee'){move(p,'Hold');return;}
  if(p.queue.length){move(p,'Rally',p.queue.shift().goal);return;}
  if(p.directive==='Investigate'){
   const site=searchSites(world).find(r=>r.id===p.order.siteId);
   if(site&&(site.fixture!=='bell'||p.order.fixtureUse||bag.caches.get(site.id)?.bellReward)&&discoverable(p,site)&&stocked(bag.caches.get(site.id))&&fixtureUseful(p,site,bag.caches.get(site.id),!!p.order.auto)&&!defended(p)){enter(p,site,!!p.order.auto);return;}
  }
  const auto=p.order.auto;remember(p,p.order.goal);
  if(p.directive!=='Rally'){if(!auto&&p.directive!=='Investigate'){move(p,'Hold');return;}stop(p);directive(p,'Rally');}
  p.order=null;p.autoAt=p.state.time+(auto?1.5:4);p.message='At rally point.';
 }
 // Autonomous intentions have a bounded deliberation cadence. Standing
 // orders, queued waypoints, explicit rallies, searches and extraction win.
 const now=p.state.time;
 if(now<(p.autoAt??(p.autoAt=now+3))||p.drop||p.queue.length)return;
 if(p.order){
  if(!p.order.auto)return;
  if(p.directive!=='Avoid'){
   const threats=visibleThreats(p);
   if(overwhelming(p,threats)){const goal=escapePoint(p,world,p.team[0],threats);if(valid(world,goal)){move(p,'Avoid',goal);p.order.auto=true;p.order.started=now;p.message='Avoiding undead or hostile patrol.';return;}}
  }
  if(autonomyPaused(p,clock)||now-(p.order.started??now)<22){p.autoAt=now+2;return;}
  remember(p,p.order.goal);stop(p);directive(p,'Rally');
 }
 if(p.directive!=='Rally'||autonomyPaused(p,clock))return;
 p.autoAt=now+2;
 const choice=idleChoice(p);
 if(!choice)return;
 if(choice.kind==='avoid'){
  const goal=escapePoint(p,world,p.team[0],choice.threats);
  if(!valid(world,goal))return;
  move(p,'Avoid',goal);p.message='Avoiding hostile patrol.';
 }else if(choice.kind==='recover'){
  command(p,{action:'Recover',x:choice.drop.x,y:choice.drop.y},null);
  p.autoDrop=!!p.drop;p.autoAt=now+22;return;
 }else if(choice.kind==='search'){
  if(p.team.some(u=>nearDoor(u,choice.site))){enter(p,choice.site,true);return;}
  investigate(p,choice.site,choice.goal);p.message='Investigating '+choice.site.name+'.';
 }else if(choice.kind==='regroup'){
  move(p,'Regroup',choice.goal);p.message='Regrouping scattered fighters.';
 }else{
  move(p,'Rally',choice.goal);p.message='Exploring nearby terrain.';
 }
 if(p.order){p.order.auto=true;p.order.started=now;}
}
