// Tactics modify appraisal, not physical permission or raw module potency.
export function objectiveCompetence(u){
 const t=u.chassis.tactics||{};
 const stacks=k=>Math.min(3,Math.max(0,t[k]||0));
 return {routePlanning:Math.min(3,stacks('pathfinder')),recovery:Math.min(.6,.18*stacks('skirmish')+.12*stacks('adaptability')+.12*stacks('vanguard')),cooperation:Math.min(.7,.22*stacks('coordinator')+.18*stacks('vanguard')+.1*stacks('sentinel')),opportunity:Math.min(.6,.2*stacks('combatsense')+.15*stacks('opener')+.1*stacks('persistence')),adaptation:Math.min(.45,.15*stacks('adaptability'))};
}
