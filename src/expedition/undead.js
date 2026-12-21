import {makeChassis,stats} from '../engine/stats.js?v=engine-360-r16';
import {STEP} from '../engine/config.js?v=engine-360-r16';
import {shamblerTarget,stepShambler} from '../engine/shambler-ai.js?v=engine-360-r16';
import {formation} from './travel.js?v=harvest1';
import {memberPosition,visible} from './cover.js?v=hunt1';

function actor(type,id,owner){
 const u={id,owner,type,chassis:makeChassis(type),facing:0,cd:0};
 u.hp=u.maxHp=stats(u).hp;
 return u;
}
export function encounter(arena,s,guards){
 const team=formation.map((f,i)=>actor(f.type,i,0));
 s.fighters=Object.fromEntries(team.map(u=>[u.type,u]));
 for(const [i,u] of guards.entries()){
  Object.assign(u,actor('bruiser',i+team.length,1));
  u.chassis.aiPolicy='shambler';
 }
 // Only individually spotted actors enter the melee solver. The contact
 // exception inside wheat still uses the full solid geometry for strikes.
 const physical={bounds:arena.bounds,obstacles:arena.obstacles};
 return {arena,team,guards,state:{arena:physical,time:0,nextAttackId:1,visualEvents:[]}};
}
export function stepUndead({arena,team,guards,state},s){
 state.time+=STEP;
 state.visualEvents.length=0;
 for(const [i,f] of formation.entries())Object.assign(team[i],memberPosition(s,f));
 let active=false;
 for(const u of guards){
  const seen=team.filter(f=>f.hp>0&&visible(arena,u,f));
  const target=shamblerTarget(state,u,seen);
  if(u.attack?.phase==='windup'&&u.attack.targetId!==target?.id)u.attack=null;
  u.cd=Math.max(0,u.cd-STEP);
  if(!target&&!u.attack){
   u.focus=u.moveTarget=u.shamblerRoute=null;u.walking=false;
   continue;
  }
  active=true;
  state.units=[u,...seen];
  const hits=[],x=u.x,y=u.y;
  stepShambler(state,u,stats(u),seen,STEP,hits);
  u.walking=x!==u.x||y!==u.y;
  u.stride=(u.stride||0)+Math.hypot(u.x-x,u.y-y);
  for(const hit of hits){
   if(hit.target!==target||!visible(arena,u,target))continue;
   target.hp=Math.max(0,target.hp-hit.damage);
  }
 }
 return active;
}
