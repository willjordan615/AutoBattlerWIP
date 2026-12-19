import {tradeThroughPatch} from './ground-commitment.js?v=engine-360-r16';
import {arenaRight,arenaBottom} from './world-bounds.js?v=engine-360-r16';
// Shared environmental objective candidates. Assess actual ground exposure,
// attack access and allied capability, not just distance to a destination.
import {distance,clamp,attackLine,clearLine} from './geometry.js?v=engine-360-r16';
import {radiusOf} from './config.js?v=engine-360-r16';
import {stats} from './stats.js?v=engine-360-r16';
import {navigationPath,physicalLineClear} from './navigation.js?v=engine-360-r16';
import {runtimeTerrainLayers,terrainContains} from './terrain.js?v=engine-360-r16';
import {groundDanger} from './terrain-mobility.js?v=engine-360-r16';
import {forecastWalk} from './terrain-route.js?v=engine-360-r16';
const copy=p=>({x:p.x,y:p.y});
export const terrainTeamworkEnabled=s=>s.terrainTeamwork!==false&&(s.objectivePolicy??'unified-v2')==='unified-v2';
const dangerousMap=s=>s.arena.terrain?.some(o=>o.tags?.includes('damage')||o.properties?.damagePerSecond>0)||s.zones?.some(z=>!z.slow&&z.dps>0);
const access=(s,u,p,e,st)=>e&&e.hp>0&&distance(p,e)<=st.range&&attackLine(p,e,s.arena,st);
const legal=(s,u,p)=>{const r=radiusOf(u)+3;return p.x>=20+r&&p.x<=arenaRight(s.arena)-r&&p.y>=20+r&&p.y<=arenaBottom(s.arena)-r&&physicalLineClear(p,p,s.arena,r,true);};
const inReach=(s,u,enemies)=>enemies.some(e=>access(s,u,u,e,stats(u)));
export function hazardPosition(state,u,target,st,enemies,goal=null){
 if(!terrainTeamworkEnabled(state)||(!target&&!goal)||!dangerousMap(state))return null;
 const current=groundDanger(state,u,u,1),targetHarm=target?groundDanger(state,u,target,1):0;
 // Unopposed travelers already have a destination. Crossing damage alone
 // never replaces it with a sidestep unless the route is fatal or ends in harm.
 if(!target&&current>=1&&groundDanger(state,u,goal,1)===0){
  const path=u.navigation?.travelGoal&&distance(u.navigation.travelGoal,goal)<1&&u.navigation.path?.length?
   u.navigation.path:navigationPath(u,goal,state.arena,radiusOf(u)+3);
  if(path&&forecastWalk(state,u,path).damage<u.hp)return null;
 }
 if(current<1&&targetHarm<1)return null;
 const ownAccess=access(state,u,u,target,st);
 if(ownAccess&&(current<1||tradeThroughPatch(state,u,target,st)))return null;
 // A quick finishing attack can be a rational cost, but not at critical HP.
 if(current>=1&&ownAccess&&u.cd<=0&&target.hp<=Math.max(1,st.damage-stats(target).defense)&&current<u.hp*.12)return null;
 const r=radiusOf(u)+3,points=[];
 const offer=(x,y)=>points.push({x:clamp(x,20+r,arenaRight(state.arena)-r),y:clamp(y,20+r,arenaBottom(state.arena)-r)});
 if(current>=1){
  for(const o of runtimeTerrainLayers(state.arena)?.regions||[]){
   if(!o.damagePerSecond||!terrainContains(u,o))continue;
   const pad=3;
   offer(o.x-pad,u.y);offer(o.x+o.w+pad,u.y);offer(u.x,o.y-pad);offer(u.x,o.y+o.h+pad);
  }
  for(const gap of [24,50,90])for(let i=0;i<8;i++){const a=i*Math.PI/4;offer(u.x+Math.cos(a)*gap,u.y+Math.sin(a)*gap);}
 }
 // Search legal positions with actual attack access around the chosen
 // opponent. Ranged units should fire from the bank instead of entering fire.
 if(target)for(const reach of [st.range*.82,st.range*.97]){
  const a=Math.atan2(u.y-target.y,u.x-target.x);
  for(const off of [0,.45,-.45,.9,-.9,1.5,-1.5,Math.PI])offer(target.x+Math.cos(a+off)*reach,target.y+Math.sin(a+off)*reach);
 }
 let best=null,emergency=null;
 for(const p of points){
  if(distance(u,p)>st.speed*3+10||!legal(state,u,p)||groundDanger(state,u,p,1.2)>=.5)continue;
  const canAttack=access(state,u,p,target,st);
  if(current<1&&!canAttack)continue;
  const path=physicalLineClear(u,p,state.arena,r,true)?[p]:navigationPath(u,p,state.arena,r);
  if(!path)continue;
  const f=forecastWalk(state,u,path);
  if(!Number.isFinite(f.seconds)||f.seconds>3||f.damage>=u.hp)continue;
  // If every exit is costly, prefer a survivable exit to certain death.
  // Keep the original margin on ordinary approaches and attack positions.
  if(f.damage>=u.hp*.7){
   if(current>=u.hp&&(!emergency||f.damage<emergency.forecastDamage))
    emergency={point:p,rank:0,canAttack,forecastDamage:f.damage};
   continue;
  }
  const rank=(canAttack?2.2:0)-f.seconds*.85-f.damage/Math.max(5,u.hp)*4;
  if(!best||rank>best.rank)best={point:p,rank,canAttack,forecastDamage:f.damage};
 }
 best??=emergency;
 if(!best){
  // If no safe attack position exists, a brief hold may draw a pursuing
  // enemy out of harmful terrain. Never wait under an available attack.
  const old=u.objectivePlan,started=old?.kind==='hazard-hold'?old.started:state.time;
  if(current<1&&targetHarm>=1&&target.focus===u.id&&
     !enemies.some(e=>access(state,e,e,u,stats(e)))&&
     !(u.hazardHoldCooldown>state.time)&&state.time-started<1.25)
   return {kind:'hazard-hold',point:copy(u),started,score:2.2};
  return null;
 }
 // Escaping damage is a high priority; safe attack positions also compete
 // with ordinary pursuit rather than overriding a useful attack.
 return {kind:'hazard-position',point:best.point,score:current>=1?5+Math.min(4,current/Math.max(5,u.hp)*12)+best.rank:2.5+best.rank,forecastDamage:best.forecastDamage};
}
function lookAhead(u,path,max=85){
 let a=u,left=max;
 for(const b of path){const d=distance(a,b);if(d>left)return {x:a.x+(b.x-a.x)*left/d,y:a.y+(b.y-a.y)*left/d};left-=d;a=b;}
 return a;
}
export function wakeTeamProposal(state,u,st,enemies,goal){
 if(!terrainTeamworkEnabled(state)||!goal||distance(u,goal)<48||!dangerousMap(state)||u.chassis.passives.includes('wake')||inReach(state,u,enemies))return null;
 const allies=state.units.filter(a=>a!==u&&a.hp>0&&a.owner===u.owner&&a.chassis.passives.includes('wake')&&distance(a,u)<125&&clearLine(a,u,state.arena));
 if(!allies.length)return null;
 const r=radiusOf(u)+3,path=physicalLineClear(u,goal,state.arena,r,true)?[goal]:navigationPath(u,goal,state.arena,r);
 if(!path?.length)return null;
 const next=lookAhead(u,[path[0]]),d=distance(u,next);
 const damage=forecastWalk(state,u,[next]).damage;
 if(d<5||!Number.isFinite(damage)||damage<1)return null;
 const dx=(next.x-u.x)/d,dy=(next.y-u.y)/d;
 const along=p=>(p.x-u.x)*dx+(p.y-u.y)*dy;
 const across=p=>Math.abs((p.x-u.x)*dy-(p.y-u.y)*dx);
 const old=u.objectivePlan;
 // Only use real, unexpired trails that can be reached in time. Follow
 // a progressing carrier rather than treating it as an unconditional shield.
 const patches=(state.zones||[]).filter(z=>z.slow&&z.owner===u.owner&&allies.includes(z.source)&&along(z)>5&&along(z)<70&&across(z)<34&&legal(state,u,z)&&physicalLineClear(u,z,state.arena,r,true)&&z.until>state.time+distance(u,z)/Math.max(1,st.speed)+.08&&distance(z,z.source)>radiusOf(u)+radiusOf(z.source)+3);
 patches.sort((a,b)=>along(b)-along(a));
 if(patches.length){
  const p=patches[0],f=forecastWalk(state,u,[p]);
  if(f.damage<Math.min(3,u.hp*.1))return {kind:'wake-follow',allyId:p.source.id,point:copy(p),score:2.4,forecastDamage:f.damage};
 }
 // A short safe wait lets a slower carrier pass. No circular waiting:
 // Wake carriers never wait for their own trail, and failed waits cool down.
 if(groundDanger(state,u,u,1)>=.5||enemies.some(e=>access(state,e,e,u,stats(e)))||(u.wakeWaitCooldown||0)>state.time)return null;
 const ally=allies.filter(a=>along(a)<-8&&along(a)>-85&&across(a)<45&&
  (a.navigation?.travelGoal||a.objectivePlan?.kind==='travel'||a.objectivePlan?.kind==='engage')&&
  distance(a,next)<distance(u,next)+85).sort((a,b)=>distance(a,u)-distance(b,u)||a.id-b.id)[0];
 if(!ally)return null;
 const started=old?.kind==='wake-wait'?old.started:state.time;
 if(state.time-started>=1.35)return null;
 // Only wait at the crossing itself, not for a distant speculative hazard.
 const near=lookAhead(u,[path[0]],32);
 if(forecastWalk(state,u,[near]).damage<.4)return null;
 return {kind:'wake-wait',point:copy(u),allyId:ally.id,started,score:2.25};
}
// Shared goal-following context, not an imposed formation. A leading
// fighter can briefly let a visible traveling ally catch up.
export function rallyTravelProposal(state,u,st,enemies,goal){
 if(!terrainTeamworkEnabled(state)||!goal||enemies.length||distance(u,goal)<70||
    groundDanger(state,u,u,1)>=.5||u.rallyTravelCooldown>state.time)return null;
 const allies=state.units.filter(a=>a!==u&&a.hp>0&&a.owner===u.owner&&distance(u,a)>95&&distance(u,a)<150&&clearLine(u,a,state.arena));
 if(!allies.length)return null;
 const r=radiusOf(u)+3,route=physicalLineClear(u,goal,state.arena,r,true)?[goal]:navigationPath(u,goal,state.arena,r);
 if(!route?.length)return null;
 const d=distance(u,route[0]);if(d<10)return null;
 const dx=(route[0].x-u.x)/d,dy=(route[0].y-u.y)/d;
 const ally=allies.find(a=>{
  const ag=a.objectivePlan?.contextGoal||a.navigation?.travelGoal||state.exploration?.goals?.[a.id];
  const along=(a.x-u.x)*dx+(a.y-u.y)*dy;
  const across=Math.abs((a.x-u.x)*dy-(a.y-u.y)*dx);
  return ag&&distance(ag,goal)<100&&along<-80&&across<70&&
   (a.objectivePlan?.kind==='travel'||a.objectivePlan?.kind==='recover'||a.navigation?.travelGoal);
 });
 if(!ally)return null;
 const started=u.objectivePlan?.kind==='rally-wait'?u.objectivePlan.started:state.time;
 if(state.time-started>=.9)return null;
 return {kind:'rally-wait',point:copy(u),allyId:ally.id,started,score:1.45};
}
export function teamTerrainEnded(state,u,previous,next){
 if(previous?.kind==='hazard-hold'&&next?.kind!=='hazard-hold')u.hazardHoldCooldown=state.time+2;
 if(previous?.kind==='rally-wait'&&next?.kind!=='rally-wait')u.rallyTravelCooldown=state.time+2.5;
 if(previous?.kind==='wake-wait'&&next?.kind!=='wake-wait'&&next?.kind!=='wake-follow')u.wakeWaitCooldown=state.time+2.5;
}
