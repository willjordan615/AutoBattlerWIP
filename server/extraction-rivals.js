// Rival decisions are squad orders. Navigation, combat, inventory, diplomacy
// and the interruptible gate are the same simulation as a connected party.
import {deploy} from '../src/expedition/travel.js';
import {sightRadius} from '../src/expedition/cover.js';
import {walkable} from './extraction-spawning.js';
import {canExtract} from './extraction-exit.js';
import {command} from './extraction-party.js';

const crews=[
 {stance:'Normal',hostility:'Neutral',priority:'Gear',goal:150},
 {stance:'Aggressive',hostility:'Hostile',priority:'Value',goal:200},
 {stance:'Normal',hostility:'Neutral',priority:'Healing',goal:120}
];

// A bruiser can spend over four minutes reaching Crown Gate even before
// accounting for detours. Give the slowest member a head start at dusk.
const recall=8*60,admissionCutoff=10*60;
export const rivalTarget=humans=>humans>0?Math.max(0,3-humans):0;

function safePost(r,serial){
 const posts=r.world.sites.filter(s=>s.kind==='start');
 for(let i=0;i<posts.length;i++){
  const post=posts[(r.seed+serial+i)%posts.length],p=deploy(post.id);
  // Leave a margin for every fighter and decline a contested arrival.
  if(r.state.units.some(u=>u.hp>0&&Math.hypot(u.x-p.x,u.y-p.y)<(u.owner===1?320:sightRadius+400)))continue;
  if([-64,0,64].every(dx=>walkable({x:p.x+dx,y:p.y},r.arena)))return post;
 }
}

// Called once per world second. Departures still occupy a slot until settled.
export function updateRivals(r,join,leave,lifetime){
 const live=[];
 let humans=0;
 for(const [key,p] of r.parties){
  if(!p.rival){if(!p.done)humans++;continue;}
  if(p.done)leave(r,key);
  else live.push(p);
 }
 if(!humans){
  for(const p of live)leave(r,p.rival.key);
  r.nextRival=null;
  return;
 }
 const target=rivalTarget(humans),remaining=lifetime-r.clock;
 let staying=0;
 for(const p of live){
  if(p.directive==='Extract')continue;
  const hurt=p.team.reduce((n,u)=>n+u.hp/u.maxHp,0)<p.risk.initial*.5;
  if(canExtract(p)&&(remaining<=recall||hurt||p.bag.value>=p.rival.goal||r.clock-p.rival.arrived>=240||staying>=target)){
   command(p,{action:'Extract'},null);
  }else staying++;
 }
 r.nextRival??=r.clock+12;
 if(live.length>=target||remaining<=admissionCutoff||r.clock<r.nextRival)return;
 const serial=r.rivalSerial??0,post=safePost(r,serial);
 if(!post){r.nextRival=r.clock+10;return;}
 const crew=crews[(r.seed+serial)%crews.length];
 // Internal keys cannot collide with any client account or reconnect.
 const key=Symbol('rival');
 const rival={key,goal:crew.goal,arrived:r.clock};
 const p=join(r,key,{goal:post.id,stance:crew.stance,hostility:crew.hostility},rival);
 command(p,{action:'Priority',value:crew.priority},null);
 r.rivalSerial=serial+1;
 r.nextRival=r.clock+45;
}
