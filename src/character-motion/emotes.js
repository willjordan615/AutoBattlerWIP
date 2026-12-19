import {strut as strutClip} from './clips/emotes/strut.js?v=2026-12-18-movement-efficiency-6114';
import {arrival as arrivalClip} from './clips/emotes/arrival.js?v=2026-12-18-movement-efficiency-6114';
import {stretch as stretchClip} from './clips/emotes/stretch.js?v=2026-12-18-movement-efficiency-6114';
import {hello as helloClip} from './clips/emotes/hello.js?v=2026-12-18-movement-efficiency-6114';
import {beckon as beckonClip} from './clips/emotes/beckon.js?v=2026-12-18-movement-efficiency-6114';
import {dismiss as dismissClip} from './clips/emotes/dismiss.js?v=2026-12-18-movement-efficiency-6114';
import {yawn as yawnClip} from './clips/emotes/yawn.js?v=2026-12-18-movement-efficiency-6114';
import {challenge as challengeClip} from './clips/emotes/challenge.js?v=2026-12-18-movement-efficiency-6114';
import {pump as pumpClip} from './clips/emotes/pump.js?v=2026-12-18-movement-efficiency-6114';
import {hop as hopClip} from './clips/emotes/hop.js?v=2026-12-18-movement-efficiency-6114';
import {bow as bowClip} from './clips/emotes/bow.js?v=2026-12-18-movement-efficiency-6114';
import {salute as saluteClip} from './clips/emotes/salute.js?v=2026-12-18-movement-efficiency-6114';
import {dance as danceClip} from './clips/emotes/dance.js?v=2026-12-18-movement-efficiency-6114';
import {triumph as triumphClip} from './clips/emotes/triumph.js?v=2026-12-18-movement-efficiency-6114';
import {glance as glanceClip} from './clips/emotes/glance.js?v=2026-12-18-movement-efficiency-6114';
import {adjust as adjustClip} from './clips/emotes/adjust.js?v=2026-12-18-movement-efficiency-6114';
import {acrobat as acrobatClip} from './clips/emotes/acrobat.js?v=2026-12-18-movement-efficiency-6114';
import {grandEntrance as grandEntranceClip} from './clips/emotes/grand-entrance.js?v=2026-12-18-movement-efficiency-6114';
import {showoff as showoffClip} from './clips/emotes/showoff.js?v=2026-12-18-movement-efficiency-6114';
import {meditation as meditationClip} from './clips/emotes/meditation.js?v=2026-12-18-movement-efficiency-6114';
import {lateArrival as lateArrivalClip} from './clips/emotes/late-arrival.js?v=2026-12-18-movement-efficiency-6114';
import {sleepyhead as sleepyheadClip} from './clips/emotes/sleepyhead.js?v=2026-12-18-movement-efficiency-6114';
import {heelClick as heelClickClip} from './clips/emotes/heel-click.js?v=2026-12-18-movement-efficiency-6114';
import {breakdance as breakdanceClip} from './clips/emotes/breakdance.js?v=2026-12-18-movement-efficiency-6114';
import {disbelief as disbeliefClip} from './clips/emotes/disbelief.js?v=2026-12-18-movement-efficiency-6114';
import {exhausted as exhaustedClip} from './clips/emotes/exhausted.js?v=2026-12-18-movement-efficiency-6114';
import {happyFeet as happyFeetClip} from './clips/emotes/happy-feet.js?v=2026-12-18-movement-efficiency-6114';
import {curtainCall as curtainCallClip} from './clips/emotes/curtain-call.js?v=2026-12-18-movement-efficiency-6114';
import {doubleFlex as doubleFlexClip} from './clips/emotes/double-flex.js?v=2026-12-18-movement-efficiency-6114';
import {syncDance as syncDanceClip} from './clips/emotes/sync-dance.js?v=2026-12-18-movement-efficiency-6114';
import {groupBow as groupBowClip} from './clips/emotes/group-bow.js?v=2026-12-18-movement-efficiency-6114';
import {role,readyPoseKey} from './action-poses.js?v=2026-12-18-movement-efficiency-6114';
import {clamp,TAU} from './math.js?v=2026-12-18-movement-efficiency-6114';
import {normalizeArmoryPose} from './pose-library.js?v=2026-12-18-movement-efficiency-6114';
import {segment} from './interpolation.js?v=2026-12-18-movement-efficiency-6114';
import {sampleHighFive} from './clips/high-five.js?v=2026-12-18-movement-efficiency-6114';
// Cartoon gesture keys: pose contrasts, a held expression, then accessory settle.
// All prop and body transforms remain shared; no new sprites or renderer.
const emoteKeys=new Map();
function buildEmoteKeys(type){
 const ready=readyPoseKey(type),ranged=type==='ranged';
 // The near arm and the equipment silhouette must remain visible at phone
 // scale. Far-arm-only gestures were obscured by helmets and oversized hats.
 const crouch={...ready,legs:4,upperY:13,bodyAngle:.12,bodyScaleY:.94,bodyScaleX:1.05,clothAngle:.16};
 const raised={...ready,legs:4,nearShape:'backswing',nearHand:7,near:1.85,weaponAngle:ranged?-1.45:-1.10,farShape:'extended',farHand:2,far:-.10,headAngle:-.10,upperY:-5,bodyAngle:-.12,clothAngle:-.20,front:true};
 const wave={...raised,near:1.20,weaponAngle:ranged?-1.25:-2.0,bodyAngle:.09,headAngle:.12,clothAngle:.18};
 const proud={...ready,legs:4,bodyAngle:-.17,upperY:-8,headAngle:.16,farShape:'extended',far:-.12,clothAngle:-.16};
 const lean={...ready,legs:3,bodyAngle:.35,upperX:10,upperY:10,headAngle:-.12,clothAngle:.26};
 const hop={...raised,upperY:3,bodyLift:ranged?12:20,nearLegLift:17,farLegLift:15,nearLegX:15,farLegX:-12,bodyAngle:.12};
 const gesture={...ready,nearShape:'extended',nearHand:7,near:-.35,weaponAngle:ranged?-1.40:.42,farShape:'extended',farHand:2,far:.12,upperX:11,bodyAngle:.16,headAngle:-.10,clothAngle:-.24,front:true};
 const presets={ready,ranged,crouch,raised,wave,proud,lean,hop,gesture};
 return {
  strut:strutClip(presets),
  arrival:arrivalClip(presets),
  stretch:stretchClip(presets),
  hello:helloClip(presets),
  beckon:beckonClip(presets),
  dismiss:dismissClip(presets),
  yawn:yawnClip(presets),
  challenge:challengeClip(presets),
  pump:pumpClip(presets),
  hop:hopClip(presets),
  bow:bowClip(presets),
  salute:saluteClip(presets),
  dance:danceClip(presets),
  triumph:triumphClip(presets),
  glance:glanceClip(presets),
  adjust:adjustClip(presets)
 };
}
// Expanded personality clips use individually timed, held silhouettes.
// Keep body lift conservative for tall headwear and reuse the shared roll transform.
const personalityKeys=new Map();
function buildPersonalityKeys(type){
 const ready=readyPoseKey(type),ranged=type==='ranged',lift=ranged?10:17;
 const open={...ready,legs:4,nearShape:'extended',nearHand:7,near:-.7,farShape:'extended',farHand:2,far:-.6,weaponAngle:ranged?-1.4:.35,front:true};
 const crouch={...ready,legs:4,upperY:13,bodyScaleY:.94,bodyScaleX:1.06,bodyAngle:.12,headAngle:-.12};
 const flex={...ready,legs:4,nearShape:'bent',nearHand:7,near:1.6,farShape:'bent',farHand:2,far:-1.1,upperY:2,headAngle:.1,weaponAngle:ranged?-1.45:-1.2,front:true};
 const bow={...open,bodyAngle:.43,upperX:8,upperY:13,headAngle:-.16,nearLegX:-8,farLegX:11,clothAngle:.28};
 const air={...open,bodyLift:lift,upperY:4,nearLegLift:13,farLegLift:11,nearLegX:8,farLegX:-8};
 const strideA={...ready,legs:4,bodyAngle:.24,nearLegLift:17,nearLegX:16,farLegX:-12,upperX:5,near:.4,far:-.3};
 const strideB={...ready,legs:4,bodyAngle:.22,farLegLift:17,farLegX:16,nearLegX:-12,upperX:5,near:-.35,far:.4};
 const tuck={...crouch,nearLegLift:16,farLegLift:16,nearLegX:5,farLegX:-5,nearShape:'bent',near:.4,farShape:'guard',far:-.3,upperY:8};
 const stretch={...flex,near:2,far:-1.45,upperY:2,bodyAngle:-.12,headAngle:.14};
 const seated={...crouch,bodyScaleY:.82,upperY:18,nearLegX:17,farLegX:13,nearLegLift:13,farLegLift:10,bodyAngle:-.12,headAngle:-.19};
 const presets={ready,ranged,lift,open,crouch,flex,bow,air,strideA,strideB,tuck,stretch,seated};
 return {
  acrobat:acrobatClip(presets),
  grandEntrance:grandEntranceClip(presets),
  showoff:showoffClip(presets),
  meditation:meditationClip(presets),
  lateArrival:lateArrivalClip(presets),
  sleepyhead:sleepyheadClip(presets),
  heelClick:heelClickClip(presets),
  breakdance:breakdanceClip(presets),
  disbelief:disbeliefClip(presets),
  exhausted:exhaustedClip(presets),
  happyFeet:happyFeetClip(presets),
  curtainCall:curtainCallClip(presets),
  doubleFlex:doubleFlexClip(presets),
  syncDance:syncDanceClip(presets),
  groupBow:groupBowClip(presets)
 };
}
function samplePersonality(type,id,t){
 if(!personalityKeys.has(type))personalityKeys.set(type,buildPersonalityKeys(type));
 const timelines=personalityKeys.get(type),keys=Object.hasOwn(timelines,id)?timelines[id]:null;if(!keys)return null;
 let i=1;while(i<keys.length-1&&t>keys[i][0])i++;
 const [a,p]=keys[i-1],[b,q]=keys[i];let pose=segment(p,q,(t-a)/(b-a),3);
 if(id==='acrobat'||id==='breakdance'){
  const start=id==='acrobat'?.22:.26,end=id==='acrobat'?.66:.68;
  if(t>start&&t<end)pose=normalizeArmoryPose({...pose,rollAngle:TAU*clamp((t-start)/(end-start),0,1),rollTuck:1});
 }
 return pose;
}

export function sampleArmoryEmote(type,id,t){
 if(id==='highfive')return sampleHighFive(type,t);
 type=role(type);t=clamp(t,0,1);const ready=readyPoseKey(type);
 if(t===0||t===1)return normalizeArmoryPose(ready);
 const personality=samplePersonality(type,id,t);if(personality)return personality;
 if(!emoteKeys.has(type))emoteKeys.set(type,buildEmoteKeys(type));
 const catalog=emoteKeys.get(type),keys=Object.hasOwn(catalog,id)?catalog[id]:null;
 if(!keys||t===0||t===1)return normalizeArmoryPose(ready);
 const [a,b,c]=keys;
 if(t<.16)return segment(ready,a,t/.16,2);
 if(t<.30)return segment(a,b,(t-.16)/.14,2);
 if(t<.56)return normalizeArmoryPose(b);
 if(t<.72)return segment(b,c,(t-.56)/.16,2);
 if(t<.83)return normalizeArmoryPose(c);
 return segment(c,ready,(t-.83)/.17,2);
}
