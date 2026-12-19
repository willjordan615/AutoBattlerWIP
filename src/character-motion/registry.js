import {EMOTE_NAMES} from '../armory-emotes.js?v=2026-12-18-movement-efficiency-6114';
import {key,clamp,TAU} from './math.js?v=2026-12-18-movement-efficiency-6114';
import {types,role,ARMORY_ACTION_POSES,ARMORY_ATTACK_VARIANTS,readyPoseKey} from './action-poses.js?v=2026-12-18-movement-efficiency-6114';
import {ARMORY_MOBILITY_LABELS,mobilityKeys,sampleArmoryMobility} from './mobility.js?v=2026-12-18-movement-efficiency-6114';
import {ARMORY_MOVEMENT_ATTACKS,movementAttackKeys,movementAttackPose} from './movement-attacks.js?v=2026-12-18-movement-efficiency-6114';
import {sampleArmoryEmote} from './emotes.js?v=2026-12-18-movement-efficiency-6114';
import {normalizeArmoryPose} from './pose-library.js?v=2026-12-18-movement-efficiency-6114';
import {armoryMotionPose} from './playback.js?v=2026-12-18-movement-efficiency-6114';
export const ARMORY_CLIPS=Object.freeze(Object.fromEntries([
 ['idle',[key('idle')]],['walk',ARMORY_ACTION_POSES.bruiser.slice(0,4)],
 ...types.flatMap(type=>[
  [type+'Idle',[ARMORY_ACTION_POSES[type][type==='rogue'?2:0]]],
  [type+'Walk',ARMORY_ACTION_POSES[type].slice(0,4)],
  [type+'Attack',[readyPoseKey(type),...ARMORY_ACTION_POSES[type].slice(4)]],
  [type+'Windup',[ARMORY_ACTION_POSES[type][0],ARMORY_ACTION_POSES[type][4]]],
  [type+'Recovery',[...ARMORY_ACTION_POSES[type].slice(5),ARMORY_ACTION_POSES[type][0]]],
  ...ARMORY_ATTACK_VARIANTS[type].slice(1).map((v,i)=>[type+'Attack'+(i+2),[readyPoseKey(type),...v,readyPoseKey(type)]]),
  ...Object.keys(EMOTE_NAMES).map(id=>[type+'Emote:'+id,[readyPoseKey(type)]]),
  ...Object.keys(ARMORY_MOBILITY_LABELS).map(ability=>[type+'Mobility:'+ability,mobilityKeys(type,ability)]),
  ...ARMORY_MOVEMENT_ATTACKS.map(ability=>[type+'MobilityAttack:'+ability,movementAttackKeys(type,ability)])
 ])
]));
// All finite full-speed clips for draft prewarming and visual review.
// The transition-to-idle subframes are assembled only when needed.
export function armoryWarmPoses(type){
 const found=new Map();
 for(const phase of ['Idle','Walk','Windup','Recovery'])for(let i=0;i<=48;i++){
  const pose=sampleArmoryClip(type+phase,i/48);found.set(JSON.stringify(pose),pose);
 }
 return [...found.values()];
}
export function sampleArmoryClip(name,progress){
 const t=clamp(Number.isFinite(progress)?progress:0,0,1);
 if(name==='idle'||!Object.hasOwn(ARMORY_CLIPS,name))return normalizeArmoryPose('idle');
 const type=role(types.find(x=>name.startsWith(x)));
 if(name.includes('Emote:'))return sampleArmoryEmote(type,name.split(':')[1],t);
 if(name.includes('MobilityAttack:')){
  const ability=name.split(':')[1];
  if(t<.20)return sampleArmoryMobility(type,ability,t/.20*.22);
  const phase=t<.55?'windup':'recovery',elapsed=t<.55?(t-.20)/.35:(t-.55)/.45;
  return movementAttackPose(type,ability,phase,clamp(elapsed,0,1));
 }
 if(name.includes('Mobility:'))return sampleArmoryMobility(type,name.split(':')[1],t);
 if(name.endsWith('Idle'))return armoryMotionPose({type},0,false);
 if(name==='walk'||name.endsWith('Walk'))return armoryMotionPose({type,motionBlend:1,gaitPhase:t*TAU},0);
 const match=name.match(/Attack(\d*)$/);
 if(match){const visualAttackVariant=match[1]?Number(match[1])-1:0,attackPhase=t<.45?'windup':'recovery',poseElapsed=t<.45?t/.45:(t-.45)/.55;return armoryMotionPose({type,visualAttackVariant,attackPhase,attackDuration:1,poseElapsed},0);}
 const attackPhase=name.endsWith('Windup')?'windup':'recovery';
 return armoryMotionPose({type,attackPhase,attackDuration:1,poseElapsed:t},0);
}
