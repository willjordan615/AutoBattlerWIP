// Curated player-facing discoveries, grounded in module-info and shared engine rules.
// Keep advice short; empirical claims must be labeled separately.
export const ARENA_TIPS=Object.freeze([
  "Did you know? Wake counters flaming terrain. Allies inside its active trail ignore nonlethal ground damage too.",
  "Wake slows enemies who cross its trail, but it does not protect against direct attacks or lethal terrain.",
  "Pathfinder improves route selection and recharges equipped movement utilities as though they had another copy.",
  "Pathfinder does not occupy a utility slot or grant a movement ability you haven't drafted.",
  "Regeneration restores health even while a fighter is attacking, moving or taking cover.",
  "Recuperation complements Regeneration by encouraging safe withdrawal and recovery between engagements.",
  "Injured fighters can take turns recovering while teammates remain engaged. Staying hidden is not always the best way to survive.",
  "A regenerating fighter may leave cover early if helping an ally is more valuable than continuing to heal.",
  "Inspiration speeds up the utility cooldowns of nearby allies. It does not accelerate the carrier's own cooldowns.",
  "An ally with Inspiration pairs well with fighters carrying several rechargeable utilities.",
  "Rally boosts nearby allies' movement speed on attack release, even before the attack lands.",
  "Expose marks a target for another teammate to consume. A fighter cannot consume its own mark.",
  "Resonance rewards attacking a target that a different teammate hit recently.",
  "Expose and Resonance reward teammates who engage the same opponent rather than splitting their attention.",
  "Aegis protects a threatened ally with a temporary shield, making it a useful support pick.",
  "Coordinated improves several stats while another teammate lives. Its bonuses disappear when the fighter is alone.",
  "Taunt briefly draws attention away from allies after a landed hit.",
  "Intercept can help a teammate under pressure by moving toward its attacker.",
  "Vanguard favors protecting allies, while Coordinator encourages fighting near allied engagements.",
  "Opening favors accessible opponents whose attacks are recovering.",
  "Opportunist can wait for rival factions to weaken each other, then look for an opening.",
  "Opportunist does not wait for rival factions to fight each other in an isolated duel.",
  "Adaptability helps a fighter abandon unproductive approaches and look for more accessible targets.",
  "Patience rewards useful holding positions, not simply standing still.",
  "Skirmisher helps fighters manage effective range and seek worthwhile pressure relief.",
  "Anchor and Steadfast can deny Follow Through's bonus attack by increasing the required traversal distance.",
  "Follow Through grants a bonus attack only after a complete traversal of the target. A partial push is not enough.",
  "Extra Follow Through copies increase the available push distance and speed, helping overcome stability.",
  "Flank grants a bonus attack after a useful reposition, without resetting the normal attack clock.",
  "Flank's bonus attack can trigger other attack modules, including Follow Through.",
  "Resolve reduces movement slows by 80% and grants 2 defense without using a utility slot.",
  "Disruption slows movement, not attack frequency. Resolve is a direct counter to the slow.",
  "Momentum rewards actual recent movement, including lateral movement and retreat.",
  "Mobile fighters can build Momentum while repositioning instead of needing to chase the same opponent.",
  "Precision rewards opening hits against opponents above 75% health.",
  "Restless discourages repeatedly attacking the same target, making it a possible partner for Precision.",
  "Sunder weakens defense for subsequent hits. The attack applying Sunder doesn't benefit from its new reduction.",
  "Burning damage ignores defense. It can be valuable against heavily armored fighters.",
  "Burning and Hazardous have activation cooldowns, so faster attacks don't always mean more frequent effects.",
  "Chain retains the full primary hit while dealing additional damage to a nearby opponent.",
  "Chain needs an additional enemy nearby and an unobstructed connection to that enemy.",
  "Piercing lets a single attack reach additional enemies, but projectiles still stop at solid terrain.",
  "Extra attack lanes widen coverage; the same enemy cannot be hit repeatedly by a single volley.",
  "Area increases melee reach and arc or projectile collision radius, not ranged projectile travel distance.",
  "Range increases projectile travel distance. Area increases the width of the projectile's hit footprint.",
  "Velocity improves ranged projectile speed or melee windup timing, not the number of attacks per second.",
  "Ricochet renews a projectile's travel range when it bounces, creating opportunities around obstacles.",
  "Melee Ricochet can slide opponents into terrain or other fighters for a temporary stun.",
  "Fortify grants temporary defense after landed attacks. Bulwark provides reactive defense when threatened.",
  "Siphon restores health based on actual direct damage dealt, not the attack's raw damage before defense.",
  "Retaliation responds to direct melee hits, not projectiles or ground damage.",
  "Focus helps finish an enemy that needs several more attacks. It does not activate for a trivial one-hit finish.",
  "Dash can help a fighter pursue a target or escape concentrated pressure.",
  "Dodge briefly evades attacks; Backstep relies on physically moving out of danger.",
  "Dash, Dodge and Backstep can cross harmful ground during protected transit, but must land safely.",
  "A second copy of a movement utility halves its cooldown without taking up a second slot.",
  "Active and passive utilities share two equipment slots. Attack and Tactics modules do not consume them.",
  "Growth trades movement and attack frequency for health, damage and reach.",
  "Shrink trades health, damage and reach for quicker movement and attacks.",
  "Growth and Shrink replace each other rather than stacking, and neither uses a utility slot.",
  "Recruiting adds a fighter but lowers every member's base health and damage by 15% per additional teammate.",
  "A specialized solo fighter and a mixed squad offer different strengths. Recruitment isn't the only path to victory.",
  "Bruisers have the highest base health and defense; Rogues are quicker; Ranged fighters have longer reach.",
  "Inspect opposing builds before drafting. Countering a strong opponent can be more useful than adding another generic upgrade.",
  "Round winners take no match health loss. One bad round doesn't decide the whole match.",
  "If multiple teams survive until the round timer expires, their remaining team health percentages determine placement.",
  "The previous round's last-place team drafts first, giving it a chance to improve its build.",
  "Use the Codex to compare a module's effect with and without it in a live engine demonstration."
]);
export const TIP_WINDOW_MS=15*60*1000;
const PRACTICAL_PER_WINDOW=14,RESEARCH_PER_WINDOW=3,LIVE_PER_WINDOW=3;
function windowOf(rows,offset,count){
 if(!rows.length)return [];
 return Array.from({length:Math.min(count,rows.length)},(_,i)=>rows[((offset+i)%rows.length+rows.length)%rows.length]);
}
// Stable for a feed window: clients advance their existing local cursor,
// rather than restarting the list on every refresh. Rotate the full library
// server-side to stay within the existing 20-tip client contract.
export function rotatingArenaTips(now,research=[],live=[]){
 const window=Math.floor(now/TIP_WINDOW_MS);
 const practical=windowOf(ARENA_TIPS,window*PRACTICAL_PER_WINDOW,PRACTICAL_PER_WINDOW);
 const extra=[...windowOf(research,window*RESEARCH_PER_WINDOW,RESEARCH_PER_WINDOW),...windowOf(live,window*LIVE_PER_WINDOW,LIVE_PER_WINDOW)];
 const result=[];
 for(let i=0;i<practical.length;i++){
  result.push(practical[i]);
  if(i%2===1&&extra.length)result.push(extra.shift());
 }
 return [...new Set([...result,...extra])].slice(0,20);
}
