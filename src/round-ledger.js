// Bounded, presentation-independent round ledger. All values are observed,
 // not predicted damage, win-rate estimates or an automatic draft recommendation.
import {CAST_KEYS} from './engine/cast-definitions.js?v=engine-360-r16';
export const ACTIVITY_METRICS=Object.freeze({
 castStarted:'casts begun',castReleased:'casts released',castFizzled:'casts fizzled',
 activations:'activations',contacts:'contacts',evaded:'evaded contacts',
 actualHealing:'HP restored',damageAbsorbed:'shield damage absorbed',activeSeconds:'active seconds',
 allyBuffSeconds:'ally buff seconds',shieldApplications:'shields applied',raised:'Withered raised',
 pullDistance:'pull distance',echoAttackReleased:'echo strikes',cooldownSecondsSaved:'cooldown seconds saved',
 stunSeconds:'stun seconds',actualDisplacement:'displacement',postBounceActualDamage:'rebound damage'
});
// Zero-fill only counters actually measured for that module.
const tracked={coordinated:['activeSeconds'],regen:['actualHealing'],siphon:['actualHealing'],dash:['activations'],dodge:['activations'],backstep:['activations'],flank:['activations'],intercept:['activations'],haste:['activations'],focus:['activations'],bulwark:['activations'],repulsion:['activations','actualDisplacement'],aegis:['shieldApplications','damageAbsorbed'],inspiration:['cooldownSecondsSaved'],anchor:['activeSeconds'],fortify:['activeSeconds'],steadfast:['activeSeconds'],rally:['allyBuffSeconds']};
for(const key of CAST_KEYS)tracked[key]=['castStarted','castReleased','castFizzled'];
tracked.hook.push('contacts','evaded','pullDistance');tracked.summon.push('raised');
const rounded=n=>Math.round((Number.isFinite(n)?n:0)*100)/100;
export function fighterLedger(battle,u){
 const s=u.combatStats||{},modules=[...new Set([...(u.chassis?.modules||[]).map(m=>m.key||m.name?.split(': ').at(-1)?.toLowerCase()),...(u.chassis?.passives||[])].filter(Boolean))];
 const activity={};
 if(battle.roundLedger)for(const key of modules){
  const row=battle.moduleTelemetry?.[u.id]?.[key]||{};
  const metrics=Object.fromEntries(Object.keys(ACTIVITY_METRICS).filter(k=>Number.isFinite(row[k])).map(k=>[k,rounded(row[k])]));
  for(const metric of tracked[key]||[])metrics[metric]??=0;
  if(Object.keys(metrics).length)activity[key]=metrics;
 }
 return {ledgerVersion:battle.roundLedger?1:0,defeats:s.defeats||0,deaths:Number(u.hp<=0),healing:rounded(s.healing),
  shieldAbsorbed:rounded(s.shieldAbsorbed),survivalSeconds:rounded(Math.max(0,(s.deathAt??battle.time)-(u.spawnedAt||0))),
  summonedBy:u.summonedBy??null,equippedModules:modules,moduleActivity:activity};
}
export function roundTeamLedger(round,seat){
 const fighters=(round?.combatReport||[]).filter(u=>u.owner===seat);
 const sum=k=>rounded(fighters.reduce((n,u)=>n+(u[k]||0),0));
 const drafted=fighters.filter(u=>u.summonedBy==null);
 return {seat,ledgerVersion:fighters.some(u=>u.ledgerVersion===1)?1:0,defeats:sum('defeats'),deaths:drafted.filter(u=>!u.survived).length,
  deployed:drafted.length,survived:drafted.filter(u=>u.survived).length,damage:sum('damage'),damageTaken:sum('damageTaken'),
  healing:sum('healing'),prevented:sum('prevented'),shieldAbsorbed:sum('shieldAbsorbed'),fighters};
}
export function activityText(activity={}){
 return Object.entries(activity).flatMap(([key,row])=>{const values=Object.entries(row).filter(([metric])=>Object.hasOwn(ACTIVITY_METRICS,metric)).map(([metric,value])=>rounded(value)+' '+ACTIVITY_METRICS[metric]);return values.length?[key[0].toUpperCase()+key.slice(1)+': '+values.join(' · ')]:[];});
}
