import {ANCHOR_TRAVERSAL_STABILITY,MAX_TRAVERSAL_STABILITY} from '../engine/config.js?v=engine-360-r16';

export const details={
 "passive:aegis":"Grant a threatened nearby ally a 12 HP temporary shield for 2s. Cooldown 6s.",
 "passive:inspiration":"Allies within 220 units recover utility cooldowns 35% faster.",
 "passive:anchor":`When threatened in a valid holding position, gain 4 defense and increase the movement budget needed to traverse this fighter with Follow Through by ${ANCHOR_TRAVERSAL_STABILITY*100}% for 1.5s. Combines with Steadfast, capped at +${MAX_TRAVERSAL_STABILITY*100}% traversal cost. Cooldown 6s.`,
 "passive:wake":"Movement leaves short-lived slowing patches, 18% movement slow. One patch per 0.5s, lasts 1.2s. The carrier and allies inside its active trail ignore nonlethal ground damage, including Hazardous. Does not protect against lethal terrain or direct attacks.",
 "passive:repulsion":"When threatened, push nearby opponents away. Cooldown 6s.",
 'passive:regen':'Occupies one of two shared Utility slots. Passively restore 2 HP per second, up to this fighter\'s maximum HP. Unique per fighter.',
 "passive:bulwark":"Occupies one of two Utility slots. When a substantial hit is imminent or at least two enemies are nearby, gain 3 defense for 2 seconds. Cooldown: 6 seconds. Unique per fighter.",
 'passive:haste':'Occupies one of two shared Utility slots. When pursuing an enemy or retreating under threat, gain 40% movement speed for 1.5 seconds. Cooldown: 5 seconds. Unique per fighter.',
 'passive:focus':'Occupies one of two shared Utility slots. When multiple attacks could finish an enemy soon, attack 35% faster for 1.5 seconds. Does not activate for a trivial one-hit finish. Cooldown: 6 seconds. Unique per fighter.',
 "passive:retaliation":"Occupies one of two Utility slots. After receiving a direct melee hit, the next attack within 4 seconds gains 3 raw damage. Unique per fighter."
};
export const summaries={
 "passive:aegis":"Shield threatened ally",
 "passive:inspiration":"Ally cooldown recovery +35% within 220 units",
 "passive:anchor":"Hold ground · +50% traversal cost",
 "passive:wake":"Slowing trail · shelter allies from ground damage",
 "passive:repulsion":"Reactive space creation",
 'passive:regen':'Utility slot · restore 2 HP/s',
 "passive:bulwark":"Utility slot · reactive +3 defense",
 'passive:haste':'Utility slot · reactive +40% movement speed',
 'passive:focus':'Utility slot · reactive faster attacks',
 "passive:retaliation":"Utility slot · next attack after receiving a melee hit gains +3 damage"
};
