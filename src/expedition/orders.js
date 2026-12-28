import {W,H,open} from './world.js?v=land1';
import {deploy,scale} from './travel.js?v=land1';
import {spotted,sightRadius} from './cover.js?v=land1';
import {physicalLineClear} from '../engine/navigation.js?v=engine-360-r16';

const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
export function contacts(b){
 return b.state.units.filter(u=>u.owner===1&&u.hp>0&&spotted(b.arena,b.team,u));
}
export function defended(b,seen=contacts(b)){
 if(b.stance==='Aggressive')return false;
 if(seen.some(u=>u.eventKind==='warden'||u.eventKind==='oracle'))return true;
 const strength=b.team.reduce((n,u)=>n+Math.max(0,u.hp)/u.maxHp,0);
 return seen.length>=(b.stance==='Defensive'?1:Math.max(2,Math.ceil(strength+1)));
}
// Guarded loot blocks a search, never an explicit rally or self-defense.
// Half of the standard 720-unit gameplay view. Camera settings are client-only.
const engagement={Defensive:90,Normal:216,Aggressive:360};
export function directive(b,mode){
 b.directive=mode;
 const forced=mode==='Flee'||mode==='Extract';
 if(forced){
  if(!('priorPolicy' in b))b.priorPolicy=b.state.objectivePolicy;
  b.state.objectivePolicy='travel-only';
  b.state.exploration.march=null;
 }else if('priorPolicy' in b){
  b.state.objectivePolicy=b.priorPolicy;
  delete b.priorPolicy;
 }
 for(const u of b.team){
  // A stance change must not cancel a counterattack already in progress.
  if(mode==='Extract'&&b.risk?.channels.has(u.id))continue;
  const range=engagement[b.stance]??engagement.Normal;
  u.orderRange=u.awarenessDistance=forced?0:mode==="Hold"||mode==="Avoid"?Math.min(115,range):range;
  if(forced){
   u.focus=null;u.terrainGoal=null;
   u.attack=null;u.cast=null;u.navigation=null;
  }
 }
}
export function nearestOpen(world,p){
 const tile=20*scale;
 const x=Math.floor(p.x/tile),y=Math.floor(p.y/tile);
 let best=null,cost=Infinity;
 for(let j=Math.max(0,y-2);j<=Math.min(H-1,y+2);j++)
  for(let i=Math.max(0,x-2);i<=Math.min(W-1,x+2);i++){
   const id=j*W+i;
   if(!open(world,id))continue;
   const delta=distance(deploy(id),p);
   if(delta<cost){best=id;cost=delta;}
  }
 return best;
}
export function escapePoint(b,world,preferred,seen=contacts(b)){
 if(!seen.length)return nearestOpen(world,preferred);
 const hero=b.team.find(u=>u.hp>0);
 let best=null,score=-Infinity;
 for(let i=0;i<16;i++){
  const angle=i*Math.PI/8;
  const id=nearestOpen(world,{x:hero.x+Math.cos(angle)*1200,y:hero.y+Math.sin(angle)*1200});
  if(id==null)continue;
  const p=deploy(id);
  const separation=Math.min(...seen.map(e=>distance(e,p)));
  const clear=physicalLineClear(hero,p,b.arena,20);
  const value=separation-.18*distance(p,preferred)+(clear?300:0);
  if(value>score){score=value;best=id;}
 }
 return best??nearestOpen(world,preferred);
}

// Evaluate only direct threats. A shot calls its victim into combat even
// outside defensive sight. Travel orders never acquire combat targets.
export function respondToPressure(b,world){
 const {time,units,exploration:{goals}}=b.state;
 for(const u of b.team){
  if(u.hp<=0)continue;
  // Each arrival releases just that fighter from forced travel. Keep the
  // gate waypoint so normal combat steering brings them back after a fight.
  const atGate=b.directive==='Extract'&&b.risk?.channels.has(u.id);
  u.extractionRun=b.directive==='Flee'||(b.directive==='Extract'&&!atGate);
  if(atGate)u.orderRange=engagement[b.stance]??engagement.Normal;
  const hurt=u.lastFieldHp>u.hp;
  u.lastFieldHp=u.hp;
  if(!u.extractionRun){
   if(hurt||units.some(e=>e.owner!==u.owner&&e.hp>0&&e.attack?.targetId===u.id)){
    u.guardUntil=time+2;
   }
   if(u.orderRange!=null)u.awarenessDistance=u.guardUntil>time?sightRadius:u.orderRange;
   continue;
  }
  const goal=goals[u.id];
  if(b.directive==='Extract'){
   if(hurt)u.navigation=null;
   continue;
  }
  if(goal&&distance(u,goal)>48&&!hurt)continue;
  if(time<(u.nextEvasion??0))continue;
  const threats=units.filter(e=>e.owner!==u.owner&&e.hp>0&&distance(e,u)<360&&(e.focus===u.id||e.attack?.targetId===u.id));
  if(!hurt&&!threats.length)continue;
  // A runner at the waypoint must not wait there under attack.
  const id=escapePoint({...b,team:[u]},world,goal||u,threats.length?threats:contacts(b));
  if(id!=null&&distance(u,deploy(id))>48){
   goals[u.id]=deploy(id);u.navigation=null;u.nextEvasion=time+1;
  }
 }
}
