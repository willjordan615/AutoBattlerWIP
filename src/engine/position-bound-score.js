// Candidate-local invariant score for the solo (no allied actors) case.
// The full original score is preserved operation-for-operation; the same
// function evaluates an optimistic field and an exact packed field.
import {distance,attackLine} from './geometry.js?v=engine-360-r16';
import {healthFraction} from './targeting.js?v=engine-360-r16';
import {terrainPositionValue} from './terrain-effects.js?v=engine-360-r16';
import {terrainDisplacementValue} from './terrain-tactics.js?v=engine-360-r16';
import {METRICS} from './config.js?v=engine-360-r16';
export function prepareBoundScore(state,u,target,p,st,context,d,old,risk,pressure,progress,hold,safety,projectedRisk,recovery,hasGoal,riskSensitivity){
 const w=u.chassis.weights;
 if(context.allies.length||context.threatenedAllies.length||context.yieldingAllies.length||context.coordinator||
  !METRICS.every(k=>Number.isFinite(w[k]||0)&&Math.abs(w[k]||0)<=100)||
  (w.threat||0)<0||(w.safety||0)<0||(w.isolation||0)<0||
  ![d,old,risk,pressure,progress,hold,safety,projectedRisk,recovery,riskSensitivity,st.range,st.speed].every(Number.isFinite))return null;
 const attack=d<=st.range&&attackLine(p,target,state.arena,st)?1:0;
 const kill=(1-healthFraction(target))*(attack?.9:.3),damage=attack?1:.12,dist=1-Math.min(1,d/300);
 const ally=1-Math.min(1,120/180),ability=(u.cd<=0&&attack?1:0)+(st.dash&&d>st.range&&d<st.range+100?.2:0);
 const range=1-Math.min(1,Math.abs(d-st.range*.85)/Math.max(35,st.range*.55));
 const cap=Math.max(145,st.range*.95),inertia=.08*(d<old?1:0)-.03*distance(u,p)/Math.max(1,st.speed);
 const ground=terrainPositionValue(state,u,p),push=terrainDisplacementValue(state,u,p,target,st);
 const goal=hasGoal?progress*.09*(1-.8*riskSensitivity):0,pr=3.5*safety*projectedRisk;
 if(![kill,damage,dist,ally,ability,range,cap,inertia,ground,push,goal,pr].every(Number.isFinite))return null;
 return f=>{
  let safe=Math.min(1,f.nearest/cap)-(f.threat+f.approachingThreat)*.55;
  safe-=.12*f.approachingThreat;safe-=1.5*risk;
  let score=0;
  score+=(w.kill||0)*(kill||0);score+=(w.damage||0)*(damage||0);
  score+=(w.threat||0)*(-f.pressure*.5||0);score+=(w.distance||0)*(dist||0);
  score+=(w.allyProximity||0)*(ally||0);score+=(w.safety||0)*(safe||0);
  score+=(w.protection||0)*0;score+=(w.ability||0)*(ability||0);
  score+=(w.isolation||0)*((f.isolated?.6:0)||0);score+=(w.preferredRange||0)*(range||0);
  for(let i=10;i<METRICS.length;i++)score+=(w[METRICS[i]]||0)*0;
  score+=inertia;const local=score+ground+push;
  return local-pressure*.09+goal+hold+pr+recovery+0;
 };
}
