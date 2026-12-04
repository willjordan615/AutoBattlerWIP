// A bounded presentation-only replay of actual final combat snapshots. Never
// advance, clone, or restore the simulation RNG or authoritative match state.
import {replayRenderBattle} from './render-interpolation.js?v=2026-12-04-celebrate-5353';
export const REPLAY_SECONDS=1.0,ROUND_REPLAY_SECONDS=.6,REPLAY_RATE=.5,CELEBRATION_MS=950,GRAND_CELEBRATION_MS=1500;
function focusOf(subjects){
 if(!subjects.length)return {x:360,y:260,spreadX:720,spreadY:520};
 const xs=subjects.map(u=>u.x),ys=subjects.map(u=>u.y);
 return {x:(Math.min(...xs)+Math.max(...xs))/2,y:(Math.min(...ys)+Math.max(...ys))/2,spreadX:Math.max(...xs)-Math.min(...xs),spreadY:Math.max(...ys)-Math.min(...ys)};
}
function unitSnapshot(u){
 return {...u,attack:u.attack?{...u.attack}:null,intent:u.intent?{...u.intent}:null,effects:{...u.effects},mobilityCd:{...u.mobilityCd},reactionCd:{...u.reactionCd}};
}
// Pair only actual nearby survivors whose rendered palms can meet. Stable
// closest-first matching; no movement of the authoritative coin positions.
export function pairVictoryHighFives(units,winner,handPoint,obstacles=[]){
 const live=units.filter(u=>u.hp>0&&u.owner===winner),candidates=[];
 for(let i=0;i<live.length;i++)for(let j=i+1;j<live.length;j++){
  const a=live[i],b=live[j],dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy);
  if(d>48||Math.abs(dx)<16||Math.abs(dy)>12)continue;
  if(obstacles.some(o=>Math.min(a.x,b.x)<=o.x+o.w&&Math.max(a.x,b.x)>=o.x&&Math.min(a.y,b.y)<=o.y+o.h&&Math.max(a.y,b.y)>=o.y))continue;
  const side=dx>0?1:-1,p=handPoint(a,side),q=handPoint(b,-side),gap=Math.hypot(p.x-q.x,p.y-q.y);
  if(!Number.isFinite(gap)||gap>10)continue;
  candidates.push({a,b,side,d,gap});
 }
 candidates.sort((a,b)=>a.d-b.d||a.gap-b.gap||Math.min(a.a.id,a.b.id)-Math.min(b.a.id,b.b.id)||Math.max(a.a.id,a.b.id)-Math.max(b.a.id,b.b.id));
 const pairs=new Map();
 for(const {a,b,side} of candidates)if(!pairs.has(a.id)&&!pairs.has(b.id)){
  pairs.set(a.id,{partner:b.id,facing:side>0?0:Math.PI});pairs.set(b.id,{partner:a.id,facing:side>0?Math.PI:0});
 }
 return pairs;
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
  const hold=Math.min(reducedMotion?650:matchFinal?GRAND_CELEBRATION_MS:CELEBRATION_MS,budget);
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
