import {entrances} from '../src/expedition/buildings.js';
import {casualties,exitTick,finishRun} from './extraction-exit.js';
import {diplomacy} from './extraction-diplomacy.js';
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
 p.risk.channels.clear();cancelSweep(p.bag);p.room=null;p.order=null;p.drop=null;
 assignPoint(p,null);
}
function move(p,mode,goal,point){
 stop(p);directive(p,mode);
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
const discoverable=(p,s)=>advertised(s)||spotted(p.arena,p.team,p.bag.caches.get(s.id).center);
function enter(p,room){
 if(!room||!discoverable(p,room)||defended(p)){p.message='Guarded area. Choose Aggressive to contest it.';return;}
 stop(p);p.room=room;directive(p,'Loot');assignPoint(p,searchLot(room,W));
 p.message='Searching '+room.name;
}
export function command(p,c){
 const w=p.world;
 if(p.done)return;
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
  p.queue=[];move(p,'Investigate',site?approach(p,site):c.goal);return;
 }
 if(c.action==='Stance'){
  if(stance(c.value)){p.stance=c.value;directive(p,p.directive);p.message=({Defensive:'Engage close threats.',Normal:'Engage at medium range.',Aggressive:'Engage at long range and contest guarded loot.'})[p.stance];}
  return;
 }
 if(c.action==='Undo'){
  if(!p.queue.pop())command(p,{action:'Hold'});
  return;
 }
 if(c.action==='Queue'&&valid(w,c.goal)&&p.order&&!p.order.extract){
  if(p.queue.length<12)p.queue.push({goal:c.goal});
  return;
 }
 const point=Number.isFinite(c.x)&&Number.isFinite(c.y)&&c.x>=0&&c.x<400*W&&c.y>=0&&c.y<400*H?{x:c.x,y:c.y}:null;
 if(c.action==='Extract'){
  if(p.directive==='Extract')return;
  p.queue=[];move(p,'Extract',w.sites.find(s=>s.kind==='exit').id);
 }else if((c.action==='Flee'||c.action==='Avoid')&&point){
  const goal=escapePoint(p,w,point,c.action==='Avoid'?[point]:undefined);
  if(valid(w,goal)){p.queue=[];move(p,c.action,goal);}
 }else if(c.action==='Hold'){
  p.queue=[];move(p,'Hold');
 }else if(c.action==='Loot'){
  if(p.room){p.queue=[];move(p,'Regroup',approach(p,p.room));return;}
  const site=searchSites(w).find(s=>s.id===c.goal);
  if(!site||!discoverable(p,site)||defended(p)){p.message='Cannot loot here. Check stance and nearby threats.';return;}
  p.queue=[];
  if(p.team.some(u=>nearDoor(u,site)))enter(p,site);
  else move(p,'Rally',approach(p,site));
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
export function prepare(p){
 respondToPressure(p,p.world);updatePotions(p.bag,p);
 for(const u of p.team)u.extractionRun=p.directive==='Extract'||p.directive==='Flee';
}
export function resolveParty(p,dead){
 const {bag,world}=p;
 const notice=updateRelics(bag,p,dead);
 if(notice)p.message=notice;
 else if(dead.some(u=>p.team.includes(u)))p.message='Fighter fallen · unsecured gear lost.';
 casualties(p,dead);
 p.team=p.team.filter(u=>u.hp>0);
 if(!p.team.length){finishRun(p,p.risk.escaped?'partial':'defeat');p.message='No fighters remain in the field.';stop(p);return;}
 if(exitTick(p)){
  p.message=p.risk.escaped+' safe at Crown Gate · '+p.risk.secured+' Crowns secured.';
  if(!p.team.length){finishRun(p,p.risk.dead?'partial':'extracted');stop(p);return;}
 }
 if(p.directive==='Extract')return;
 if(p.drop&&!bag.drops.includes(p.drop)){p.drop=null;move(p,'Hold');}
 if(p.room){
  const finds=sweep(bag,p,p.room);
  if(finds.length)p.message='Found '+finds.length+' items in '+p.room.name;
  if(!stocked(bag.caches.get(p.room.id)))move(p,'Rally',approach(p,p.room));
  return;
 }
 const goals=p.state.exploration.goals;
 if(p.order&&p.team.every(u=>goals[u.id]&&distance(u,goals[u.id])<45)){
  if(p.directive==='Flee'){move(p,'Hold');return;}
  if(p.queue.length){move(p,'Rally',p.queue.shift().goal);return;}
  if(p.directive==='Investigate'){
   const site=searchSites(world).find(r=>entrances(r).includes(p.order.goal));
   if(site&&discoverable(p,site)&&stocked(bag.caches.get(site.id))&&!defended(p)){enter(p,site);return;}
  }
  if(p.directive!=='Rally'){move(p,'Hold');return;}
  p.order=null;p.message='At rally point.';
 }
 if(p.directive!=='Rally'||p.drop||p.order?.direct||(p.state.extractionQuanta??p.state.tick)%6||defended(p))return;
 const room=searchSites(world).find(r=>discoverable(p,r)&&stocked(bag.caches.get(r.id))&&
  p.team.some(u=>u.focus==null&&!u.attack&&!u.cast&&nearDoor(u,r)));
 if(room){
  if(p.order&&!entrances(room).includes(p.order.goal))p.queue.unshift(p.order);
  enter(p,room);
 }
}
