// Tactics modify appraisal, not physical permission or raw module potency.
export function objectiveCompetence(u){
 const t=u.chassis.tactics||{};
 const stacks=k=>Math.min(3,Math.max(0,t[k]||0));
 return {routePlanning:Math.min(3,stacks('pathfinder')),recovery:Math.min(.6,.18*stacks('skirmish')+.12*stacks('adaptability')+.12*stacks('vanguard')),cooperation:Math.min(.7,.22*stacks('coordinator')+.18*stacks('vanguard')+.1*stacks('sentinel')),opportunity:Math.min(.6,.2*stacks('combatsense')+.15*stacks('opener')+.1*stacks('persistence')),adaptation:Math.min(.45,.15*stacks('adaptability'))};
}

// A charge in the existing utility system is a faster recharge, not a
// second instantaneous movement. Pathfinder adds one virtual copy, once;
// it never equips a missing utility, changes a slot or alters burst range.
export const RECHARGE_UTILITIES=Object.freeze(['dash','dodge','backstep','flank','intercept']);
export function utilityRechargeCopies(u,key){
 const n=Math.min(2,Math.max(0,u.chassis.mods[key]||0));
 return n&&RECHARGE_UTILITIES.includes(key)?n+Number((u.chassis.tactics?.pathfinder||0)>0):n;
}
export function utilityRechargeSeconds(base,u,key){
 return base/Math.max(1,utilityRechargeCopies(u,key));
}
