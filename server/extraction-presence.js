// Mode-level patrol goals. The shared shambler engine owns movement and combat.
import {distance} from '../src/simulation.js';
import {physicalLineClear} from '../src/engine/navigation.js';
import {visible} from '../src/expedition/cover.js';
import {offset,walkable} from './extraction-spawning.js';

export const noiseRadius=900,noiseLifetime=8;
const cell=(p,arena)=>Math.floor(p.x/1600)+Math.ceil(arena.bounds.right/1600)*Math.floor(p.y/1600);
export function sound(run,p,kind){
 if(!Number.isFinite(p.x)||!Number.isFinite(p.y)||p.x<0||p.y<0||p.x>=run.arena.bounds.right||p.y>=run.arena.bounds.bottom)return;
 const time=run.state.time,key=cell(p,run.arena),old=run.noise.get(key);
 if(old&&time-old.time<1&&kind!=='field-bell')return;
 run.noise.set(key,{x:p.x,y:p.y,time,kind});
}
export function combatNoise(run,events){
 for(const e of events)if(e.kind==='attackRelease'||e.kind==='impact')sound(run,e,'combat');
}
export function recentNoise(run){
 const now=run.state.time,feed=run.stock.lootFeed;
 for(const event of feed?.events??[])if(event.id>run.lastLootNoise&&now-event.time<2)sound(run,event,'loot');
 run.lastLootNoise=feed?.serial??0;
 for(const [key,e] of run.noise)if(now-e.time>noiseLifetime)run.noise.delete(key);
}
function shortGoal(run,u,target,max=420){
 const {arena}=run,d=distance(u,target);
 if(d<15)return null;
 const a=Math.atan2(target.y-u.y,target.x-u.x);
 for(const turn of [0,.65,-.65,1.3,-1.3]){
  const p=offset(u,a+turn,Math.min(d,max));
  if(walkable(p,arena)&&physicalLineClear(u,p,arena,22))return p;
 }
 return null;
}
export function startPatrol(run,u,anchor,patrolGoal=null){
 const paths=run.state.exploration.patrols;
 // A wave walks toward the vicinity where it originated, then wanders.
 // This is a fixed waypoint, never a hidden live player tracking order.
 const bearing=run.random()*Math.PI*2;
 const vicinity=patrolGoal??offset(anchor,bearing,160+run.random()*180);
 const goal=u.residentUntil?{x:u.x,y:u.y}:u.patrolExit??shortGoal(run,u,vicinity,440);
 if(goal)paths[u.id]=goal;
}
// Drift after an older wandering neighbor, leaving a loose gap. Only
// consider already retained shamblers, never heroes or scripted formations.
// Copy one short waypoint so a band can split without a persistent leader.
function drift(run,u,neighbors){
 const {arena,state}=run,paths=state.exploration.patrols;
 if(run.dynamic?.migrants?.has(u.id)||u.fixtureBell!=null||u.settlementResident||u.focus!=null||u.noiseAt>state.time)return null;
 let nearest=440,goal=null;
 for(const v of neighbors){
  if(v.id>=u.id||run.dynamic?.migrants?.has(v.id)||v.eventKind||v.fixtureBell!=null||v.settlementResident||v.patrolExit||
     v.attack||v.focus!=null||v.lastSeen||v.noiseAt>state.time||v.drifting||v.hp<=0)continue;
  const dest=paths[v.id],d=distance(u,v);
  if(!dest||d<145||d>=nearest||distance(v,dest)<50||!visible(arena,u,v))continue;
  const gap=95+u.id%55;
  const point=offset(v,Math.atan2(u.y-v.y,u.x-v.x),gap);
  if(distance(point,u)<30||distance(point,u.patrolHome)>800||!walkable(point,arena)||!physicalLineClear(u,point,arena,22))continue;
  nearest=d;goal=point;
 }
 return goal;
}
export function choosePatrol(run,u,heroes,neighbors=[]){
 const {state,arena,random}=run,paths=state.exploration.patrols,now=state.time;
 const target=heroes.find(h=>h.id===u.focus);
 if(target&&visible(arena,u,target)){
  u.lastSeen={x:target.x,y:target.y,until:now+5};delete paths[u.id];return;
 }
 if(u.attack)return;
 if(u.lastSeen){
  if(u.lastSeen.until>now&&distance(u,u.lastSeen)>10){paths[u.id]=u.lastSeen;return;}
  if(paths[u.id]===u.lastSeen)delete paths[u.id];
  delete u.lastSeen;
 }
 // Residents wait inside / near their room before taking to the street.
 if(u.residentUntil>now&&!u.attack&&!target&&!([...run.noise.values()].some(e=>distance(e,u)<500))){paths[u.id]={x:u.x,y:u.y};return;}
 // An interior spawn gets an actual exit, not a direct order through a wall.
 if(u.patrolExit){
  if(distance(u,u.patrolExit)>30){paths[u.id]=u.patrolExit;return;}
  delete u.patrolExit;delete paths[u.id];
 }
 const bell=run.bellChallenges?.get(u.fixtureBell);
 if(bell&&!bell.reward&&distance(u,bell.point)>80){paths[u.id]=bell.point;return;}
 u.patrolHome??={x:u.x,y:u.y};
 // A noise attracts existing nearby idle shamblers, never creates new ones.
 // Limit reconsideration and travel so a fight cannot pull the whole map.
 if((u.noiseAt??0)<=now){
  // Event bells have their own bounded recruitment queue.
  const heard=[...run.noise.values()].filter(e=>e.kind!=='bell'&&distance(e,u)<=noiseRadius&&distance(e,u.patrolHome)<1200)
   .sort((a,b)=>distance(a,u)-distance(b,u)||b.time-a.time)[0];
  if(heard){
   const goal=shortGoal(run,u,heard);
   u.noiseAt=now+6;
   if(goal){paths[u.id]=goal;return;}
  }
 }
 if(paths[u.id]&&distance(u,paths[u.id])>=12)return;
 // Slow, bounded migration between adjacent occupied regions. No pursuit
 // of an unseen specific fighter; only a coarse occupied region center.
 if(!u.settlementResident&&(u.migrateAt??0)<=now){
  u.migrateAt=now+18+random()*12;
  const near=heroes.reduce((best,h)=>!best||distance(u,h)<distance(u,best)?h:best,null);
  if(near&&distance(u,near)>1100&&distance(u,near)<2100){
   const center={x:(Math.floor(near.x/1600)+.5)*1600,y:(Math.floor(near.y/1600)+.5)*1600};
   const goal=shortGoal(run,u,center,400);
   if(goal){paths[u.id]=goal;u.patrolHome={x:goal.x,y:goal.y};return;}
  }
 }
 if((u.wanderAt??0)>now){delete paths[u.id];return;}
 u.wanderAt=now+2+random()*4;
 u.drifting=false;
 if((u.driftAt??0)<=now){
  const goal=drift(run,u,neighbors);
  if(goal){
   u.drifting=true;u.driftAt=now+9;paths[u.id]=goal;return;
  }
 }
 for(let i=0;i<6;i++){
  const p=offset(u,random()*Math.PI*2,150+random()*300);
  if(distance(p,u.patrolHome)>800||!walkable(p,arena)||!physicalLineClear(u,p,arena,22))continue;
  paths[u.id]=p;return;
 }
 delete paths[u.id];
}

