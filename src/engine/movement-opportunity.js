import {arenaRight,arenaBottom} from './world-bounds.js?v=engine-360-r16';
// Production Disengage appraisal: compare a short, legal retreat with
// ordinary movement and attack access. No random choices.
import {stats} from './stats.js?v=engine-360-r16';
import {radiusOf} from './config.js?v=engine-360-r16';
import {distance,clearLine,attackLine,clamp,rectHit} from './geometry.js?v=engine-360-r16';
import {combatJudgmentEnabled} from './combat-judgment.js?v=engine-360-r16';
import {perceivedOpponents} from './exploration.js?v=engine-360-r16';
const knownOpponents=(state,u)=>combatJudgmentEnabled(state,u)?perceivedOpponents(state,u):state.units.filter(e=>e.hp>0&&e.owner!==u.owner);

export function movementOpportunity(state,u,target,st,point,travel,{bonus=false,enemies=knownOpponents(state,u)}={}){
 const horizon=Math.min(.75,Math.max(.2,travel));
 const pressure=p=>enemies.reduce((sum,e)=>{
  const es=stats(e),intent=e.intent||{x:0,y:0};
  const future={x:clamp(e.x+intent.x*es.speed*horizon,20+es.radius,arenaRight(state.arena)-es.radius),
   y:clamp(e.y+intent.y*es.speed*horizon,20+es.radius,arenaBottom(state.arena)-es.radius)};
  const q=clearLine(e,future,state.arena,es.radius)?future:e;
  const exposure=v=>attackLine(v,p,state.arena,es)?clamp((es.range+18-distance(v,p))/36,0,1):0;
  const readiness=e.attack?.phase==='windup'?1:clamp(1-Math.max(0,e.cd||0)/Math.max(.2,es.rate),.25,1);
  return sum+Math.max(exposure(e)*.65,exposure(q))*readiness*Math.max(1,es.damage-st.defense)/Math.max(15,u.hp);
 },0);
 const before=pressure(u),after=pressure(point);
 const access=p=>enemies.some(e=>distance(p,e)<=st.range&&attackLine(p,e,state.arena,st));
 const gap=target?Math.max(0,distance(point,target)-st.range):0;
 const reentry=target&&attackLine(point,target,state.arena,st)?gap/Math.max(1,st.speed):.75;
 const lostTime=Math.max(0,travel+reentry-Math.max(0,u.cd));
 const finish=target&&target.hp<=Math.max(1,st.damage-stats(target).defense)&&access(u);
 const benefit=(before-after)*4+(bonus?.32:0)+(!access(u)&&access(point)?.16:0)
  -lostTime*.6-(access(u)&&!access(point)?.10:0)-(finish?.4:0);
 return {benefit,before,after,lostTime};
}

export function conditionalDisengage(state,u,target,st){
 if(!target||target.hp<=0||u.tauntedUntil>state.time)return 0;
 const r=radiusOf(u)+3,rate=st.speed*(1+Math.min(.35,Math.max(0,u.chassis.mods.disengage-1)*.1));
 const duration=Math.min(.5,Math.max(0,u.cd-.08));
 if(duration<.16)return 0;
 const enemies=knownOpponents(state,u);
 const nearest=enemies.slice().sort((a,b)=>distance(u,a)-distance(u,b)||a.id-b.id)[0];
 if(!nearest)return 0;
 const away=Math.atan2(u.y-nearest.y,u.x-nearest.x);
 let best=null;
 for(const offset of [0,.45,-.45,.9,-.9,1.4,-1.4]){
  const a=away+offset,dir={x:Math.cos(a),y:Math.sin(a)};
  for(const time of [duration,Math.min(duration,.25)]){
   const point={x:u.x+dir.x*rate*time,y:u.y+dir.y*rate*time};
   if(point.x<20+r||point.x>arenaRight(state.arena)-r||point.y<20+r||point.y>arenaBottom(state.arena)-r||
    !clearLine(u,point,state.arena,r)||state.arena.obstacles.some(o=>rectHit(point.x,point.y,r,o)))continue;
   if(state.units.some(v=>v!==u&&v.hp>0&&distance(point,v)<r+radiusOf(v)))continue;
   const value=movementOpportunity(state,u,target,st,point,time,{enemies});
   if(value.before-value.after<.045||value.lostTime>.15||value.benefit<.12)continue;
   if(!best||value.benefit>best.benefit)best={...value,time,dir};
  }
 }
 return best||0;
}
