// Exact cosmetic output comparison against a separately checked-out baseline.
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import * as current from '../src/character-motion.js';
const root=process.argv[2];
if(!root)throw Error('Usage: npm run audit:motion-parity -- /path/to/base-checkout');
const filename=existsSync(resolve(root,'src/character-motion.js'))?'character-motion.js':['armory','motion.js'].join('-');
const baseline=await import(pathToFileURL(resolve(root,'src',filename)).href);
assert.deepEqual(Object.keys(current),Object.keys(baseline),'public exports');
let count=0;
const same=(name,...args)=>{
 const a=baseline[name](...args),b=current[name](...args);
 assert.deepEqual(b,a,name+' '+JSON.stringify(args));count++;
 return b;
};
for(const key of Object.keys(baseline)){
 if(typeof baseline[key]!=='function'){assert.deepEqual(current[key],baseline[key],key);count++;}
}
assert.deepEqual(Object.keys(current.ARMORY_CLIPS),Object.keys(baseline.ARMORY_CLIPS),'registry order');
const types=['bruiser','rogue','ranged'];
for(const name of Object.keys(baseline.ARMORY_CLIPS))for(let i=0;i<=256;i++){
 const pose=same('sampleArmoryClip',name,i/256);
 if(i%16===0){
  same('normalizeArmoryPose',pose);
  same('armoryRollTransform',pose);
  for(const side of ['near','far']){same('armoryLimbPose',pose,side);same('armoryGrip',pose,side);}
  for(const point of [{x:120,y:225},{x:78,y:182},{x:176,y:167}]){
   same('armoryRollPoint',point,pose);same('armoryBodyPoint',point,pose);same('armoryUpperPoint',point,pose);
  }
 }
}
for(const type of types){
 same('armoryWarmPoses',type);
 for(const n of [-1,0,1,2,3,9,undefined])same('armoryAttackVariant',type,n);
 for(let i=0;i<=100;i++){
  const t=i/100;
  for(const variant of ['topple','sideways','kneel','sit','unknown'])same('sampleArmoryDefeat',type,variant,t);
  same('sampleHighFive',type,t);
  for(const weight of [0,.25,.5,.75,1]){
   const piece={type,motionBlend:weight,gaitPhase:t*Math.PI*2};
   same('armoryMotionPose',piece,t);same('armoryMotionPose',piece,t,false);
   for(const ability of Object.keys(baseline.ARMORY_MOBILITY_LABELS)){
    const duration=baseline.ARMORY_MOBILITY_DURATION[ability],base=baseline.armoryMotionPose(piece,t);
    same('sampleArmoryMobility',type,ability,t,base);
    for(const flags of [{active:true},{settling:true},{}]){
     const visualMobility={ability,born:0,duration,dx:-1,...flags};
     same('armoryMotionPose',{...piece,visualMobility},t*duration);
    }
   }
  }
  for(const attackPhase of ['windup','recovery']){
   const piece={type,attackPhase,attackDuration:1,poseElapsed:t};
   for(let visualAttackVariant=0;visualAttackVariant<baseline.ARMORY_ATTACK_VARIANTS[type].length;visualAttackVariant++)same('armoryMotionPose',{...piece,visualAttackVariant},t);
   for(const visualAttackMobility of baseline.ARMORY_MOVEMENT_ATTACKS)for(const visualAttackMobilityProgress of [.05,.22,.43,.7])same('armoryMotionPose',{...piece,visualAttackMobility,visualAttackMobilityProgress},t);
   same('armoryMotionPose',{...piece,visualMobility:{ability:'dodge',born:0,duration:1,dx:-1}},t);
   same('armoryMotionPose',{type,visualCast:{phase:attackPhase,born:0,until:1}},t);
  }
 }
 for(const clip of Object.keys(baseline.ARMORY_CLIPS).filter(n=>n.startsWith(type+'Emote:'))){
  const id=clip.split(':')[1];
  for(const t of [0,.12,.3,.52,.7,.95,1]){
   same('sampleArmoryEmote',type,id,t);
   same('armoryMotionPose',{type,motionBlend:.6,gaitPhase:t*Math.PI*2,visualEmote:{id,progress:t}},t);
  }
 }
}
console.log('CHARACTER_MOTION_PARITY '+JSON.stringify({clips:Object.keys(current.ARMORY_CLIPS).length,exports:Object.keys(current).length,comparisons:count,exact:true}));
