import {capabilityPolicy,hasReasoning} from './reasoning-capabilities.js?v=engine-360-r16';
// Experimental in-game tactical dispositions. Proposals are ranked with all
// other objectives and executed through the existing shared goal steering.
import {distance,clamp,attackLine,clearLine} from './geometry.js?v=engine-360-r16';
import {stats} from './stats.js?v=engine-360-r16';
import {radiusOf} from './config.js?v=engine-360-r16';
import {navigationPath,physicalLineClear} from './navigation.js?v=engine-360-r16';
import {forecastWalk} from './terrain-route.js?v=engine-360-r16';
import {groundDanger} from './terrain-mobility.js?v=engine-360-r16';
export const tacticalProfilesEnabled=s=>(s.objectivePolicy??'unified-v2')==='unified-v2'&&s.experimentalTactics!==false&&(s.aiExperiment??'production')==='production';
export const profileCopies=(u,k)=>Math.min(3,u.chassis.tactics?.[k]||(k==='opportunist'?u.chassis.weights?.opportunist||0:0));
const exposed=(state,u,p,enemies,forecast=0)=>enemies.some(e=>{
 const st=stats(e);
 const d=distance(p,e);
 const approaching=e.focus===u.id?st.speed*forecast:0;
 return d<=st.range+approaching+6&&attackLine(e,p,state.arena,st);
});
const safePoint=(s,u,p,enemies)=>groundDanger(s,u,p,1)<=0&&!exposed(s,u,p,enemies,.4);
function candidatePoints(state,u,enemies){
 const r=radiusOf(u)+3,points=[];
 // Search nearby spaces and existing obstacle cover. No mode-specific zones.
 for(const length of [70,130,200])for(let i=0;i<8;i++){
  const angle=i*Math.PI/4;
  points.push({x:clamp(u.x+Math.cos(angle)*length,20+r,700-r),y:clamp(u.y+Math.sin(angle)*length,20+r,500-r)});
 }
 for(const o of state.arena.obstacles||[]){
  points.push({x:o.x-r-8,y:o.y+o.h/2},{x:o.x+o.w+r+8,y:o.y+o.h/2},{x:o.x+o.w/2,y:o.y-r-8},{x:o.x+o.w/2,y:o.y+o.h+r+8});
 }
 return points.filter(p=>p.x>=20+r&&p.x<=700-r&&p.y>=20+r&&p.y<=500-r&&safePoint(state,u,p,enemies));
}
function recoveryProposal(state,u,st,enemies,n){
 if(!u.chassis.passives.includes('regen')||u.hp/u.maxHp>.72)return null;
 const old=u.objectivePlan;
 const missing=u.maxHp-u.hp,active=old?.kind==='recuperate';
 // Only choose recovery when there is genuine room to recover. Do not run
 // endlessly from the sole opponent or preserve an unproductive last survivor.
 const contested=enemies.some(e=>e.focus!=null&&e.focus!==u.id&&state.units.some(a=>a.id===e.focus&&a.hp>0));
 const allies=state.units.some(a=>a!==u&&a.hp>0&&a.owner===u.owner);
 // A faster fighter can also shed an opponent's attention when a different
 // hostile faction is already approaching that pursuer.
 const relief=enemies.some(e=>e.focus===u.id&&st.speed>stats(e).speed*1.12&&enemies.some(a=>a!==e&&a.owner!==e.owner&&a.focus===e.id&&distance(a,e)<stats(a).range+stats(a).speed*1.2&&clearLine(a,e,state.arena)));
 if(!contested&&!allies&&!relief&&(!active||exposed(state,u,u,enemies,.6)))return null;
 if((u.recuperationCooldown||0)>state.time)return null;
 if(state.time>=((active?old.started:state.time)+7))return null;
 if(active&&safePoint(state,u,old.point,enemies)){
  return {...old,score:2.7+missing/u.maxHp+n*.25};
 }
 let best=null;
 for(const p of [u,...candidatePoints(state,u,enemies)]){
  if(!safePoint(state,u,p,enemies))continue;
  const r=radiusOf(u)+3;
  const path=physicalLineClear(u,p,state.arena,r,true)?[p]:navigationPath(u,p,state.arena,r);
  if(!path)continue;
  const f=forecastWalk(state,u,path);
  if(f.seconds>3.5||f.damage>=Math.min(u.hp*.25,5))continue;
  const score=2.4+missing/u.maxHp*1.2+n*.22-f.seconds*.35-f.damage*.2;
  if(!best||score>best.score)best={kind:'recuperate',point:{x:p.x,y:p.y},score,started:active?old.started:state.time};
 }
 return best;
}
// Only observe independently engaged hostile factions; proximity alone
// is insufficient. The profile cannot invent knowledge outside perception.
function opportunismProposal(state,u,st,enemies,n){
 const engaged=enemies.filter(e=>enemies.some(other=>other!==e&&other.owner!==e.owner&&
   e.focus===other.id&&distance(e,other)<=stats(e).range+Math.max(10,stats(e).speed*.85)&&attackLine(e,other,state.arena,stats(e))&&
   (e.attack||other.focus===e.id)));
 if(!engaged.length||exposed(state,u,u,enemies,.6)||groundDanger(state,u)>0)return null;
 if(enemies.some(e=>e.focus===u.id&&distance(u,e)<=stats(e).range+stats(e).speed*.8&&attackLine(e,u,state.arena,stats(e))))return null;
 // The window closes when a target is weak or when any safe productive
 // attack becomes available. It never delays an isolated duel.
 if(engaged.some(e=>e.hp/e.maxHp<=.45||e.hp<=Math.max(1,st.damage-stats(e).defense)))return null;
 if(enemies.some(e=>distance(u,e)<=st.range&&attackLine(u,e,state.arena,st)))return null;
 const old=u.objectivePlan,active=old?.kind==='observe';
 if((u.observeCooldown||0)>state.time||active&&state.time>=old.started+3+n*.5)return null;
 const closest=Math.min(...engaged.map(e=>distance(u,e)));
 if(closest>st.range+220)return null;
 return {kind:'observe',point:{x:u.x,y:u.y},score:1.9+n*.27,started:active?old.started:state.time};
}
// Prefer a weakened actor who is currently occupied with an independently
// hostile faction. This augments, never replaces, the drafted target weights.
export function opportunismValue(state,u,e){
 const n=profileCopies(u,'opportunist')||(capabilityPolicy(state)&&hasReasoning(state,u,'rivalAssessment')?1:0);
 if(!n||!tacticalProfilesEnabled(state)||e.hp/e.maxHp>.55)return 0;
 const other=state.units.find(a=>a.hp>0&&a.id===e.focus&&a.owner!==e.owner&&a.owner!==u.owner);
 if(!other||!clearLine(u,other,state.arena)||state.exploration&&distance(u,other)>(u.awarenessDistance??state.exploration.awarenessDistance??200))return 0;
 if(distance(e,other)>stats(e).range+10||!attackLine(e,other,state.arena,stats(e)))return 0;
 return Math.min(1.5,n*.5)*(1-e.hp/e.maxHp);
}
export function tacticalProfileProposals(state,u,st,enemies){
 if(!tacticalProfilesEnabled(state))return [];
 const result=[],rec=profileCopies(u,'recuperation')||(capabilityPolicy(state)&&hasReasoning(state,u,'recoveryAssessment')?1:0),opp=profileCopies(u,'opportunist');
 if(rec){const p=recoveryProposal(state,u,st,enemies,rec);if(p)result.push(p);}
 if(opp){const p=opportunismProposal(state,u,st,enemies,opp);if(p)result.push(p);}
 return result;
}
export function profileObjectiveEnded(state,u,previous,next){
 if(previous?.kind===next?.kind)return;
 if(previous?.kind==='recuperate')u.recuperationCooldown=state.time+3;
 if(previous?.kind==='observe')u.observeCooldown=state.time+4;
}
