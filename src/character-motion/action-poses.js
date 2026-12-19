import {actionPoses as bruiserPoses,attackVariants as bruiserAttacks} from './clips/bruiser-attack.js?v=2026-12-18-movement-efficiency-6114';
import {actionPoses as roguePoses,attackVariants as rogueAttacks} from './clips/rogue-attack.js?v=2026-12-18-movement-efficiency-6114';
import {actionPoses as rangedPoses,attackVariants as rangedAttacks} from './clips/ranged-attack.js?v=2026-12-18-movement-efficiency-6114';
export const ARMORY_ACTION_POSES=Object.freeze({bruiser:bruiserPoses,rogue:roguePoses,ranged:rangedPoses});
export const ARMORY_ATTACK_VARIANTS=Object.freeze({bruiser:bruiserAttacks,rogue:rogueAttacks,ranged:rangedAttacks});
export const types=['bruiser','rogue','ranged'];
export const role=t=>types.includes(t)?t:'bruiser';
export function readyPoseKey(type){return ARMORY_ACTION_POSES[type][type==='rogue'?2:0];}
export function armoryAttackVariant(type,value){const clips=ARMORY_ATTACK_VARIANTS[role(type)];return Number.isInteger(value)&&value>=0?value%clips.length:0;}
