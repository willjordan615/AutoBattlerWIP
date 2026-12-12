// Provisional cast-utility tuning. All values are simulation seconds/arena units.
export const CAST_UTILITIES=Object.freeze({
 "hook": {
  "name": "Hook",
  "cast": 0.15,
  "cooldown": 6,
  "range": 180,
  "speed": 300,
  "description": "Launch a dodgeable hook that catches the first opponent in its path, pulls them up to 72 units toward the caster and stuns for 0.4 seconds. Range adds 8 units per stack, Area widens contact, Projectiles adds spread hooks, and Ricochet rebounds off walls, and Velocity speeds travel. Each enemy can be pulled only once per cast."
 },
 "whirlwind": {
  "name": "Whirlwind",
  "cast": 0.3,
  "cooldown": 5,
  "range": 68,
  "description": "Release a circular attack against enemies in 68 units, dealing 65% basic attack damage with compatible attack modifiers."
 },
 "phantom": {
  "name": "Phantom",
  "cast": 0.35,
  "cooldown": 6,
  "range": 145,
  "description": "Manifest a fleeting illusion beside an opponent for one 55% damage strike, then disappear. The illusion is not a persistent combatant."
 },
 "quake": {
  "name": "Quake",
  "cast": 0.2,
  "cooldown": 7,
  "range": 155,
  "description": "Create a 54-unit radius damaging ground zone for 2.5 seconds (4 damage/sec and 20% slow)."
 },
 "suppress": {
  "name": "Suppress",
  "cast": 0.3,
  "cooldown": 7,
  "range": 145,
  "description": "Halt the target's activated utility recharge and prevent new utility activations for 1.8 seconds. Basic attacks and passive effects remain available."
 },
 "exchange": {
  "name": "Exchange",
  "cast": 0.4,
  "cooldown": 8,
  "range": 135,
  "description": "Swap with a backline or withdrawing opponent to improve a living teammate's attack access. Never casts solo; rechecks engagement benefit and physical legality on release."
 },
 "tether": {
  "name": "Tether",
  "cast": 0.35,
  "cooldown": 6,
  "range": 130,
  "description": "Bind to one visible opponent for up to 2.4 seconds, dealing 4 damage/sec. Breaks beyond 145 units or when sight is blocked."
 },
 "echo": {
  "name": "Echo",
  "cast": 0.3,
  "cooldown": 6,
  "range": 0,
  "description": "Prepare an echo of the next basic attack. The repeated attack occurs 0.30 seconds after release at 55% damage, if access remains."
 },
 "hex": {
  "name": "Hex",
  "cast": 0.35,
  "cooldown": 7,
  "range": 145,
  "description": "Temporarily Shrink a visible opponent for 3 seconds. Takes 50% increased damage during Hex; preserves health percentage. Amplification does not stack."
 },
 "stasis": {
  "name": "Stasis",
  "cast": 0.1,
  "cooldown": 8,
  "range": 0,
  "description": "Enter stasis for 1.15 seconds: cannot move or act and cannot be targeted or damaged. Ordinary physical terrain and collision still exist."
 },
 "summon": {
  "name": "Necromancy",
  "cast": 1,
  "cooldown": 15,
  "range": 145,
  "description": "Raise a nearby fallen ally or enemy as a Withered with 50% of its maximum HP and 25% of its basic attack damage, its original chassis and simple pursuit AI. Each fallen fighter can be raised once. Two living Withered per module copy (four with two copies), raising one per cast. Both copy counts use the same 15-second cooldown. They last until defeated or the round ends. If its caster falls, it becomes neutral and hostile to all player teams."
 },
 "enlarge": {
  "name": "Enlarge",
  "cast": 0.35,
  "cooldown": 7,
  "range": 145,
  "description": "Temporarily Grow a living ally for 3 seconds using existing morphology statistics. Preserve health percentage; never changes the drafted build."
 }
});
export const CAST_KEYS=Object.keys(CAST_UTILITIES);
export const isCastUtility=key=>Object.hasOwn(CAST_UTILITIES,key);
export const castCooldown=(key,copies=1)=>CAST_UTILITIES[key].cooldown/(key!=='summon'&&copies>1?1.5:1);
export const castSuppressed=(state,u)=>(u.suppressedUntil||0)>state.time;
export const inStasis=(state,u)=>(u.stasisUntil||0)>state.time;

export const hexDamageMultiplier=(state,u)=>u.hexUntil>state.time?1.5:1;

// Descriptive tags are separate from executable capabilities. Mode-specific
// variants can extend a profile in the future, but competitive play always
// uses this immutable canonical registry.
const ability=(tags,capabilities,proc)=>Object.freeze({tags:Object.freeze(tags.split(' ')),capabilities:Object.freeze(capabilities.split(' ').filter(Boolean)),proc});
export const ABILITY_PROFILES=Object.freeze({
 hook:ability('Spell Projectile Contact Movement Debuff','reach spread area bounce velocity',0),
 whirlwind:ability('Spell Hit Area Melee','area',.5),
 phantom:ability('Spell Hit','reach',1),
 quake:ability('Spell Area Ground Duration DoT Debuff','reach area',0),
 suppress:ability('Spell Debuff Duration','',0),
 exchange:ability('Spell Movement','',0),
 tether:ability('Spell DoT Duration','reach',0),
 echo:ability('Attack Hit Triggered','reach spread area pierce bounce velocity',.5),
 hex:ability('Spell Debuff Duration','',0),
 stasis:ability('Spell Buff Duration','',0),
 summon:ability('Spell Summon','',0),
 enlarge:ability('Spell Buff Duration','',0)
});
const hitModifiers=['chain','burning','hazardous','sunder','precision','expose','disruption','resonance','knockback','taunt','siphon','fortify','steadfast','restless'];
const geometry={projectiles:'spread',piercing:'pierce',area:'area',range:'reach',ricochet:'bounce',velocity:'velocity'};
export function supportsModifier(abilityKey,modifier,type){
 if(!abilityKey)return true;
 const p=ABILITY_PROFILES[abilityKey];if(!p)return false;
 if(abilityKey==='echo'&&modifier==='velocity'&&type&&type!=='ranged')return false;
 if(Object.hasOwn(geometry,modifier))return p.capabilities.includes(geometry[modifier]);
 if(hitModifiers.includes(modifier))return p.tags.includes('Hit');
 if(modifier==='momentum'||modifier==='rally')return p.tags.includes('Attack');
 return false;
}
export const abilityProc=key=>key?ABILITY_PROFILES[key]?.proc??0:1;
export const hitProc=(hit,key)=>hit.secondary||hit.indirect||!supportsModifier(hit.abilityKey,key,hit.source?.type)?0:abilityProc(hit.abilityKey);
export const compatibleModifiers=(key,type)=>[...Object.keys(geometry),...hitModifiers,'momentum','rally'].filter(m=>supportsModifier(key,m,type));
