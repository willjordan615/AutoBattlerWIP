// Presentation-only displacement, weight, bob and recoil for the shared Armory rig.
import {armoryAttackVariant,ARMORY_MOBILITY_DURATION,ARMORY_MOVEMENT_ATTACKS} from '../character-motion.js?v=2026-12-18-movement-efficiency-6114';
import {ATTACK_TIMING,attackTimeScale,attackWindup,CHASSIS} from '../simulation.js?v=engine-360-r16';
import {EMOTE_SECONDS} from '../armory-emotes.js?v=2026-12-18-movement-efficiency-6114';
const clamp=x=>Math.max(0,Math.min(1,x));
const mix=(a,b,t)=>a+(b-a)*t;
const smooth=x=>{x=clamp(x);return x*x*(3-2*x);};
export const MOTION_STYLE=Object.freeze({
 bruiser:{stride:8.6,stepLength:32,bob:1.25,lean:.065,settle:.17,anticipation:.065,release:.105,weightShift:.045,recoil:.035,idle:.24},
 rogue:{stride:15,stepLength:22,bob:.85,lean:0,settle:.085,anticipation:0,release:0,weightShift:0,recoil:0,idle:.15},
 ranged:{stride:10.5,stepLength:28,bob:1.05,lean:.06,settle:.13,anticipation:.045,release:.065,weightShift:.03,recoil:.045,idle:.27}
});
const style=type=>MOTION_STYLE[type]||MOTION_STYLE.ranged;
const gaitPhase=(piece,time,st)=>Number.isFinite(piece.gaitPhase)?piece.gaitPhase:time*st.stride+(piece.id||0)*.7;
export function weightedPose(piece,time){
 const clock=piece.poseTime??time,st=style(piece.type),id=piece.id||0,w=clamp(piece.motionBlend??(piece.moving?1:0));
 const phase=piece.attackPhase,duration=piece.attackDuration||ATTACK_TIMING[piece.type]?.[phase]||.2;
 const t=clamp((piece.poseElapsed??piece.attackElapsed??0)/Math.max(.001,duration));
 const idle=Math.sin(clock*2.8+id)*st.idle;
 const stride=gaitPhase(piece,clock,st),step=Math.pow(Math.abs(Math.cos(stride)),1.6)*st.bob;
 const gaitWeight=phase? w*(phase==='windup'?1-smooth(t):smooth(t))*.4:w;
 const bob=piece.jump>0?piece.jump:mix(idle,step,gaitWeight);
 const lean=phase==='windup'?-st.anticipation*smooth(t):phase==='recovery'?st.release*(1-smooth(t)):0;
 const inertia=Number.isFinite(piece.motionInertia)?piece.motionInertia:0;
 const recoil=clamp(piece.visualRecoil||0);
 return {bob,lean:lean+st.lean*gaitWeight+st.weightShift*inertia*(phase ? .5 : 1)-st.recoil*recoil};
}
// No engine changes: explicit movement IDs are authoritative. The older
// Dodge event has no ID, so resolve by the active evade window and nearest
// landing point only when the match is unambiguous.
export function mobilityActor(event,units,time){
 if(Number.isInteger(event?.id))return units.find(u=>u.id===event.id&&u.hp>0)?.id;
 if(event?.ability!=='dodge')return undefined;
 const candidates=units.filter(u=>u.hp>0&&u.owner===event.owner&&u.type===event.type&&u.evadingUntil>=time-1e-6)
  .map(u=>({id:u.id,d:Math.hypot(u.x-event.toX,u.y-event.toY)})).sort((a,b)=>a.d-b.d);
 if(!candidates.length||candidates[0].d>24||candidates[1]&&candidates[1].d-candidates[0].d<2)return undefined;
 return candidates[0].id;
}
// Conservative threat gate: no nearby enemy (including ranged reach plus
// closing distance), incoming enemy projectile, or hazardous ground zone.
export function safeEmote(u,battle){
 if(u.hp<=0||u.attack||u.disengageUntil>battle.time||u.followthroughCommit?.until>battle.time)return false;
 const dist=v=>Math.hypot(v.x-u.x,v.y-u.y);
 if((battle.units||[]).some(v=>v.hp>0&&v.owner!==u.owner&&dist(v)<=Math.max(120,(CHASSIS[v.type]?.range||160)+(v.chassis?.mods?.range||0)*8+65)))return false;
 if((battle.projectiles||[]).some(v=>v.owner!==u.owner&&dist(v)<230))return false;
 if((battle.zones||[]).some(v=>v.owner!==u.owner&&dist(v)<(v.radius||0)+35))return false;
 return true;
}
export function createAnimationMotion({chooseEmote=()=>null}={}){
 const actors=new Map();let lastTime=null;
 function reset(){actors.clear();lastTime=null;}
 function decorate(battle){
  if(!battle)return battle;
  const dt=lastTime===null?0:Math.max(0,Math.min(.1,battle.time-lastTime));
  const raw=battle.units||[],bursts=new Map(),credits=new Set((battle.visualEvents||[]).filter(e=>e.kind==='defeatCredit'&&raw.some(v=>v.id===e.targetId&&v.hp<=0)).map(e=>e.sourceId));
  for(const e of battle.visualEvents||[])if(e.kind==='mobility'&&e.ability!=='followthrough'&&Object.hasOwn(ARMORY_MOBILITY_DURATION,e.ability)){
   const id=mobilityActor(e,raw,battle.time);if(id!==undefined)bursts.set(id,e);
  }
  const castReleases=new Map((battle.visualEvents||[]).filter(e=>e.kind==='moduleCue'&&e.cue==='castUtility'&&e.phase==='release').map(e=>[e.sourceId,e]));
  const units=raw.map(u=>{
   const previous=actors.get(u.id),st=style(u.type);
   const distance=previous?Math.hypot(u.x-previous.x,u.y-previous.y):0;
   const burst=bursts.get(u.id);
   const cast=u.cast,release=castReleases.get(u.id);let visualCast;
   if(cast){const old=previous?.cast;visualCast={key:cast.key,phase:'windup',until:cast.until,born:old?.phase==='windup'&&old.until===cast.until?old.born:battle.time};}
   else if(release&&!release.echoAttack)visualCast={key:release.ability,phase:'recovery',born:battle.time,until:battle.time+.24};
   else if(previous?.cast?.phase==='recovery'&&previous.cast.until>battle.time)visualCast=previous.cast;
   if(u.hp<=0||u.attack||u.stasisUntil>battle.time||u.ricochetStunUntil>battle.time)visualCast=undefined;
   const target=u.hp>0&&dt>0&&!burst?clamp(distance/(dt*35)):0;
   const w=previous?mix(previous.weight,target,1-Math.exp(-dt/st.settle)):0;
   // Distance-driven stride freezes at rest and never races through a teleport.
   const gait=(previous?.gait??(u.id||0)*.7)+(dt>0&&!burst&&distance<=24&&u.hp>0?distance/st.stepLength*Math.PI*2:0);
   const inertia=previous?mix(previous.inertia,Math.max(-1,Math.min(1,(target-w)*1.6)),1-Math.exp(-dt/.07)):0;
   const loss=previous&&dt>0&&u.hp>0?Math.max(0,previous.hp-u.hp):0;
   const impulse=loss>=Math.max(4,(u.maxHp||previous?.hp||100)*.045)?Math.min(1,loss/Math.max(8,(u.maxHp||100)*.14)):0;
   const recoil=Math.max(impulse,(previous?.recoil||0)*Math.exp(-dt/.085));
   // A presentation-only sequence counter stays fixed from windup to
   // recovery, even when the same snapshot is rendered repeatedly.
   const phase=u.attack?.phase,elapsed=u.attack?.elapsed??0;
   const started=!!phase&&(!previous?.phase||phase==='windup'&&(previous.phase!=='windup'||elapsed+1e-8<previous.elapsed));
   const cycle=(previous?.cycle??-1)+(started?1:0);
   const visualAttackVariant=armoryAttackVariant(u.type,Math.max(0,cycle)+(Math.abs(u.id||0)%3));
   let visualMobility=previous?.mobility;
   const active=u.followthroughCommit?.until>battle.time?'followthrough':u.disengageUntil>battle.time?'disengage':null;
   if(burst)visualMobility={ability:burst.ability,born:battle.time,duration:ARMORY_MOBILITY_DURATION[burst.ability],active:false,toX:burst.toX,toY:burst.toY,dx:burst.toX-burst.x};
   else if(active&&(!visualMobility||visualMobility.active||battle.time-visualMobility.born>=visualMobility.duration)){
    if(visualMobility?.ability!==active||!visualMobility.active)visualMobility={ability:active,born:battle.time,duration:ARMORY_MOBILITY_DURATION[active],active:true};
   }else if(visualMobility?.active&&!active)visualMobility={...visualMobility,born:battle.time,active:false,settling:true};
   if(u.hp<=0||visualMobility&&!visualMobility.active&&battle.time-visualMobility.born>=visualMobility.duration)visualMobility=undefined;
   // Routine utility movement is engine-gated to non-attacking actors.
   // Latch the next observed attack while the movement accent is recent;
   // consume it once and retain the selected clip through actual recovery.
   let visualAttackMobility=phase&&!started?previous?.attackMobility:undefined;
   let consumed=previous?.consumed;
   let visualAttackMobilityProgress=phase&&!started?previous?.attackMobilityProgress:undefined;
   if(started&&visualMobility&&!visualMobility.active&&ARMORY_MOVEMENT_ATTACKS.includes(visualMobility.ability)&&consumed!==visualMobility.born){
    visualAttackMobility=visualMobility.ability;consumed=visualMobility.born;
    visualAttackMobilityProgress=Math.min(1,.22+.78*Math.max(0,battle.time-visualMobility.born)/visualMobility.duration);
   }
   let pending=credits.has(u.id)?battle.time:previous?.pending,emote=previous?.emote,emoteCount=previous?.emoteCount||0;
   const idleDue=w<.12&&battle.time>2&&(battle.tick+(u.id||0)*37)%240===0;
   const safe=(pending!==undefined||emote||idleDue)&&!visualMobility&&!visualCast&&!loss&&safeEmote(u,battle);
   if(!safe||emote&&battle.time-emote.born>=emote.duration)emote=undefined;
   if(pending!==undefined&&battle.time-pending>.40)pending=undefined;
   if(safe&&pending!==undefined){const id=chooseEmote(u,'taunt',++emoteCount);pending=undefined;if(id)emote={id,born:battle.time,duration:EMOTE_SECONDS.taunt};}
   else if(safe&&!emote&&idleDue){const id=chooseEmote(u,'idle',++emoteCount);if(id)emote={id,born:battle.time,duration:EMOTE_SECONDS.idle};}
   actors.set(u.id,{cast:visualCast,pending,emote,emoteCount,x:u.x,y:u.y,hp:u.hp,weight:w,gait,inertia,recoil,phase,elapsed,cycle,mobility:visualMobility,attackMobility:visualAttackMobility,attackMobilityProgress:visualAttackMobilityProgress,consumed});
   const timing=CHASSIS[u.type]&&u.chassis&&u.attack?ATTACK_TIMING[u.type]:null;
   const duration=timing?(u.attack.phase==='windup'?attackWindup(u):timing.recovery*attackTimeScale(u)+timing.windup*attackTimeScale(u)-attackWindup(u)):undefined;
   return {...u,visualCast,motionBlend:w,gaitPhase:gait,motionInertia:inertia,visualRecoil:recoil,visualAttackVariant,visualAttackMobility,visualAttackMobilityProgress,visualMobility,visualEmote:emote,attackDuration:duration};
  });
  lastTime=battle.time;
  return {...battle,units};
 }
 return {reset,decorate};
}
export function animationFields(u){return {visualCast:u.visualCast,motionBlend:u.motionBlend,gaitPhase:u.gaitPhase,motionInertia:u.motionInertia,visualRecoil:u.visualRecoil,visualAttackVariant:u.visualAttackVariant,visualAttackMobility:u.visualAttackMobility,visualAttackMobilityProgress:u.visualAttackMobilityProgress,visualMobility:u.visualMobility,visualEmote:u.visualEmote,poseTime:u.poseTime,poseElapsed:u.poseElapsed,attackDuration:u.attackDuration};}
