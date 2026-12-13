// Modular whole-character blocking, based on the illustrated miniature pose atlas.
// Authored key silhouettes, finite in-betweens and a shared semantic clock.
// All geometry is cosmetic. No gameplay RNG or timing changes.
import {ARMORY} from './armory-data.js?v=2026-12-12-champions-rewards-611';
import {EMOTE_NAMES} from './armory-emotes.js?v=2026-12-12-champions-rewards-611';
const poses=ARMORY.base.poseExamples,clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),TAU=Math.PI*2;
const key=(name,near=0,far=0,bodyAngle=0,extra={})=>Object.freeze({name,near,far,bodyAngle,...extra});
const mix=(a,b,t)=>a+(b-a)*t,smooth=t=>t*t*(3-2*t),angleDelta=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
// Independent side-specific arm drawings from the original production atlas.
// Existing measured examples are the starting points; the spare bent arm
// and horizontal arm get their own shoulder/wrist registration.
const limb=(arm,armDest,hand,handDest,wrist,grip)=>({arm,armDest,hand,handDest,wrist,grip});
export const ARMORY_LIMB_SHAPES=Object.freeze({
 near:Object.freeze({
  relaxed:poses.idle.near,step:poses.step.near,bent:poses.wide.near,
  backswing:limb('arm-1',[59,130,43,55],'hand-7',[63,166,30,26],[78,173],[78,182]),
  extended:limb('arm-6',[76,126,67,42],'hand-7',[117,137,31,27],[132,144],[132,153])
 }),
 far:Object.freeze({
  relaxed:poses.idle.far,step:poses.step.far,guard:poses.wide.far,
  raised:limb('arm-3',[143,128,43,41],'hand-3',[163,153,27,24],[176,159],[176,167]),
  extended:limb('arm-6',[145,127,59,37],'hand-1',[176,139,27,24],[190,145],[190,153])
 })
});
// Relative landmarks on each extracted hand drawing. The wrist is the
// attachment; grip is used for props or the end of a gesture. Hand 2 is
// an open palm, 5 a pinch, 6 a pointing gesture, 7 a closed grip.
const HAND_LANDMARKS=Object.freeze([
 [.51,.25,.51,.58],[.50,.25,.50,.59],[.52,.83,.53,.42],[.51,.25,.51,.58],
 [.50,.24,.50,.58],[.50,.25,.55,.52],[.19,.55,.83,.45],[.50,.25,.50,.58]
]);
export function armoryLimbPose(value,side){
 const p=normalizeArmoryPose(value),shape=p[side+'Shape'],q=ARMORY_LIMB_SHAPES[side]?.[shape]||poses[p.name][side];
 const index=p[side+'Hand'];if(index===undefined)return q;
 const id='hand-'+index,src=ARMORY.base.parts[id],base=q.handDest,scale=base[3]/ARMORY.base.parts[q.hand][3],w=src[2]*scale,h=src[3]*scale;
 const [wx,wy,gx,gy]=HAND_LANDMARKS[index],x=q.wrist[0]-w*wx,y=q.wrist[1]-h*wy;
 return {...q,hand:id,handDest:[x,y,w,h],grip:[x+w*gx,y+h*gy]};
}
export const ARMORY_LEG_STANCES=Object.freeze({1:[69,170,112,55],3:[58,169,128,55],4:[57,168,129,55],5:[57,170,132,55],6:[64,170,119,55],7:[62,170,117,55]});
// Eight source-cell equivalents: ready, three gait cells, windup,
// contact, follow-through, settle. Body tilt is anchored to the coin;
// both the equipment and its effect sockets inherit that same transform.
export const ARMORY_ACTION_POSES=Object.freeze({
 bruiser:Object.freeze([
  key('idle',0,0,0,{weaponAngle:2.38}),
  key('step',-.20,.10,.035,{upperX:3,upperY:1,headAngle:-.035,clothAngle:-.08,nearLegLift:12,nearLegAngle:-.23,nearLegX:5,farLegX:-3,legs:5,nearShape:'step',farShape:'step',weaponAngle:2.1}),
  key('idle',.13,-.05,-.025,{upperX:-1,upperY:3,headAngle:.025,clothAngle:.05,legs:3,nearShape:'backswing',nearHand:0,weaponAngle:2.5}),
  key('wide',-.12,-.10,.045,{upperX:4,upperY:-3,headAngle:-.04,clothAngle:.08,farLegLift:12,farLegAngle:.23,farLegX:5,nearLegX:-3,legs:7,weaponAngle:2.2}),
  key('reach',2.05,-.20,-.14,{upperX:-8,upperY:5,headAngle:.10,clothAngle:.09,legs:3,nearShape:'backswing',nearHand:7,farShape:'guard',weaponAngle:-1.10,front:true}),
  key('reach',-.30,-.18,.20,{upperX:12,upperY:5,headAngle:-.12,clothAngle:-.22,legs:4,nearShape:'extended',nearHand:7,nearReach:1.15,weaponAngle:-.22,front:true}),
  key('wide',-.30,.04,.08,{upperX:5,upperY:5,headAngle:-.04,clothAngle:-.18,legs:6,nearShape:'bent',nearHand:4,weaponAngle:.48,front:true}),
  key('step',.08,0,.02,{upperX:1,upperY:-2,clothAngle:.04,legs:1,weaponAngle:2.05})]),
 rogue:Object.freeze([
  key('step',-.12,-.04,.035,{upperX:4,upperY:3,headAngle:-.025,clothAngle:-.07,legs:5,weaponAngle:-.28}),
  key('wide',-.14,.12,.04,{upperX:1,upperY:-5,headAngle:-.045,clothAngle:.08,nearLegLift:14,nearLegAngle:-.24,nearLegX:7,farLegX:-4,legs:6,nearShape:'bent',farShape:'step',weaponAngle:-.32}),
  key('step',-.20,0,.015,{weaponAngle:-.45}),
  key('wide',.03,-.14,.055,{upperX:3,upperY:-3,headAngle:-.05,clothAngle:-.09,farLegLift:14,farLegAngle:.24,farLegX:7,nearLegX:-4,legs:7,weaponAngle:-.15}),
  key('reach',1.9,-.20,-.10,{upperX:-6,upperY:5,headAngle:.075,clothAngle:.10,legs:3,nearShape:'backswing',nearHand:7,farShape:'step',weaponAngle:-2.45,front:true}),
  key('reach',-.26,-.27,.18,{upperX:12,upperY:4,headAngle:-.11,clothAngle:-.23,legs:5,nearShape:'extended',nearHand:7,nearReach:1.15,weaponAngle:-.08,front:true}),
  key('reach',.28,-.05,.09,{upperX:6,upperY:2,headAngle:-.06,clothAngle:-.19,legs:6,nearShape:'extended',nearHand:3,weaponAngle:.28,front:true}),
  key('step',-.20,0,.015,{weaponAngle:-.45})]),
 ranged:Object.freeze([
  key('idle',0,-.35,0,{nearHand:2,weaponAngle:-1.15}),
  key('step',-.08,-.40,.03,{upperX:2,upperY:0,headAngle:-.025,clothAngle:-.08,nearLegLift:11,nearLegAngle:-.20,nearLegX:4,farLegX:-3,legs:5,nearShape:'step',nearHand:4,farShape:'guard',weaponAngle:-1.12}),
  key('idle',.08,-.32,-.025,{upperX:-1,upperY:3,headAngle:.025,clothAngle:.05,legs:3,weaponAngle:-1.18}),
  key('wide',.10,-.40,.03,{upperX:3,upperY:-3,headAngle:-.035,clothAngle:.09,farLegLift:11,farLegAngle:.20,farLegX:4,nearLegX:-3,legs:7,weaponAngle:-1.1}),
  key('reach',-.32,-.40,-.08,{upperX:-5,upperY:3,headAngle:.06,clothAngle:.08,legs:3,nearShape:'bent',nearHand:5,farShape:'raised',farHand:1,weaponAngle:-1.55,bowDraw:true}),
  key('reach',-.15,-.22,.12,{upperX:7,upperY:1,headAngle:-.07,clothAngle:-.11,legs:4,nearShape:'extended',nearHand:6,farShape:'extended',farHand:7,weaponAngle:-.64,front:true}),
  key('wide',.05,-.42,.06,{upperX:3,upperY:3,headAngle:-.04,clothAngle:-.15,legs:6,nearHand:2,farShape:'raised',weaponAngle:-1.02}),
  key('step',-.06,-.38,.02,{upperY:-2,clothAngle:.04,legs:1,weaponAngle:-1.12})])
});
const types=['bruiser','rogue','ranged'];
const role=t=>types.includes(t)?t:'bruiser';
function readyPoseKey(type){return ARMORY_ACTION_POSES[type][type==='rogue'?2:0];}
// Alternate visual accents share the same engine event boundaries. Each
// entry is an authored anticipation / release / follow-through triplet;
// settle and ready use the common chassis stance. No game state changes.
const accent=(type,index,extra)=>Object.freeze({...ARMORY_ACTION_POSES[type][index],...extra});
export const ARMORY_ATTACK_VARIANTS=Object.freeze({
 bruiser:Object.freeze([
  Object.freeze([ARMORY_ACTION_POSES.bruiser[4],ARMORY_ACTION_POSES.bruiser[5],ARMORY_ACTION_POSES.bruiser[6]]),
  Object.freeze([
   accent('bruiser',4,{near:2.15,weaponAngle:-.72,upperX:-4,upperY:0,headAngle:.06,clothAngle:.08}),
   accent('bruiser',5,{near:.12,weaponAngle:.50,upperX:9,upperY:5,headAngle:-.12,clothAngle:-.19}),
   accent('bruiser',6,{near:-.15,weaponAngle:1.20,upperX:3,upperY:4,clothAngle:-.16})]),
  Object.freeze([
   accent('bruiser',4,{nearShape:'bent',near:.48,weaponAngle:1.72,upperX:-5,upperY:6,headAngle:.04,bodyAngle:-.08}),
   accent('bruiser',5,{near:.04,weaponAngle:-.32,upperX:10,upperY:1,bodyAngle:.14}),
   accent('bruiser',6,{nearShape:'step',near:.12,weaponAngle:.78,upperX:3,upperY:3})])
 ]),
 rogue:Object.freeze([
  Object.freeze([ARMORY_ACTION_POSES.rogue[4],ARMORY_ACTION_POSES.rogue[5],ARMORY_ACTION_POSES.rogue[6]]),
  Object.freeze([
   accent('rogue',4,{nearShape:'bent',near:.38,weaponAngle:1.9,upperX:-4,upperY:6,bodyAngle:-.06}),
   accent('rogue',5,{near:-.05,weaponAngle:.38,upperX:10,upperY:1,clothAngle:-.20}),
   accent('rogue',6,{nearShape:'bent',near:-.12,weaponAngle:.70,upperX:3,upperY:3})]),
  Object.freeze([
   accent('rogue',4,{near:2.05,weaponAngle:-1.45,upperX:-4,upperY:1,headAngle:.05}),
   accent('rogue',5,{near:.35,weaponAngle:-.45,upperX:7,upperY:2,bodyAngle:.12}),
   accent('rogue',6,{nearShape:'step',near:.12,weaponAngle:.05,upperX:4,upperY:3})])
 ]),
 ranged:Object.freeze([
  Object.freeze([ARMORY_ACTION_POSES.ranged[4],ARMORY_ACTION_POSES.ranged[5],ARMORY_ACTION_POSES.ranged[6]]),
  Object.freeze([
   accent('ranged',4,{far:-.95,near:.14,upperX:-5,upperY:-4,headAngle:.05,weaponAngle:-1.75}),
   ARMORY_ACTION_POSES.ranged[5],
   accent('ranged',6,{nearHand:6,nearShape:'extended',near:-.35,far:-.15,upperX:4,upperY:2,weaponAngle:-.95})])
 ])
});
export function armoryAttackVariant(type,value){const clips=ARMORY_ATTACK_VARIANTS[role(type)];return Number.isInteger(value)&&value>=0?value%clips.length:0;}
// Authored fantasy miniature movement accents, independent of apparel.
// Each clip has a burst silhouette and a landing/settle silhouette.
// The actual world position is always supplied by the engine.
export const ARMORY_MOBILITY_LABELS=Object.freeze({dash:'Dash',dodge:'Dodge roll',backstep:'Backstep',flank:'Flank',intercept:'Intercept',followthrough:'Follow-through',disengage:'Disengage'});
export const ARMORY_MOBILITY_DURATION=Object.freeze({dash:.40,dodge:.38,backstep:.44,flank:.46,intercept:.40,followthrough:.30,disengage:.30});
// Each action has its own silhouette and timing, not just a lean offset.
// Positive body tilt leads forward; boot translations are local to the coin.
const MOBILITY_POSES=Object.freeze({
 dash:[{legs:3,upperX:-5,upperY:10,bodyAngle:-.08,nearLegX:-6,farLegX:6,clothAngle:.16},
  {legs:4,bodyAngle:.52,upperX:10,upperY:12,bodyScaleX:1.10,bodyScaleY:.76,nearLegX:-18,farLegX:15,nearLegLift:8,nearLegAngle:-.34,headAngle:-.20,clothAngle:-.40,near:.30,far:-.05,nearShape:'backswing',farShape:'extended'},
  {legs:4,bodyAngle:.26,upperX:8,upperY:12,bodyScaleY:.86,nearLegX:12,farLegX:-12,headAngle:-.12,clothAngle:-.28},
  {legs:3,bodyAngle:.06,upperX:3,upperY:5,clothAngle:.18}],
 dodge:[{legs:1,bodyAngle:.04,upperX:0,upperY:13,nearLegLift:18,farLegLift:18,nearLegX:5,farLegX:-5,nearLegAngle:-.28,farLegAngle:.28,headAngle:-.10,clothAngle:.18,near:.25,far:-.25},{legs:4,bodyAngle:-.08,upperX:0,upperY:10,clothAngle:-.10,headAngle:.04}],
 backstep:[{legs:3,upperX:5,upperY:9,bodyAngle:.09,far:-.18,clothAngle:-.14},
  {legs:4,bodyAngle:-.44,upperX:-10,upperY:4,bodyLift:23,bodyScaleY:.82,nearLegLift:16,farLegLift:11,nearLegX:16,farLegX:-11,nearLegAngle:.32,farLegAngle:.28,headAngle:.22,clothAngle:.40,near:-.60,far:-.48,nearShape:'extended',farShape:'guard'},
  {legs:4,bodyAngle:-.20,upperX:-6,upperY:12,bodyScaleY:.86,bodyScaleX:1.08,nearLegX:12,farLegX:-13,clothAngle:.24,far:-.22},
  {legs:3,upperX:-2,upperY:4,clothAngle:-.12}],
 flank:[{legs:4,bodyAngle:-.24,upperX:-9,upperY:11,bodyScaleY:.84,nearLegX:-9,farLegX:10,clothAngle:.26},
  {legs:4,bodyAngle:.05,upperX:7,upperY:1,bodyLift:35,bodyScaleX:.92,bodyScaleY:.77,nearLegLift:18,farLegLift:17,nearLegX:16,farLegX:-16,nearLegAngle:-.32,farLegAngle:.32,headAngle:-.14,clothAngle:-.39,near:-.78,far:.54,nearShape:'extended',farShape:'raised'},
  {legs:4,bodyAngle:.32,upperX:9,upperY:12,bodyScaleY:.82,bodyScaleX:1.08,nearLegX:13,farLegX:-13,headAngle:-.13,clothAngle:.28,near:.25,far:-.14},
  {legs:3,bodyAngle:-.07,upperX:-2,upperY:4,clothAngle:-.10}],
 intercept:[{legs:3,upperY:8,bodyAngle:-.08,far:.08,clothAngle:.12},
  {legs:3,bodyAngle:.19,upperX:11,upperY:2,bodyScaleY:.95,nearLegX:-11,farLegX:11,nearLegLift:12,nearLegAngle:-.25,headAngle:-.12,clothAngle:-.28,near:.16,far:-.78,farShape:'extended'},
  {legs:4,bodyAngle:-.09,upperX:6,upperY:10,bodyScaleY:.89,bodyScaleX:1.06,nearLegX:-8,farLegX:8,far:-.62,farShape:'extended',clothAngle:-.18},
  {legs:3,upperY:5,far:-.32,clothAngle:.08}],
 followthrough:[{legs:3,bodyAngle:.04,upperX:4,upperY:4,clothAngle:.04},
  {legs:3,bodyAngle:.21,upperX:12,upperY:-6,bodyScaleY:1.03,nearLegLift:17,nearLegX:12,farLegX:-10,nearLegAngle:-.30,headAngle:-.12,clothAngle:-.32,near:-.25,far:.20},
  {legs:3,bodyAngle:.12,upperX:7,upperY:5,farLegLift:10,nearLegX:-8,farLegX:9,farLegAngle:.25,clothAngle:-.22},
  {legs:4,upperX:3,upperY:3,clothAngle:.08}],
 disengage:[{legs:3,upperX:4,upperY:7,bodyAngle:.08,near:.18,clothAngle:-.08},
  {legs:3,bodyAngle:-.19,upperX:-11,upperY:-5,bodyScaleY:1.03,farLegLift:15,farLegX:-11,nearLegX:9,farLegAngle:.30,headAngle:.11,clothAngle:.32,near:.63,far:.30},
  {legs:3,bodyAngle:-.10,upperX:-6,upperY:-3,nearLegLift:16,nearLegX:-9,farLegX:8,nearLegAngle:.22,clothAngle:.22},
  {legs:4,upperX:-3,upperY:5,clothAngle:-.08}]
});
function mobilityKeys(type,ability){
 const ready=readyPoseKey(type),spec=MOBILITY_POSES[ability];if(!spec)return [ready,ready,ready,ready];
 const keys=spec.map(v=>({...ready,...v,near:ready.near+(v.near||0),far:ready.far+(v.far||0)}));
 // Distinguish a tucked dash from sustained forward strides without changing held equipment.
 if(ability==='dash'&&type!=='ranged')keys[1]={...keys[1],weaponAngle:type==='bruiser'?2.82:2.35};
 if(ability==='backstep'&&type!=='ranged')keys[1]={...keys[1],weaponAngle:-.32,front:true};
 if(ability==='flank'&&type!=='ranged')keys[1]={...keys[1],weaponAngle:-1.05,front:true};
 return [ready,...keys,ready];
}

// Cosmetic paired attacks: only a real attack beginning after the corresponding
// movement event can select one. A release never advances the simulation clock.
export const ARMORY_MOVEMENT_ATTACKS=Object.freeze(['dash','flank','backstep']);
function movementAttackKeys(type,ability){
 const ready=readyPoseKey(type),burst=mobilityKeys(type,ability)[2],landing=mobilityKeys(type,ability)[3];
 const release=ARMORY_ACTION_POSES[type][5],follow=ARMORY_ACTION_POSES[type][6];
 // Both ranged implements share the canonical release socket. Distinct
 // openers and follow-through surround it, never offset the projectile.
 if(type==='ranged'){
  const aim={...burst,nearShape:'bent',nearHand:5,farShape:'raised',bowDraw:true,weaponAngle:-1.55};
  if(ability==='dash')return [ready,burst,{...aim,bodyAngle:.23,upperX:9,upperY:5},release,{...landing,bodyAngle:.10,upperX:6,nearHand:6,nearShape:'extended',near:-.24,farShape:'raised'},ready];
  if(ability==='flank')return [ready,burst,{...aim,bodyAngle:-.10,bodyLift:10,near:-.42,far:-.52},release,{...landing,bodyAngle:.14,upperX:4,nearHand:2,farShape:'extended',far:-.45,clothAngle:.25},ready];
  return [ready,burst,{...aim,bodyAngle:-.24,bodyLift:6,upperX:-9,far:-.68},release,{...landing,bodyAngle:-.20,nearHand:2,farShape:'raised',far:-.50,clothAngle:.26},ready];
 }
 if(ability==='dash')return [ready,burst,{...burst,bodyAngle:.32,bodyScaleY:.84,nearShape:'backswing',near:1.28,weaponAngle:2.65,front:true},
  {...release,bodyAngle:.28,upperX:14,upperY:8,legs:4,nearShape:'extended',near:-.27,weaponAngle:.24},
  {...landing,nearShape:'bent',near:.26,weaponAngle:1.05,front:true},ready];
 if(ability==='flank')return [ready,burst,{...burst,bodyLift:12,bodyAngle:-.13,nearShape:'backswing',near:1.65,weaponAngle:-1.32,front:true},
  {...release,bodyAngle:.32,upperX:11,upperY:10,legs:4,near:-.42,weaponAngle:-.47},
  {...follow,bodyAngle:.14,upperX:5,weaponAngle:.88,clothAngle:.31},ready];
 return [ready,burst,{...burst,bodyLift:8,bodyAngle:-.23,nearShape:'extended',near:-.48,weaponAngle:-.58,front:true},
  {...release,bodyAngle:-.13,upperX:-5,upperY:5,legs:4,near:-.50,weaponAngle:-.10},
  {...landing,nearShape:'bent',near:.12,weaponAngle:.46,front:true},ready];
}
function movementAttackPose(type,ability,phase,t,entry=.22){
 const [ready,burst,load,release,follow,end]=movementAttackKeys(type,ability);
 if(phase==='windup'){
  // Finish the airborne opener early, then carry momentum into a planted
  // anticipation. The strike/release key is reserved for actual recovery.
  const planted={...load,bodyLift:0,bodyScaleY:Math.max(.90,load.bodyScaleY||1),upperY:6,nearLegLift:0,farLegLift:0,nearLegAngle:0,farLegAngle:0,legs:4,bodyAngle:(load.bodyAngle||0)*.65};
  const start=sampleArmoryMobility(type,ability,entry);
  // An attack beginning late in the movement must not restart a jump.
  // Blend from the observed mobility age and skip the airborne load when
  // its landing is already underway.
  const late=entry>.43,transition=late?.34:.24;
  if(t<transition)return segment(start,late?planted:load,t/transition,2);
  if(!late&&t<.58)return segment(load,planted,(t-.24)/.34,2);
  // Subtle shoulder/cloth settling rather than a frozen held cel.
  const poised={...planted,headAngle:(planted.headAngle||0)*.5,clothAngle:(planted.clothAngle||0)*.45,upperY:4};
  return t<.84?normalizeArmoryPose(planted):segment(planted,poised,(t-.84)/.16,1);
 }
 if(t<.22)return normalizeArmoryPose(release);
 // Fast follow-through, then a small counter-settle instead of a single
 // mechanical return. Keep the canonical contact frame untouched.
 const settle={...ready,bodyAngle:(follow.bodyAngle||0)*-.20,upperX:(follow.upperX||0)*.20,upperY:3,clothAngle:(follow.clothAngle||0)*-.40};
 if(t<.34)return segment(release,follow,(t-.22)/.12,2);
 if(t<.56)return normalizeArmoryPose(follow);
 if(t<.80)return segment(follow,settle,(t-.56)/.24,2);
 return segment(settle,end,(t-.80)/.20,2,true);
}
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
 return {
  strut:[proud,{...proud,nearShape:'step',near:-.30,nearLegLift:17,nearLegX:17,farLegX:-14,upperX:6,bodyAngle:.14},{...proud,farLegLift:17,farLegX:17,nearLegX:-14,upperX:-5,bodyAngle:-.14}],
  arrival:[hop,crouch,proud],stretch:[crouch,{...raised,near:2.05,bodyAngle:-.16,upperY:-3},proud],
  hello:[raised,wave,raised],beckon:[gesture,{...raised,near:1.2,bodyAngle:-.12},gesture],
  dismiss:[gesture,{...wave,bodyAngle:-.20,upperX:-8},{...ready,bodyAngle:.10,headAngle:-.16,clothAngle:.22}],yawn:[crouch,{...raised,nearShape:'bent',near:.65,weaponAngle:ranged?-1.25:1.72,headAngle:.22,bodyAngle:-.19,upperY:-5},crouch],
  challenge:[proud,{...gesture,bodyAngle:.25,upperY:8},proud],pump:[crouch,{...raised,near:2.05,upperY:1,bodyLift:ranged?6:12},proud],
  hop:[crouch,hop,{...crouch,clothAngle:-.24}],bow:[proud,lean,{...lean,bodyAngle:.23,headAngle:-.07}],
  salute:[proud,{...raised,nearShape:'bent',near:1.35,weaponAngle:ranged?-1.55:-1.20,headAngle:.10},proud],
  dance:[{...raised,bodyAngle:-.25,nearLegLift:17,nearLegX:14,bodyLift:8},{...wave,bodyAngle:.25,farLegLift:17,farLegX:14,bodyLift:8},{...raised,bodyAngle:-.25,nearLegLift:17,nearLegX:14,bodyLift:8}],
  triumph:[{...crouch,bodyAngle:.22},{...raised,near:1.65,upperY:5,bodyAngle:-.13},proud],
  glance:[ready,{...ready,headAngle:.30,upperX:-5,bodyAngle:-.05},{...ready,headAngle:-.22,upperX:5,bodyAngle:.05}],
  adjust:[ready,{...ready,nearShape:'bent',near:.45,weaponAngle:ranged?-1.2:1.70,farShape:'guard',far:-.60,headAngle:.15},{...ready,farShape:'raised',far:-.25}]
 };
}
// Shared airborne high five: wind up, launch, touch palms at the apex,
// then land before the presentation-only shuffle returns to the original spot.
export function sampleHighFive(type,t){
 type=role(type);t=clamp(t,0,1);const ready=readyPoseKey(type),lift=type==='ranged'?12:20;
 const base={...ready,legs:4,freeFarHand:true,farShape:'extended',farHand:2,headAngle:-.08};
 const prep={...base,far:-1.05,bodyAngle:-.08,upperY:12,bodyScaleY:.94,bodyScaleX:1.05,clothAngle:.12};
 const launch={...base,far:-.82,bodyAngle:.04,upperY:2,bodyLift:lift*.55,nearLegLift:7,farLegLift:5,clothAngle:.18};
 const contact={...base,far:-.38,bodyAngle:.06,upperX:4,upperY:3,bodyLift:lift,nearLegLift:12,farLegLift:9,nearLegX:7,farLegX:-5,clothAngle:-.18};
 const fall={...base,far:-1.0,bodyAngle:-.10,upperY:3,bodyLift:lift*.5,nearLegLift:6,farLegLift:4,clothAngle:.19};
 const land={...base,far:-.8,bodyAngle:.04,upperY:12,bodyScaleY:.94,bodyScaleX:1.05,clothAngle:-.14};
 if(t===0||t===1)return normalizeArmoryPose(ready);
 if(t<.19)return {...segment(ready,prep,t/.19,3),freeFarHand:true};
 if(t<.31)return segment(prep,launch,(t-.19)/.12,3);
 if(t<.42)return segment(launch,contact,(t-.31)/.11,3);
 if(t<.54)return normalizeArmoryPose(contact);
 if(t<.66)return segment(contact,fall,(t-.54)/.12,3);
 if(t<.79)return segment(fall,land,(t-.66)/.13,3);
 return {...segment(land,ready,(t-.79)/.21,3),...(t<.92?{freeFarHand:true}:{})};
}
// Non-graphic miniature exits use the same body/limb rig as the living art.
export function sampleArmoryDefeat(type,variant,t){
 type=role(type);t=clamp(t,0,1);const ready=readyPoseKey(type);
 const crouch={...ready,legs:4,upperY:14,bodyAngle:.12,bodyScaleY:.94,bodyScaleX:1.04,headAngle:-.18,clothAngle:.16};
 const poses={
  topple:[{...ready,bodyAngle:-.12,headAngle:.16}, {...ready,legs:3,nearLegLift:10,farLegLift:7,headAngle:.18,clothAngle:.25}],
  sideways:[{...ready,bodyAngle:.16,upperX:7,nearLegLift:10,headAngle:-.15}, {...ready,legs:4,nearLegLift:15,farLegLift:7,upperX:-5,clothAngle:-.24}],
  kneel:[crouch,{...crouch,nearLegLift:15,nearLegAngle:-.32,upperY:18,headAngle:-.32,nearShape:'bent',near:.42}],
  sit:[{...ready,legs:4,bodyAngle:-.14,upperY:9,headAngle:.15},{...crouch,legs:4,bodyAngle:-.18,nearLegX:17,farLegX:12,nearLegLift:12,farLegLift:10,upperY:18,headAngle:-.23}]
 };
 const [a,b]=poses[variant]||poses.topple;
 if(t<.25)return segment(ready,a,t/.25,2);
 if(t<.60)return segment(a,b,(t-.25)/.35,2);
 return normalizeArmoryPose(b);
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
 const timelines={
  acrobat:[[0,ready],[.15,crouch],[.22,tuck],[.66,tuck],[.74,{...crouch,bodyAngle:.22}],[.87,open],[1,ready]],
  grandEntrance:[[0,ready],[.16,{...open,bodyAngle:-.23}],[.31,{...open,bodyAngle:.22,nearLegLift:12}],[.48,open],[.63,bow],[.84,bow],[1,ready]],
  showoff:[[0,ready],[.18,crouch],[.34,flex],[.68,flex],[.83,{...flex,bodyAngle:-.14,headAngle:.2}],[1,ready]],
  meditation:[[0,ready],[.22,seated],[.45,{...seated,bodyLift:lift,bodyAngle:0,headAngle:0,nearShape:'bent',farShape:'bent'}],[.72,{...seated,bodyLift:lift,bodyAngle:0,headAngle:0,nearShape:'bent',farShape:'bent'}],[.88,seated],[1,ready]],
  lateArrival:[[0,ready],[.12,strideA],[.24,strideB],[.36,strideA],[.48,{...open,bodyAngle:.49,upperY:10,nearLegX:17,farLegX:-17}],[.63,{...crouch,bodyAngle:-.18}],[.83,{...ready,headAngle:.2}],[1,ready]],
  sleepyhead:[[0,ready],[.17,{...crouch,headAngle:-.3}],[.38,stretch],[.56,stretch],[.65,{...stretch,bodyAngle:.18}],[.74,{...stretch,bodyAngle:-.17}],[.86,crouch],[1,ready]],
  heelClick:[[0,ready],[.21,crouch],[.42,{...air,bodyAngle:.35,nearLegX:-5,farLegX:5,nearLegAngle:.3,farLegAngle:-.3}],[.58,{...air,bodyAngle:.35,nearLegX:-5,farLegX:5,nearLegAngle:.3,farLegAngle:-.3}],[.76,crouch],[1,ready]],
  breakdance:[[0,ready],[.18,{...crouch,bodyAngle:.3}],[.26,tuck],[.68,tuck],[.77,{...open,bodyAngle:-.25,nearLegLift:10}],[.89,flex],[1,ready]],
  disbelief:[[0,ready],[.17,{...flex,near:1.25,far:-1.5,headAngle:-.24}],[.34,{...flex,near:1.25,far:-1.5,headAngle:-.24}],[.46,crouch],[.62,air],[.78,crouch],[1,ready]],
  exhausted:[[0,ready],[.18,{...open,headAngle:-.26}],[.36,crouch],[.52,seated],[.83,seated],[1,ready]],
  happyFeet:[[0,ready],[.12,{...strideA,bodyAngle:-.12}],[.26,{...strideB,bodyAngle:.12}],[.40,{...strideA,bodyAngle:-.12}],[.54,{...strideB,bodyAngle:.12}],[.68,{...strideA,bodyAngle:-.12}],[.85,open],[1,ready]],
  curtainCall:[[0,ready],[.16,open],[.4,bow],[.69,bow],[.86,{...open,bodyAngle:-.12}],[1,ready]],
  doubleFlex:[[0,ready],[.18,crouch],[.36,flex],[.74,flex],[.88,open],[1,ready]],
  syncDance:[[0,ready],[.15,{...strideA,bodyAngle:-.12}],[.31,{...strideB,bodyAngle:.12}],[.47,{...strideA,bodyAngle:-.12}],[.63,{...strideB,bodyAngle:.12}],[.80,air],[1,ready]],
  groupBow:[[0,ready],[.18,open],[.40,bow],[.72,bow],[.9,open],[1,ready]]
 };
 return timelines;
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
export function normalizeArmoryPose(value){
 const name=typeof value==='string'?value:value?.name;
 const angle=x=>Number.isFinite(x)?Math.round(clamp(x,-2.2,2.2)*32)/32:0;
 const bodyAngle=angle(clamp(Number.isFinite(value?.bodyAngle)?value.bodyAngle:0,-.52,.52));
 const extra={};
 for(const side of ['near','far']){const n=value?.[side+'Reach'];if(Number.isFinite(n)&&n!==1)extra[side+'Reach']=Math.round(clamp(n,1,1.15)*32)/32;const shape=value?.[side+'Shape'],hand=value?.[side+'Hand'];if(Object.hasOwn(ARMORY_LIMB_SHAPES[side],shape))extra[side+'Shape']=shape;if(Number.isInteger(hand)&&hand>=0&&hand<8)extra[side+'Hand']=hand;}
 if(Object.hasOwn(ARMORY_LEG_STANCES,value?.legs))extra.legs=Number(value.legs);
 if(Number.isFinite(value?.weaponAngle))extra.weaponAngle=Math.round(clamp(value.weaponAngle,-Math.PI,Math.PI)*32)/32;
 for(const field of ['upperX','upperY','nearLegX','farLegX'])if(Number.isFinite(value?.[field])&&Math.round(value[field])!==0)extra[field]=Math.round(clamp(value[field],-18,18));
 for(const field of ['nearLegLift','farLegLift'])if(Number.isFinite(value?.[field])&&Math.round(value[field])>0)extra[field]=Math.round(clamp(value[field],0,18));
 for(const field of ['headAngle','clothAngle','nearLegAngle','farLegAngle'])if(Number.isFinite(value?.[field])){const v=angle(clamp(value[field],-.40,.40));if(v)extra[field]=v;}
 if(Number.isFinite(value?.bodyLift)&&Math.round(value.bodyLift)>0)extra.bodyLift=Math.round(clamp(value.bodyLift,0,35));
 for(const field of ['bodyScaleX','bodyScaleY'])if(Number.isFinite(value?.[field])){
  const v=Math.round(clamp(value[field],.75,1.12)*32)/32;if(v!==1)extra[field]=v;
 }
 if(Number.isFinite(value?.bowTension))extra.bowTension=Math.round(clamp(value.bowTension,0,1)*8)/8;
 if(Number.isFinite(value?.rollAngle)){const v=Math.round(clamp(value.rollAngle,-TAU,TAU)/TAU*16);if(v%16)extra.rollAngle=v*TAU/16;}
 if(Number.isFinite(value?.rollTuck)){const v=Math.round(clamp(value.rollTuck,0,1)*8)/8;if(v)extra.rollTuck=v;}
 if(value?.freeFarHand===true)extra.freeFarHand=true;
 if(value?.interceptShield===true)extra.interceptShield=true;
 if(value?.front===true)extra.front=true;if(value?.bowDraw===true)extra.bowDraw=true;
 return {name:Object.hasOwn(poses,name)?name:'idle',near:angle(value?.near),far:angle(value?.far),...(bodyAngle?{bodyAngle}:{}),...extra};
}
// Blend continuous tracks while selecting real drawings at the midpoint.
// Register each drawing's grip direction around its shoulder; this avoids
// treating the numerical rotations of unlike arm drawings as equivalent.
// Limited quantized subframes keep a finite raster cache on phones.
function blendPoses(a,b,t){
 if(t<=0)return normalizeArmoryPose(a);if(t>=1)return normalizeArmoryPose(b);
 a=normalizeArmoryPose(a);b=normalizeArmoryPose(b);
 const p={...(t<.5?a:b)};
 for(const f of ['bodyAngle','upperX','upperY','headAngle','clothAngle','nearLegLift','farLegLift','nearLegAngle','farLegAngle','nearLegX','farLegX','bodyLift'])p[f]=mix(a[f]||0,b[f]||0,t);
 for(const f of ['bodyScaleX','bodyScaleY'])p[f]=mix(a[f]??1,b[f]??1,t);
 if(Number.isFinite(a.weaponAngle)&&Number.isFinite(b.weaponAngle)){
  let angle=a.weaponAngle+angleDelta(a.weaponAngle,b.weaponAngle)*t;
  p.weaponAngle=Math.atan2(Math.sin(angle),Math.cos(angle));
 }
 if(a.bowDraw||b.bowDraw||a.bowTension!==undefined||b.bowTension!==undefined){
  p.bowTension=mix(a.bowTension??(a.bowDraw?1:0),b.bowTension??(b.bowDraw?1:0),t);
  p.bowDraw=p.bowTension>=.5;
 }
 for(const side of ['near','far']){
  const [x,y]=ARMORY.base.slots[side+'Arm'].pivot;
  const direction=q=>{const g=armoryLimbPose(q,side).grip;return Math.atan2(g[1]-y,(g[0]-x)*(q[side+'Reach']||1));};
  const da=direction(a)+a[side],db=direction(b)+b[side];
  p[side+'Reach']=mix(a[side+'Reach']||1,b[side+'Reach']||1,t);
  const target=da+angleDelta(da,db)*t;
  p[side]=angleDelta(direction(p),target);
 }
 return normalizeArmoryPose(p);
}
function segment(a,b,t,steps,ease=false){
 const q=Math.round(clamp(t,0,1)*steps)/steps;
 return blendPoses(a,b,ease?smooth(q):q);
}
const readyPose=readyPoseKey;
export function sampleArmoryMobility(type,ability,progress,base=null){
 if(ability==='intercept'){
  const p=sampleArmoryMobility(type,'dash',progress,base);
  return progress>=.18&&progress<.83?normalizeArmoryPose({...p,interceptShield:true,farShape:'raised',far:-.55,farHand:7}):p;
 }
 type=role(type);const keys=mobilityKeys(type,ability),[ready,burst,land]=keys,end=base||ready,t=clamp(progress,0,1);
 if(ability==='dodge'){
  // A full intentional turn, rather than shortest-angle interpolation.
  // Tuck the limbs, not the entire figure. Keep the head and equipment nearly full size; the coin stays fixed.
  if(t===0)return normalizeArmoryPose(ready);if(t===1)return normalizeArmoryPose(end);
  const tuck=t<.22?smooth(t/.22):t<.79?1:1-smooth((t-.79)/.21);
  const q=clamp((t-.22)/.57,0,1),spin=(q*.72+smooth(q)*.28)*TAU;
  const pose=t<.22?segment(ready,burst,t/.22,2):t<.79?normalizeArmoryPose(burst):t<.88?segment(burst,land,(t-.79)/.09,2):segment(land,end,(t-.88)/.12,2,true);
  return normalizeArmoryPose({...pose,rollAngle:spin,rollTuck:tuck});
 }
 // Contact occurs early, then a longer recovery with secondary overshoot.
 const emphatic=ability==='dash'||ability==='backstep'||ability==='flank';
 // Discrete movement has already happened when its event arrives.
 // Hold the recognizable burst rather than spending its entire visible
 // lifetime blending immediately back into ordinary movement.
 if(emphatic&&t>=.22&&t<=.43)return normalizeArmoryPose(keys[2]);
 const times=emphatic?[0,.10,.43,.65,.82,1]:[0,.10,.22,.48,.70,1];
 if(emphatic&&t<.22)times[2]=.22;
 if(keys.length!==times.length)return normalizeArmoryPose(end);
 keys[keys.length-1]=end;
 const i=Math.min(times.length-2,times.findIndex((v,j)=>j>0&&t<=v)-1);
 const index=Math.max(0,i);
 if(emphatic){
  if(t<.10)return segment(ready,keys[1],t/.10,2);
  if(t<.22)return segment(keys[1],keys[2],(t-.10)/.12,2);
  if(t<.53)return segment(keys[2],keys[3],(t-.43)/.10,2);
  if(t<.68)return normalizeArmoryPose(keys[3]);
  if(t<.83)return segment(keys[3],keys[4],(t-.68)/.15,2);
  return segment(keys[4],end,(t-.83)/.17,2);
 }
 return segment(keys[index],keys[index+1],(t-times[index])/(times[index+1]-times[index]),index===1?2:3,index!==1);
}
// Eight authored contact/down/passing/up keys. Keep the same paired
// leg drawing throughout a cycle so changing source cells cannot teleport
// a planted boot. Each foot travels back under load and lifts on return.
const GAIT=Object.freeze([
 {nearLegX:10,farLegX:-10,upperX:2,upperY:0,near:-.17,far:.13,clothAngle:-.07},
 {nearLegX:5,farLegX:-12,farLegLift:5,farLegAngle:.12,upperX:3,upperY:8,near:-.10,far:.08,clothAngle:-.15},
 {nearLegX:0,farLegX:0,farLegLift:15,farLegAngle:.25,upperX:0,upperY:0,near:.03,far:-.02,clothAngle:-.06},
 {nearLegX:-6,farLegX:7,farLegLift:8,farLegAngle:.13,upperX:2,upperY:-5,near:.15,far:-.12,clothAngle:.06},
 {nearLegX:-10,farLegX:10,upperX:2,upperY:0,near:.17,far:-.13,clothAngle:.07},
 {nearLegX:-12,farLegX:5,nearLegLift:5,nearLegAngle:-.12,upperX:3,upperY:8,near:.10,far:-.08,clothAngle:.15},
 {nearLegX:0,farLegX:0,nearLegLift:15,nearLegAngle:-.25,upperX:0,upperY:0,near:-.03,far:.02,clothAngle:.06},
 {nearLegX:7,farLegX:-6,nearLegLift:8,nearLegAngle:-.13,upperX:2,upperY:-5,near:-.15,far:.12,clothAngle:-.06}
]);
function gaitKey(type,i){
 const ready=readyPose(type),k=GAIT[i],factor=type==='rogue'?1.22:type==='bruiser'?1.10:.95;
 return {...ready,...k,legs:3,upperX:(k.upperX||0)*factor,upperY:(k.upperY-5)*factor,
  nearLegX:k.nearLegX*factor,farLegX:k.farLegX*factor,
  nearLegLift:(k.nearLegLift||0)*factor,farLegLift:(k.farLegLift||0)*factor,
  near:ready.near+k.near*factor*1.7,far:ready.far+k.far*factor*1.4,
  bodyAngle:(type==='rogue'?.025:.055)+(i%4===1?.035:i%4===3?-.035:0),
  headAngle:i%4===1?.085:i%4===3?-.085:0,
  bodyScaleY:i%4===1?.96:i%4===3?1.03:1,bodyScaleX:i%4===1?1.03:1,
  weaponAngle:ready.weaponAngle+(type==='ranged'?.06:.16)*k.near/.17};
}
function gaitPose(type,phase,weight){
 const q=(((phase/TAU+.5)%1+1)%1)*GAIT.length,i=Math.floor(q);
 const u=q-i; // Contact and passing silhouettes read on twos; brief single breakdown.
 const pose=segment(gaitKey(type,i),gaitKey(type,(i+1)%GAIT.length),u<.42?0:u<.76?.5:1,2);
 const w=weight<.12?0:weight<.37?.25:weight<.62?.5:weight<.85?.75:1;
 return w===1?pose:blendPoses(readyPose(type),pose,w);
}

export function armoryMotionPose(piece,time,animate=true){
 const type=role(piece.type),p=ARMORY_ACTION_POSES[type],ready=readyPose(type);
 if(!animate)return normalizeArmoryPose(ready);
 // Reuse accepted chassis anticipation/recovery clips; never alter an actual attack socket.
 const cast=piece.visualCast,clock=piece.poseTime??time;
 if(!piece.attackPhase&&cast&&clock<cast.until&&clock>=cast.born){
  const duration=Math.max(.001,cast.until-cast.born);
  return armoryMotionPose({...piece,visualCast:undefined,visualAttackMobility:undefined,visualMobility:undefined,attackPhase:cast.phase,attackDuration:duration,poseElapsed:clock-cast.born},time,true);
 }
 const t=clamp((piece.poseElapsed??piece.attackElapsed??0)/Math.max(.001,piece.attackDuration||.2),0,1);
 const dodge=piece.visualMobility?.ability==='dodge'&&(piece.poseTime??time)-piece.visualMobility.born<(piece.visualMobility.duration||ARMORY_MOBILITY_DURATION.dodge);
 if(ARMORY_MOVEMENT_ATTACKS.includes(piece.visualAttackMobility)&&(piece.attackPhase==='windup'||piece.attackPhase==='recovery')&&!(dodge&&piece.attackPhase==='recovery'&&t>=.12))return movementAttackPose(type,piece.visualAttackMobility,piece.attackPhase,t,piece.visualAttackMobilityProgress??.22);
 const [anticipation,release,follow]=ARMORY_ATTACK_VARIANTS[type][armoryAttackVariant(type,piece.visualAttackVariant)];
 // Slow anticipation, a short readable hold, then a decisive release at
 // the engine phase change. Recovery spends longer settling than striking.
 if(piece.attackPhase==='windup'){
  // First load the feet and shoulders, then move into the held key.
  const load={...ready,upperX:(anticipation.upperX||0)*.5,upperY:5,bodyAngle:(anticipation.bodyAngle||0)*.5,legs:3,clothAngle:.06};
  if(t<.20)return segment(ready,load,t/.20,2);
  // Hold a readable silhouette but let the head and cloth finish settling
  // into the authored anticipation instead of freezing the entire figure.
  const poised={...anticipation,headAngle:(anticipation.headAngle||0)*.55,clothAngle:(anticipation.clothAngle||0)*.7,upperY:(anticipation.upperY||0)+2};
  // The full preparation is readable early, then the accessory settles.
  if(t<.43)return segment(load,poised,(t-.20)/.23,2);
  if(t<.68)return normalizeArmoryPose(poised);
  return segment(poised,anticipation,(t-.68)/.32,1);
 }
 const event=piece.visualMobility,emphatic=event&&['dash','backstep','flank'].includes(event.ability);
 const eventFresh=event&&(piece.poseTime??time)-event.born<(event.duration||ARMORY_MOBILITY_DURATION[event.ability]);
 // Never replace the actual contact pose. A discrete move that occurs
 // during the subsequent recovery must not be swallowed by that recovery.
 if(piece.attackPhase==='recovery'&&!(t>=.12&&eventFresh&&(event.ability==='dodge'||emphatic))){
  // Hold the authoritative action silhouette, then cut quickly to follow-through.
  if(t<.24)return normalizeArmoryPose(release);
  if(t<.36)return segment(release,follow,(t-.24)/.12,2);
  if(t<.54)return normalizeArmoryPose(follow);
  const rest=type==='rogue'?ready:p[7],settle={...rest,headAngle:(follow.headAngle||0)*-.35,clothAngle:(follow.clothAngle||0)*-.35,upperY:2};
  if(t<.80)return segment(follow,settle,(t-.54)/.26,2);
  return segment(settle,ready,(t-.80)/.20,2,true);
 }
 const weight=clamp(piece.motionBlend??(piece.moving?1:0),0,1);
 const gait=Number.isFinite(piece.gaitPhase)?piece.gaitPhase:0,base=gaitPose(type,gait,weight);
 const mobility=piece.visualMobility;
 if(piece.visualEmote&&!mobility){
  const em=piece.visualEmote,elapsed=em.progress??((piece.poseTime??time)-em.born)/em.duration;
  if(elapsed>=0&&elapsed<1){
   const pose=sampleArmoryEmote(type,em.id,elapsed);
   if(weight>.12){for(const field of ['legs','nearLegLift','farLegLift','nearLegAngle','farLegAngle','nearLegX','farLegX'])pose[field]=base[field];delete pose.bodyLift;}
   return normalizeArmoryPose(pose);
  }
 }
 if(mobility&&Object.hasOwn(ARMORY_MOBILITY_LABELS,mobility.ability)){
  const clock=piece.poseTime??time,elapsed=Math.max(0,clock-mobility.born),duration=mobility.duration||ARMORY_MOBILITY_DURATION[mobility.ability];
  // Discrete skills already moved the actor. Begin on the action pose;
  // the launch silhouette is rendered separately by the existing ghost.
  if(mobility.active){
   const stride=gaitPose(type,gait,1);
   // Sustained movement keeps its upper-body silhouette but cycles both
   // feet by distance. Never loop a single lifted boot.
   const upper=sampleArmoryMobility(type,mobility.ability,.22);
   for(const field of ['legs','nearLegLift','farLegLift','nearLegAngle','farLegAngle','nearLegX','farLegX'])upper[field]=stride[field];
   upper.upperY=(upper.upperY||0)*.65+(stride.upperY||0)*.5;
   for(const f of ['bodyLift','bodyScaleX','bodyScaleY'])upper[f]=stride[f];
   return blendPoses(base,normalizeArmoryPose(upper),weight<.12?0:weight<.37?.5:1);
  }
  const progress=(mobility.settling?.55:.22)+(mobility.settling?.45:.78)*elapsed/duration;
  if(progress<1){
   const pose=sampleArmoryMobility(type,mobility.ability,progress,base);
   if(mobility.ability==='dodge'&&pose.rollAngle&&Number.isFinite(mobility.dx)&&Math.abs(mobility.dx)>.1){
    const facing=Math.cos(piece.facing||0)<-.1?-1:1;
    if(mobility.dx*facing<0)pose.rollAngle=-pose.rollAngle;
   }
   return pose;
  }
 }
 return base;
}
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
// Local coordinates are retained for limb and prop drawing. Apply this
// additional whole-character transform once for world-space effect sockets.
// Shared roll transform, applied outside all modular layers and their sockets.
export function armoryRollTransform(value){const p=normalizeArmoryPose(value),t=p.rollTuck||0;return {angle:p.rollAngle||0,scale:1-.06*t,x:120,y:125,drop:8*t};}
export function armoryRollPoint(point,value){const r=armoryRollTransform(value),dx=(point.x-r.x)*r.scale,dy=(point.y-r.y)*r.scale,c=Math.cos(r.angle),s=Math.sin(r.angle);return {x:r.x+dx*c-dy*s,y:r.y+r.drop+dx*s+dy*c};}
export function armoryBodyPoint(point,value){
 const p=normalizeArmoryPose(value),a=p.bodyAngle||0,[px,py]=ARMORY.base.anchor,dx=(point.x-px)*(p.bodyScaleX||1),dy=(point.y-py)*(p.bodyScaleY||1);
 return armoryRollPoint({x:px+dx*Math.cos(a)-dy*Math.sin(a),y:py-(p.bodyLift||0)+dx*Math.sin(a)+dy*Math.cos(a)},p);
}
// Apply the upper-body track before the foot-anchored body rotation.
export function armoryUpperPoint(point,value){const p=normalizeArmoryPose(value);return armoryBodyPoint({x:point.x+(p.upperX||0),y:point.y+(p.upperY||0)},p);}
export function armoryGrip(value,side='near'){
 const pose=normalizeArmoryPose(value),far=side==='far',q=armoryLimbPose(pose,side);
 const [px,py]=ARMORY.base.slots[far?'farArm':'nearArm'].pivot,[x,y]=q.grip;
 const a=pose[far?'far':'near'],dx=(x-px)*(pose[side+'Reach']||1),dy=y-py;
 return {x:px+dx*Math.cos(a)-dy*Math.sin(a),y:py+dx*Math.sin(a)+dy*Math.cos(a),angle:a};
}
