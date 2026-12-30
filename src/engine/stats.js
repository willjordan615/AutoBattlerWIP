import {activeTickProfile} from './phase-profiler.js?v=engine-360-r16';
// Engine subsystem: stats. See AGENTS.md for ownership and test routes.
import {CHASSIS,METRICS,BASE_WEIGHTS,morphologyTier,radiusOf} from './config.js?v=engine-360-r16';

import {CAST_KEYS} from './cast-definitions.js?v=engine-360-r16';

export function rng(seed=12345){let s=seed>>>0;const next=()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296};next.checkpoint=()=>s;next.restore=value=>{s=value>>>0;};return next;}
export function makeChassis(type){if(!CHASSIS[type])throw Error('Unknown chassis');return {type,mods:{coordinated:0,growth:0,shrink:0,hp:0,damage:0,speed:0,rate:0,range:0,projectiles:0,piercing:0,area:0,knockback:0,taunt:0,dash:0,dodge:0,backstep:0,flank:0,disengage:0,intercept:0,followthrough:0,range:0,sunder:0,precision:0,expose:0,disruption:0,momentum:0,chain:0,burning:0,hazardous:0,restless:0,velocity:0,rally:0,resonance:0,fortify:0,siphon:0,steadfast:0,patience:0,resolve:0,ricochet:0,...Object.fromEntries(CAST_KEYS.map(key=>[key,0]))},weights:Object.fromEntries(METRICS.map((m,i)=>[m,BASE_WEIGHTS[type][i]||0])),passives:[],modules:[]}}
// The first three recruits each cost 15 percentage points of base HP and
// damage. Larger squads split the same total base multiplier as four.
export function squadStatMultiplier(size=1){
 return size>4?2.2/size:1-.15*Math.max(0,size-1);
}
export function resolveResistance(u){return (u.chassis.mods.resolve||0)>0?.8:0}
export function coordinationStacks(u){return Number((u.chassis.mods.coordinated||0)>0&&(u.livingAllies??Math.max(0,(u.squadSize??1)-1))>0&&(u.hp??1)>0);}
// Synchronize at tick boundaries and immediately after simultaneous damage.
// Preserve the health fraction: removing the bonus cannot itself eliminate a fighter.
export function syncLivingAllies(state){
 const counts=[];
 for(const u of state.units)if(u.hp>0&&u.summonedBy==null)counts[u.owner]=(counts[u.owner]||0)+1;
 for(const u of state.units){
  const before=coordinationStacks(u);
  u.livingAllies=Math.max(0,(counts[u.owner]||0)-Number(u.hp>0&&u.summonedBy==null));
  if(u.hp>0&&before!==coordinationStacks(u)){
   const ratio=u.hp/u.maxHp;
   u.maxHp=stats(u).hp;
   u.hp=Math.min(u.maxHp,ratio*u.maxHp);
  }
 }
}
export const DEFENSE_CAP=10;
export function defenseOf(u,omit=null){const c=CHASSIS[u.type],m=u.chassis.mods;return Math.min(DEFENSE_CAP,c.defense+(omit==='resolve'?0:(m.resolve||0)>0?2:0)+(omit!=='bulwark'&&u.bulwarkUntil>u.stateTime?3:0)+(omit!=='fortify'&&u.fortifyUntil>u.stateTime?u.fortifyStrength||0:0)+(omit!=='anchor'&&u.anchorUntil>u.stateTime?4:0));}
// Shared arithmetic for callers needing only projected movement speed.
function speedValue(u,c,m,tier,coord){return (c.speed+m.speed*18)*(tier>0?.90:tier<0?1.15:1)*(u.hasteUntil>u.stateTime?1.4:1)*(u.rallyUntil>u.stateTime?1+(u.rallyStrength||0):1)*(u.effects?.slowUntil>u.stateTime?1-Math.min(.45,u.effects.slowStrength||0)*(1-resolveResistance(u)):1)*coord*(u.terrainSpeed??1);}
export function speedOf(u){return speedValue(u,CHASSIS[u.type],u.chassis.mods,morphologyTier(u),1+.10*coordinationStacks(u));}
function computeStats(u){const c=CHASSIS[u.type],m=u.chassis.mods,mult=squadStatMultiplier(u.squadSize??1),tier=morphologyTier(u),coord=1+.10*coordinationStacks(u);return {hp:(c.hp*mult+m.hp*20)*(tier>0?1.30:tier<0?.85:1)*coord,damage:(c.damage*mult+m.damage*2)*(1+.10*tier)*coord,speed:speedValue(u,c,m,tier,coord),range:(c.range+m.range*8)*(1+(u.type==='ranged'?.06:.12)*tier)*coord,rate:c.rate/(tier>0?.90:tier<0?1.15:1)/(1+m.rate*.15)/(u.focusUntil>u.stateTime?1.35:1)/coord,defense:defenseOf(u),radius:radiusOf(u),projectiles:1+m.projectiles,piercing:m.piercing,area:m.area,knockback:m.knockback,taunt:m.taunt||0,dash:m.dash||0,dodge:m.dodge||0,backstep:m.backstep||0,flank:m.flank||0,disengage:m.disengage||0,intercept:m.intercept||0,followthrough:m.followthrough||0,delivery:c.delivery}}


// Only the sequential action phase can share enemy stat rows. The acting
// fighter always reads live values (including reactions and clock updates).
// Cross-actor stat mutations (rally, spell morphology) invalidate explicitly.
// Impacts, terrain ticks and public stat queries are outside this scope.
let actionCache=null,actingUnit=null;
export function beginActionStats(){
 const previous=actionCache,previousActor=actingUnit;actionCache=new Map();actingUnit=null;
 return {
  actor(u){actingUnit=u;actionCache.delete(u);},
  close(){actionCache=previous;actingUnit=previousActor;}
 };
}
export function invalidateActionStats(u){actionCache?.delete(u);}
export function stats(u){
 const p=activeTickProfile;if(!p)return readStats(u);
 p.count('statsCalls');const start=p.now();
 try{return readStats(u);}finally{p.add('stats',start);}
}
function readStats(u){
 if(!actionCache||u===actingUnit)return computeStats(u);
 let row=actionCache.get(u);
 if(!row){row=computeStats(u);actionCache.set(u,row);}
 return row;
}
