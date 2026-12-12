// Provisional cast-utility tuning. All values are simulation seconds/arena units.
export const CAST_UTILITIES=Object.freeze({
 "hook": {
  "name": "Hook",
  "cast": 0.3,
  "cooldown": 6,
  "range": 150,
  "description": "Pull a visible opponent up to 72 units toward the caster. Uses physical wall and base clearance; best for bringing a foe into allied melee reach."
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
  "cast": 0.4,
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
  "description": "Exchange positions with a visible opponent when both destinations and the route are physically legal. Prefer valuable formation disruptions."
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
 "ricochetstep": {
  "name": "Ricochet Step",
  "cast": 0.35,
  "cooldown": 7,
  "range": 70,
  "description": "Step between up to three already nearby opponents, dealing 45% damage at each legal contact. Cannot be used as a long-range engagement dash."
 },
 "hex": {
  "name": "Hex",
  "cast": 0.35,
  "cooldown": 7,
  "range": 145,
  "description": "Temporarily Shrink a visible opponent for 3 seconds. Uses existing morphology statistics and preserves health percentage."
 },
 "stasis": {
  "name": "Stasis",
  "cast": 0.3,
  "cooldown": 8,
  "range": 0,
  "description": "Enter stasis for 1.15 seconds: cannot move or act and cannot be targeted or damaged. Ordinary physical terrain and collision still exist."
 },
 "mirror": {
  "name": "Mirror",
  "cast": 0.35,
  "cooldown": 6,
  "range": 160,
  "description": "Borrow a living ally's basic attack pattern for one 70% damage attack. Uses the caster's own damage and modifiers; does not copy the ally's equipment."
 },
 "summon": {
  "name": "Summon Withered",
  "cast": 0.45,
  "cooldown": 9,
  "range": 0,
  "description": "Summon one allied melee Withered with 28 HP, 5 damage and simple pursuit AI for up to 7 seconds. At most one living summon per caster; it disappears if its summoner falls."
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
export const castCooldown=(key,copies=1)=>CAST_UTILITIES[key].cooldown/(copies>1?1.5:1);
export const castSuppressed=(state,u)=>(u.suppressedUntil||0)>state.time;
export const inStasis=(state,u)=>(u.stasisUntil||0)>state.time;
