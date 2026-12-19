// A bounded presentation-only replay of actual final combat snapshots. Never
// advance, clone, or restore the simulation RNG or authoritative match state.
import {replayRenderBattle} from './render-interpolation.js?v=2026-12-18-movement-efficiency-6114';
export const REPLAY_SECONDS=1.0,ROUND_REPLAY_SECONDS=.6,REPLAY_RATE=.5,CELEBRATION_MS=950,GRAND_CELEBRATION_MS=1500;
function focusOf(subjects){
 if(!subjects.length)return {x:360,y:260,spreadX:720,spreadY:520};
 const xs=subjects.map(u=>u.x),ys=subjects.map(u=>u.y);
 return {x:(Math.min(...xs)+Math.max(...xs))/2,y:(Math.min(...ys)+Math.max(...ys))/2,spreadX:Math.max(...xs)-Math.min(...xs),spreadY:Math.max(...ys)-Math.min(...ys)};
}
function unitSnapshot(u){
 return {...u,attack:u.attack?{...u.attack}:null,intent:u.intent?{...u.intent}:null,effects:{...u.effects},mobilityCd:{...u.mobilityCd},reactionCd:{...u.reactionCd}};
}
// Short presentation-only shuffle into a shared palm contact. The replay
// snapshot remains immutable. Reject obstructed or crowded destinations.
export function pairVictoryHighFives(units,winner,handPoint,obstacles=[]){
 const live=units.filter(u=>u.hp>0&&u.owner===winner),candidates=[];
 const radius=u=>u.r||({bruiser:15,rogue:11,ranged:11}[u.type]||11);
 const blocked=(a,b,pad=0)=>obstacles.some(o=>Math.min(a.x,b.x)<=o.x+o.w+pad&&Math.max(a.x,b.x)>=o.x-pad&&Math.min(a.y,b.y)<=o.y+o.h+pad&&Math.max(a.y,b.y)>=o.y-pad);
 for(let i=0;i<live.length;i++)for(let j=i+1;j<live.length;j++){
  let a=live[i],b=live[j];if(a.x>b.x||a.x===b.x&&a.id>b.id)[a,b]=[b,a];
  const d=Math.hypot(b.x-a.x,b.y-a.y);if(d>65||blocked(a,b))continue;
  const p=handPoint(a,1),q=handPoint(b,-1);
  const dx=(q.x-p.x)/2,dy=(q.y-p.y)/2,shift=Math.hypot(dx,dy);
  if(!Number.isFinite(shift)||shift>22)continue;
  const A={x:a.x+dx,y:a.y+dy},B={x:b.x-dx,y:b.y-dy};
  if(B.x-A.x<Math.max(32,radius(a)+radius(b)+5)||B.x-A.x>56)continue;
  if([ [a,A],[b,B] ].some(([u,v])=>v.x<20+radius(u)||v.x>700-radius(u)||v.y<20+radius(u)||v.y>500-radius(u)||blocked(u,v,radius(u)*.5)))continue;
  if(units.some(u=>u.hp>0&&u.id!==a.id&&u.id!==b.id&&Math.min(Math.hypot(A.x-u.x,A.y-u.y),Math.hypot(B.x-u.x,B.y-u.y))<radius(u)+10))continue;
  candidates.push({a,b,dx,dy,d,shift});
 }
 candidates.sort((a,b)=>a.d-b.d||a.shift-b.shift||a.a.id-b.a.id||a.b.id-b.b.id);
 const pairs=new Map();
 for(const {a,b,dx,dy} of candidates)if(!pairs.has(a.id)&&!pairs.has(b.id)){
  pairs.set(a.id,{partner:b.id,facing:0,dx,dy});pairs.set(b.id,{partner:a.id,facing:Math.PI,dx:-dx,dy:-dy});
 }
 return pairs;
}
// Group celebrations share an opt-in catalog intersection. Non-contact
// gestures stay at the original bases; only high five uses its measured shuffle.
export function pairGroupCelebrations(units,winner,handPoint,obstacles=[],equipped=()=>['highfive'],round=0){
 const live=units.filter(u=>u.hp>0&&u.owner===winner),palms=pairVictoryHighFives(units,winner,handPoint,obstacles),pairs=new Map(),candidates=[];
 for(let i=0;i<live.length;i++)for(let j=i+1;j<live.length;j++){
  const a=live[i],b=live[j],d=Math.hypot(a.x-b.x,a.y-b.y);
  if(d>65||obstacles.some(o=>Math.min(a.x,b.x)<=o.x+o.w&&Math.max(a.x,b.x)>=o.x&&Math.min(a.y,b.y)<=o.y+o.h&&Math.max(a.y,b.y)>=o.y))continue;
  const other=new Set(equipped(b)),common=equipped(a).filter(id=>other.has(id)&&['highfive','doubleFlex','syncDance','groupBow'].includes(id)&&(id!=='highfive'||palms.get(a.id)?.partner===b.id));
  if(common.length)candidates.push({a,b,d,common});
 }
 candidates.sort((a,b)=>a.d-b.d||a.a.id-b.a.id||a.b.id-b.b.id);
 for(const {a,b,common} of candidates){
  if(pairs.has(a.id)||pairs.has(b.id))continue;
  const index=((Math.imul(a.id+1,31)^Math.imul(b.id+1,17)^Math.imul(round+1,13))>>>0)%common.length,id=common[index];
  if(id==='highfive'){for(const u of [a,b])pairs.set(u.id,{...palms.get(u.id),id});}
  else {for(const [u,v] of [[a,b],[b,a]])pairs.set(u.id,{id,partner:v.id,dx:0,dy:0,facing:0});}
 }
 return pairs;
}
// Stage the shuffle first, then hold the shared contact and step back.
export function highFiveStage(pair,elapsed,hold=950){
 const t=Math.max(0,Math.min(1,elapsed/Math.min(950,hold))),smooth=x=>x*x*(3-2*x);
 const weight=t<.23?smooth(t/.23):t<.79?1:1-smooth((t-.79)/.21);
 const stepping=t<.23||t>.79&&t<1;
 return {dx:weight?pair.dx*weight:0,dy:weight?pair.dy*weight:0,facing:pair.facing,progress:Math.max(0,Math.min(1,(t-.23)/.56)),stepping,gaitPhase:t*24};
}
export function createFinishBuffer(){
 let frames=[],enabled=false;
 function reset(match){frames=[];enabled=!!match;}
 function capture(battle,effects=[],particles=[],force=false,healthTrails=null){
  if(!enabled||(!force&&battle.tick%2!==0))return;
  const units=battle.units.map(unitSnapshot),byId=new Map(units.map(u=>[u.id,u]));
  const snapshot={battle:{round:battle.round,time:battle.time,tick:battle.tick,arena:battle.arena,units,
   zones:(battle.zones||[]).map(z=>({...z})),
   projectiles:(battle.projectiles||[]).map(p=>({...p,source:byId.get(p.source?.id)||p.source,volley:p.volley?{...p.volley,origin:p.volley.origin?{...p.volley.origin}:null}:null}))},
   effects:effects.map(e=>({...e})),particles:particles.map(p=>({...p})),healthTrails:new Map(healthTrails||[])};
  if(frames.at(-1)?.battle.tick===battle.tick)frames.pop();
  frames.push(snapshot);while(frames.length>18||frames[0].battle.time<battle.time-REPLAY_SECONDS-.067)frames.shift();
 }
 function read(result,{matchFinal=false,reducedMotion=false,budget=Infinity}={}){
  const winner=result?.ranking?.[0];
  if(!Number.isInteger(winner)||winner<0||!frames.length||budget<350)return null;
  if(Math.abs(frames.at(-1).battle.time-result.time)>.04)return null;
  const last=frames.at(-1);
  const hold=Math.min(matchFinal?GRAND_CELEBRATION_MS:CELEBRATION_MS,budget);
  const seconds=reducedMotion?0:Math.min(matchFinal?REPLAY_SECONDS:ROUND_REPLAY_SECONDS,Math.max(0,budget-hold)*REPLAY_RATE/1000);
  const clip=frames.filter(f=>f.battle.time>=last.battle.time-seconds-1e-8);
  const first=clip[0]||last;
  const survivors=last.battle.units.filter(u=>u.owner===winner&&u.hp>0);
  // Focus the last actual opponent defeat, and include the closest survivor.
  const fallen=last.battle.units.filter(u=>u.owner!==winner&&u.hp<=0&&first.battle.units.some(v=>v.id===u.id&&v.hp>0));
  const target=fallen.at(-1)||last.battle.units.filter(u=>u.owner!==winner&&u.hp>0).sort((a,b)=>a.hp-b.hp)[0];
  let subjects=survivors;
  if(target){const nearest=[...survivors].sort((a,b)=>Math.hypot(a.x-target.x,a.y-target.y)-Math.hypot(b.x-target.x,b.y-target.y))[0];subjects=nearest?[target,nearest]:[target];}
  return {frames:clip.length?clip:[last],winner,matchFinal,focus:focusOf(subjects),winnerFocus:focusOf(survivors),duration:Math.max(0,(last.battle.time-first.battle.time)*1000/REPLAY_RATE),hold,celebrate:survivors.length>0,reducedMotion};
 }
 return {reset,capture,read};
}
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export function replayCamera(focus,progress,headroom=0){
 const ease=clamp(progress,0,1),smooth=ease*ease*(3-2*ease);
 const targetZoom=Math.max(1,Math.min(1.55,720/(focus.spreadX+180),(520+headroom)/(focus.spreadY+210)));
 const zoom=1+(targetZoom-1)*smooth,w=720/zoom,h=(520+headroom)/zoom;
 const left=clamp(focus.x-w/2,0,720-w),top=clamp(focus.y-34-h/2,-headroom,520-h);
 return {zoom,left,top};
}
export function victoryHop(id,elapsed){
 const local=Math.max(0,elapsed-((id%3)*35));
 if(local>=900)return 0;
 return 12*Math.abs(Math.sin(Math.PI*local/300))*(1-local/1100);
}
export function replayFrame(sequence,elapsed){
 const start=sequence.frames[0].battle.time,until=start+elapsed*REPLAY_RATE/1000;
 const frames=sequence.frames,index=frames.findLastIndex(f=>f.battle.time<=until),before=frames[Math.max(0,index)],after=frames[index+1];
 if(!after||index<0||until<=before.battle.time||sequence.reducedMotion)return before;
 return {...before,battle:replayRenderBattle(before.battle,after.battle,until)};
}

// Fit the replay inside the already allocated viewport, including portrait
// follow. At overview zoom, letterbox rather than stretch the battlefield.
export function replayViewportCamera(focus,progress,headroom,backingWidth,backingHeight,scale){
 const aspect=Math.max(.05,backingWidth/Math.max(1,backingHeight)),worldH=520+headroom;
 const fullW=Math.max(720,worldH*aspect),fullH=fullW/aspect;
 const targetW=Math.min(fullW,Math.max(fullW/1.55,focus.spreadX+180,(focus.spreadY+210)*aspect));
 const p=Math.max(0,Math.min(1,progress)),e=p*p*(3-2*p),w=fullW+(targetW-fullW)*e,h=w/aspect;
 const axis=(center,size,min,max)=>size>=max-min?(min+max-size)/2:Math.max(min,Math.min(max-size,center-size/2));
 return {left:axis(focus.x,w,0,720),top:axis(focus.y-34,h,-headroom,520),zoom:backingWidth/(scale*w),width:w,height:h};
}
