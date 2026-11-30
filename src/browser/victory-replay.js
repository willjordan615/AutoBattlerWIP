// A bounded presentation-only replay of actual final combat snapshots. Never
// advance, clone, or restore the simulation RNG or authoritative match state.
import {placementDamage} from '../simulation.js?v=engine-360-r11';
export const REPLAY_SECONDS=1.0,REPLAY_RATE=.5,CELEBRATION_MS=950;
export function couldFinishMatch(match){
 const active=(match?.players||[]).filter(p=>p.hp>0),n=active.length;
 if(n<2)return false;
 // Conservative upper bound: at most one player may be too healthy to lose
 // all remaining HP even in last place. No extra simulation or ranking pass.
 return active.filter(p=>p.hp>placementDamage(match.round,n,n,p.streak||0)).length<=1;
}
function unitSnapshot(u){
 return {...u,attack:u.attack?{...u.attack}:null,intent:u.intent?{...u.intent}:null,effects:{...u.effects},mobilityCd:{...u.mobilityCd},reactionCd:{...u.reactionCd}};
}
export function createFinishBuffer(){
 let frames=[],enabled=false;
 function reset(match){frames=[];enabled=couldFinishMatch(match);}
 function capture(battle,effects=[],particles=[],force=false){
  if(!enabled||(!force&&battle.tick%2!==0))return;
  const units=battle.units.map(unitSnapshot),byId=new Map(units.map(u=>[u.id,u]));
  const snapshot={battle:{time:battle.time,tick:battle.tick,arena:battle.arena,units,
   zones:(battle.zones||[]).map(z=>({...z})),
   projectiles:(battle.projectiles||[]).map(p=>({...p,source:byId.get(p.source?.id)||p.source,volley:p.volley?{...p.volley,origin:p.volley.origin?{...p.volley.origin}:null}:null}))},
   effects:effects.map(e=>({...e})),particles:particles.map(p=>({...p}))};
  if(frames.at(-1)?.battle.tick===battle.tick)frames.pop();
  frames.push(snapshot);while(frames.length>18||frames[0].battle.time<battle.time-REPLAY_SECONDS-.067)frames.shift();
 }
 function read(result){
  const winner=result?.remaining?.findIndex(hp=>hp>0);
  if(winner===undefined||winner<0||result.remaining.filter(hp=>hp>0).length!==1)return null;
  if(frames.length<2||Math.abs(frames.at(-1).battle.time-result.time)>.04)return null;
  const last=frames.at(-1),first=frames[0];
  const survivors=last.battle.units.filter(u=>u.owner===winner&&u.hp>0);
  // Focus the last actual opponent defeat, and include the closest survivor.
  const fallen=last.battle.units.filter(u=>u.owner!==winner&&u.hp<=0&&first.battle.units.some(v=>v.id===u.id&&v.hp>0));
  const target=fallen.at(-1)||last.battle.units.filter(u=>u.owner!==winner&&u.hp>0).sort((a,b)=>a.hp-b.hp)[0];
  let subjects=survivors;
  if(target){const nearest=[...survivors].sort((a,b)=>Math.hypot(a.x-target.x,a.y-target.y)-Math.hypot(b.x-target.x,b.y-target.y))[0];subjects=nearest?[target,nearest]:[target];}
  if(!subjects.length)return null;
  const xs=subjects.map(u=>u.x),ys=subjects.map(u=>u.y);
  const focus={x:(Math.min(...xs)+Math.max(...xs))/2,y:(Math.min(...ys)+Math.max(...ys))/2,spreadX:Math.max(...xs)-Math.min(...xs),spreadY:Math.max(...ys)-Math.min(...ys)};
  return {frames:[...frames],winner,focus,duration:Math.max(0,(last.battle.time-first.battle.time)*1000/REPLAY_RATE),celebrate:survivors.length>0};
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
 return sequence.frames.findLast(f=>f.battle.time<=until)||sequence.frames[0];
}
