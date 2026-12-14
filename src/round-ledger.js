// Bounded, presentation-independent round ledger. All values are observed,
 // not predicted damage, win-rate estimates or an automatic draft recommendation.
export const ACTIVITY_METRICS=Object.freeze({
 castStarted:'casts begun',castReleased:'casts released',castFizzled:'casts fizzled',
 activations:'activations',contacts:'contacts',evaded:'evaded contacts',
 actualHealing:'HP restored',damageAbsorbed:'shield damage absorbed',activeSeconds:'active seconds',
 allyBuffSeconds:'ally buff seconds',shieldApplications:'shields applied',raised:'Withered raised',
 pullDistance:'pull distance',echoAttackReleased:'echo strikes',cooldownSecondsSaved:'cooldown seconds saved',
 stunSeconds:'stun seconds',actualDisplacement:'displacement',postBounceActualDamage:'rebound damage'
});
const knownActivity=new Set(['coordinated','regen','siphon','hook','dash','dodge','backstep','flank','haste','focus','bulwark','repulsion','aegis','inspiration','anchor','fortify','steadfast','rally']);
const rounded=n=>Math.round((Number.isFinite(n)?n:0)*100)/100;
export function fighterLedger(battle,u){
 const s=u.combatStats||{},modules=[...new Set([...(u.chassis?.modules||[]).map(m=>m.key||m.name?.split(': ').at(-1)?.toLowerCase()),...(u.chassis?.passives||[])].filter(Boolean))];
 const activity={};
 if(battle.roundLedger)for(const key of modules){
  const row=battle.moduleTelemetry?.[u.id]?.[key]||{};
  const metrics=Object.fromEntries(Object.keys(ACTIVITY_METRICS).filter(k=>Number.isFinite(row[k])).map(k=>[k,rounded(row[k])]));
  // Report an explicit zero only for counters with a known instrumentation path.
  if(knownActivity.has(key)||Object.hasOwn(row,'castStarted')||Object.keys(metrics).length){
   if(key==='coordinated')metrics.activeSeconds??=0;
   if(key==='regen'||key==='siphon')metrics.actualHealing??=0;
   if(key==='hook'){metrics.castStarted??=0;metrics.castReleased??=0;metrics.castFizzled??=0;metrics.contacts??=0;}
   activity[key]=metrics;
  }
 }
 return {defeats:s.defeats||0,deaths:Number(u.hp<=0),healing:rounded(s.healing),
  shieldAbsorbed:rounded(s.shieldAbsorbed),survivalSeconds:rounded(Math.max(0,(s.deathAt??battle.time)-(u.spawnedAt||0))),
  summonedBy:u.summonedBy??null,equippedModules:modules,moduleActivity:activity};
}
export function roundTeamLedger(round,seat){
 const fighters=(round?.combatReport||[]).filter(u=>u.owner===seat);
 const sum=k=>rounded(fighters.reduce((n,u)=>n+(u[k]||0),0));
 const drafted=fighters.filter(u=>u.summonedBy==null);
 return {seat,defeats:sum('defeats'),deaths:drafted.filter(u=>!u.survived).length,
  deployed:drafted.length,survived:drafted.filter(u=>u.survived).length,damage:sum('damage'),damageTaken:sum('damageTaken'),
  healing:sum('healing'),prevented:sum('prevented'),shieldAbsorbed:sum('shieldAbsorbed'),fighters};
}
export function activityText(activity={}){
 return Object.entries(activity).flatMap(([key,row])=>{const values=Object.entries(row).filter(([metric])=>Object.hasOwn(ACTIVITY_METRICS,metric)).map(([metric,value])=>rounded(value)+' '+ACTIVITY_METRICS[metric]);return values.length?[key[0].toUpperCase()+key.slice(1)+': '+values.join(' · ')]:[];});
}
