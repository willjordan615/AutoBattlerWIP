// Experimental FFA-only planner. The engine consumes candidate hints, never
// GPU decisions. Frozen pre-tick rows and fixed-point ranking intentionally
// differ from sequential Balanced; CPU and GPU use the same integer contract.
import {stats} from './stats.js?v=engine-360-r16';
import {STEP} from './config.js?v=engine-360-r16';
import {attackLine} from './geometry.js?v=engine-360-r16';

export const STRIDE=22, CANDIDATES=8, OUTPUT_STRIDE=8, MAX_ACTORS=1500;
const Q=1024,W=256,weights=['kill','damage','threat','distance','safety','preferredRange','opportunist','pursuer','challenger'];
const div=(a,b)=>Math.trunc(a/b),clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const plans=new WeakMap();

export function packTargetFrame(state){
 const units=state.units,n=units.length;
 if(state.exploration||state.workloadPolicy?.mode!=='balanced'||state.workloadPolicy.owners||n>MAX_ACTORS||n<=CANDIDATES)return null;
 const ordinals=new Map(),owners=new Set();
 for(let i=0;i<n;i++){
  const u=units[i],w=u.chassis.weights;
  if(owners.has(u.owner)||ordinals.has(u.id)||u.summonedBy!=null||u.chassis.aiPolicy||w.matchElimination||w.roundElimination||w.underdog)return null;
  owners.add(u.owner);ordinals.set(u.id,i);
 }
 const data=new Int32Array(n*STRIDE);
 for(let i=0;i<n;i++){
  const u=units[i],s=stats(u),w=u.chassis.weights,at=i*STRIDE;
  const row=[u.x,u.y,u.hp,u.maxHp,s.damage,s.defense,s.range,s.rate,u.cd||0,u.intent?.x||0,u.intent?.y||0,...weights.map(k=>w[k]||0)];
  // Explicit bounds keep all signed products in the integer contract safe.
  if(row.some(x=>!Number.isFinite(x))||u.x<0||u.y<0||u.x>16000||u.y>16000||u.maxHp<=0||s.damage<0||s.damage>500||s.defense<0||s.defense>500||s.range<0||s.range>1000||s.rate<=0||s.rate>100||Math.abs(u.intent?.x||0)>2||Math.abs(u.intent?.y||0)>2||weights.some(k=>Math.abs(w[k]||0)>8))return null;
  data.set([Math.round(u.x),Math.round(u.y),Number(u.hp>0&&!(u.stasisUntil>state.time+STEP)),
   ordinals.get(u.focus)??-1,Math.round(clamp(u.hp/u.maxHp,0,1)*Q),
   Math.round(s.damage*W),Math.round(s.defense*W),Math.round(s.range),
   Math.max(100,Math.round(s.rate*1000)),Math.round(clamp(u.cd||0,0,100)*1000),
   Math.round((u.intent?.x||0)*W),Math.round((u.intent?.y||0)*W),
   Number(u.disengageUntil>state.time+STEP),...weights.map(k=>Math.round((w[k]||0)*W))],at);
 }
 return {data,units:units.slice(),ordinals,n,tick:state.tick+1};
}

// Integer division rounds toward zero, exactly as WGSL i32 division.
export function rankCandidate(data,a,b,d){
 const ratio=data[b+4],damage=data[a+5],range=data[a+7];
 const access=d<=range?410:div(126*Math.max(0,Math.max(35,div(range,2))-(d-range)),Math.max(35,div(range,2)));
 const efficiency=clamp(div(Math.max(W,damage-data[b+6])*Q,Math.max(W,damage)),0,Q);
 const threat=div(data[b+5]*4,30)+(data[b+3]===a/STRIDE?512:0);
 const dist=div(d*Q,500),preferred=Q-div(Math.abs(d-range)*Q,500);
 const opportunity=clamp(div(data[b+9]*Q,data[b+8]),0,Q);
 const pursuer=data[b+12]?Q:Math.max(0,div((data[b+10]*(data[b]-data[a])+data[b+11]*(data[b+1]-data[a+1]))*4,Math.max(1,d)));
 return data[a+13]*(Q-ratio)+data[a+14]*div(access*(768+div(efficiency,4)),Q)+
  data[a+15]*threat+data[a+16]*(Q-dist)+data[a+17]*dist+data[a+18]*preferred+
  data[a+19]*opportunity+data[a+20]*pursuer+data[a+21]*ratio+(data[a+3]===b/STRIDE?52429:0);
}

// All variants share the same integer row kernel, including tie ordering.
export function writeTargetRow(frame,i,out,offset=i*OUTPUT_STRIDE,scores=new Int32Array(CANDIDATES)){
 const {data,n}=frame,a=i*STRIDE;
 out.fill(-1,offset,offset+OUTPUT_STRIDE);if(!data[a+2])return;
 scores.fill(-2147483647);
 for(let j=0;j<n;j++){
  const b=j*STRIDE;if(i===j||!data[b+2])continue;
  const dx=data[b]-data[a],dy=data[b+1]-data[a+1],d2=dx*dx+dy*dy;
  const score=rankCandidate(data,a,b,Math.floor(Math.sqrt(d2)));
  if(score<=scores[CANDIDATES-1])continue;
  let k=CANDIDATES-1;
  while(k>0&&score>scores[k-1]){scores[k]=scores[k-1];out[offset+k]=out[offset+k-1];k--;}
  scores[k]=score;out[offset+k]=j;
 }
}
export function cpuTargetBatch(frame){
 const out=new Int32Array(frame.n*OUTPUT_STRIDE),scores=new Int32Array(CANDIDATES);
 for(let i=0;i<frame.n;i++)writeTargetRow(frame,i,out,i*OUTPUT_STRIDE,scores);
 return out;
}
export function cpuTargetRows(frame,rows){
 const out=new Int32Array(rows.length*OUTPUT_STRIDE),scores=new Int32Array(CANDIDATES);
 for(let i=0;i<rows.length;i++)writeTargetRow(frame,rows[i],out,i*OUTPUT_STRIDE,scores);
 return out;
}
export function installTargetBatch(state,frame,result,fieldResult=null,adaptive=null){
 if(frame.tick!==state.tick+1||result.length!==frame.n*OUTPUT_STRIDE)return null;
 const plan={...frame,result,fieldResult,adaptive,uses:0,fallbacks:0,fieldUses:0,fieldSweeps:0,fieldFallbacks:0,fieldSamples:0,eligibleCount:frame.units.reduce((n,_,i)=>n+frame.data[i*STRIDE+2],0)};plans.set(state,plan);return plan;
}
export function currentTargetBatch(state){return plans.get(state);}
export function clearTargetBatch(state){plans.delete(state);}

// Keep real attack alternatives, current target, nearest and wounded live. Missing/new roster
// members, new eligibility, or too few legal finalists use the established
// sequential ranker instead. Final scoring and emergency logic stay on CPU.
export function batchedFinalists(state,u,enemies,context,policy,scoreFor){
 const p=plans.get(state);if(!p)return null;
 const fail=()=>{p.fallbacks++;return null;};
 const i=p.ordinals.get(u.id);
 if(p.tick!==state.tick||i===undefined||p.units[i]!==u||!p.data[i*STRIDE+2]||state.units.length!==p.n||policy.shortlist!==CANDIDATES||context.allies.length)return fail();
 const legal=new Set(),accessible=[];let current=null,nearest=null,wounded=null,nearestD=Infinity,woundedRatio=Infinity;
 for(const e of enemies){
  const j=p.ordinals.get(e.id);
  if(j===undefined||p.units[j]!==e||!p.data[j*STRIDE+2])return fail();
  legal.add(e);if(e.id===u.focus)current=e;
  const dx=e.x-u.x,dy=e.y-u.y,d2=dx*dx+dy*dy,ratio=Math.max(0,Math.min(1,e.hp/e.maxHp));
  if(d2<nearestD){nearestD=d2;nearest=e;}
  if(ratio<woundedRatio){woundedRatio=ratio;wounded=e;}
  if(Math.abs(dx)>context.st.range||Math.abs(dy)>context.st.range)continue;
  const d=Math.hypot(dx,dy);if(d>context.st.range||!attackLine(u,e,state.arena,context.st))continue;
  const score=scoreFor(e,d);if(!Number.isFinite(score))return fail();
  let at=accessible.length;while(at>0&&score>accessible[at-1].score)at--;
  if(at<2){accessible.splice(at,0,{e,score});if(accessible.length>2)accessible.pop();}
 }
 p.adaptive?.ensureTarget(i);
 const row=p.result.subarray(i*OUTPUT_STRIDE,(i+1)*OUTPUT_STRIDE),chosen=new Set();
 const add=e=>{if(e&&legal.has(e)&&chosen.size<CANDIDATES)chosen.add(e);};
 const pick=k=>p.units[row[k]];
 add(current);for(const {e} of accessible)add(e);
 add(pick(0));add(nearest);add(wounded);add(pick(1));
 for(let k=0;k<CANDIDATES;k++)add(pick(k));
 if(chosen.size<Math.min(enemies.length,CANDIDATES))return fail();
 p.uses++;return enemies.filter(e=>chosen.has(e));
}
