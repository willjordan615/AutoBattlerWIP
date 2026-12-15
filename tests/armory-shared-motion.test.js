import test from 'node:test';
import assert from 'node:assert/strict';
import {ARMORY_ACTION_POSES,armoryMotionPose,normalizeArmoryPose,sampleArmoryClip,armoryBodyPoint,armoryUpperPoint,armoryWarmPoses,ARMORY_ATTACK_VARIANTS,ARMORY_MOBILITY_LABELS,ARMORY_MOBILITY_DURATION,sampleArmoryMobility,armoryRollPoint,armoryRollTransform} from '../src/character-motion.js';
import {ARMORY_CHASSIS,generatedArmoryOutfit,resolveArmoryOutfit,defaultArmoryProfile,validateWireOutfit} from '../src/armory-outfit.js';
import {armoryPropPoint} from '../src/armory-props.js';
test('missing profiles resolve stable valid outfits without replacing saved choices',()=>{
 const profile=defaultArmoryProfile();profile.ranged={...profile.ranged,weapon:'bow',skinTone:'tan',offsets:{armor:[2,-4]}};
 for(const type of ARMORY_CHASSIS)for(let seed=0;seed<30;seed++)for(let seat=0;seat<4;seat++){
  const fit=generatedArmoryOutfit(seed,seat,type);assert.deepEqual(validateWireOutfit(fit),fit);
  assert.deepEqual(fit,generatedArmoryOutfit(seed,seat,type));assert.deepEqual(resolveArmoryOutfit([null],seed,seat,type),fit);
  assert.deepEqual(resolveArmoryOutfit([profile],seed,0,type),profile[type]);
 }
 assert.equal(generatedArmoryOutfit(1,4,'rogue'),null);
});
test('Armory preview and combat share the illustrated semantic clock',()=>{
 for(const type of ARMORY_CHASSIS)for(const attackPhase of ['windup','recovery'])for(let i=0;i<=100;i++){
  const poseElapsed=i/100,piece={type,attackPhase,attackDuration:1,poseElapsed};
  const expected=armoryMotionPose(piece,0);
  assert.deepEqual(armoryMotionPose(piece,0),expected);
  assert.deepEqual(sampleArmoryClip(type+(attackPhase==='windup'?'Windup':'Recovery'),poseElapsed),expected);
  assert.ok(Object.values(armoryPropPoint(type,expected)).every(Number.isFinite));
 }
 for(const type of ARMORY_CHASSIS)for(let i=0;i<4;i++){
  const t=(i+.1)/4,piece={type,motionBlend:1,gaitPhase:t*Math.PI*2};
  assert.deepEqual(armoryMotionPose(piece,0),sampleArmoryClip(type+'Walk',t));
 }
 assert.deepEqual(armoryBodyPoint({x:120,y:225},{bodyAngle:.12}),{x:120,y:225});
 assert.deepEqual(armoryMotionPose({type:'bruiser',attackPhase:'windup',attackDuration:1,poseElapsed:.6},0,false),sampleArmoryClip('bruiserIdle',0));
});

test('contact poses reproduce directional reach and held-prop travel',()=>{
 for(const type of ARMORY_CHASSIS){
  const idle=sampleArmoryClip(type+'Idle',0),windup=sampleArmoryClip(type+'Windup',1),hit=sampleArmoryClip(type+'Recovery',0);
  const a=armoryPropPoint(type,idle),b=armoryPropPoint(type,windup),c=armoryPropPoint(type,hit);
  assert.ok(c.x>b.x+18,type+' release should extend forward');assert.ok(c.x>a.x+12,type+' release should exceed ready reach');
  if(type!=='ranged')assert.ok(b.y<a.y-24,type+' blade should lift during anticipation');
  assert.equal(new Set([.05,.3,.55,.8].map(t=>JSON.stringify(sampleArmoryClip(type+'Walk',t)))).size,4);
 }
 assert.equal(sampleArmoryClip('rangedWindup',1).bowDraw,true);assert.equal(sampleArmoryClip('rangedRecovery',0).bowDraw,undefined);
});

test('active motion draws every preexisting arm and hand shape without extreme stretch',async()=>{
 const {armoryDrawList}=await import('../src/armory-renderer.js');
 const arms=new Set(),hands=new Set();
 for(const type of ARMORY_CHASSIS)for(const pose of ARMORY_ACTION_POSES[type]){
  for(const part of armoryDrawList({armor:'armor-01'},pose)){
   if(part.partId?.startsWith('arm-'))arms.add(part.partId);
   if(part.partId?.startsWith('hand-'))hands.add(part.partId);
   if(part.reach)assert.ok(part.reach<=1.16);
  }
 }
 assert.equal(arms.size,7);assert.equal(hands.size,8);
});

test('semantic release stays exact while finite subframes add natural transitions',()=>{
 for(const type of ARMORY_CHASSIS){
  const p=ARMORY_ACTION_POSES[type],ready=normalizeArmoryPose(p[type==='rogue'?2:0]);
  assert.deepEqual(sampleArmoryClip(type+'Windup',0),ready);
  assert.deepEqual(sampleArmoryClip(type+'Windup',1),normalizeArmoryPose(p[4]));
  assert.deepEqual(sampleArmoryClip(type+'Recovery',0),normalizeArmoryPose(p[5]));
  assert.deepEqual(sampleArmoryClip(type+'Recovery',1),ready);
  const sample=phase=>new Set(Array.from({length:101},(_,i)=>JSON.stringify(sampleArmoryClip(type+phase,i/100))));
  assert.ok(sample('Walk').size>=10);assert.ok(sample('Windup').size>=5);assert.ok(sample('Recovery').size>=6);
  const warm=armoryWarmPoses(type);assert.ok(warm.length>=20&&warm.length<=36,type+' '+warm.length);
  const settled=armoryMotionPose({type,motionBlend:0,gaitPhase:2},0);
  assert.deepEqual(settled,ready);
  assert.deepEqual(sampleArmoryClip(type+'Walk',0),sampleArmoryClip(type+'Walk',1));
 }
 assert.deepEqual(armoryUpperPoint({x:120,y:225},{upperX:5,upperY:-3}),{x:125,y:222});
});

test('passing strides alternate a lifted foot while the other remains planted',async()=>{
 const {armoryDrawList}=await import('../src/armory-renderer.js');
 for(const type of ARMORY_CHASSIS){
  for(const [phase,side] of [[.25,'near'],[.75,'far']]){
   const p=sampleArmoryClip(type+'Walk',phase),legs=armoryDrawList({armor:'armor-01'},p).filter(x=>x.partId?.startsWith('legs-'));
   assert.equal(legs.length,2);assert.equal(legs.filter(l=>l.lift>0).length,1);
   assert.ok(p[side+'LegLift']>=7);assert.equal(p[(side==='near'?'far':'near')+'LegLift'],undefined);
  }
  assert.deepEqual(sampleArmoryClip(type+'Attack',.45),sampleArmoryClip(type+'Recovery',0));
  assert.deepEqual(sampleArmoryClip(type+'Attack',1),sampleArmoryClip(type+'Idle',0));
 }
});

test('alternate clips are distinct, preserve semantic release and share cosmetic assembly',()=>{
 for(const type of ARMORY_CHASSIS){
  const variants=ARMORY_ATTACK_VARIANTS[type],ready=sampleArmoryClip(type+'Idle',0);
  assert.equal(new Set(variants.map(v=>JSON.stringify(v[0]))).size,variants.length);
  for(let i=0;i<variants.length;i++){
   const clip=type+'Attack'+(i?i+1:'');
   assert.deepEqual(sampleArmoryClip(clip,0),ready);assert.deepEqual(sampleArmoryClip(clip,1),ready);
   const hit=sampleArmoryClip(clip,.45);
   assert.deepEqual(hit,normalizeArmoryPose(variants[i][1]));
   assert.deepEqual(hit,armoryMotionPose({type,visualAttackVariant:i,attackPhase:'recovery',attackDuration:1,poseElapsed:0},0));
   if(type==='ranged')assert.deepEqual(armoryPropPoint(type,hit),armoryPropPoint(type,sampleArmoryClip(type+'Attack',.45)));
   for(let j=0;j<=100;j++)assert.ok(Object.values(armoryPropPoint(type,sampleArmoryClip(clip,j/100))).every(Number.isFinite));
  }
 }
});

test('every movement skill has a distinct reusable clip, shared sockets and an exact resting endpoint',()=>{
 for(const type of ARMORY_CHASSIS){
  const idle=sampleArmoryClip(type+'Idle',0),keys=new Set();
  for(const ability of Object.keys(ARMORY_MOBILITY_LABELS)){
   const name=type+'Mobility:'+ability,burst=sampleArmoryClip(name,.22);
   keys.add(JSON.stringify(burst));assert.deepEqual(sampleArmoryClip(name,0),idle);assert.deepEqual(sampleArmoryClip(name,1),idle);
   assert.deepEqual(burst,sampleArmoryMobility(type,ability,.22));
   assert.deepEqual(armoryMotionPose({type,visualMobility:{ability,born:1,duration:ARMORY_MOBILITY_DURATION[ability]}},1),burst);
   const hit={type,attackPhase:'recovery',attackDuration:1,attackElapsed:0};
   assert.deepEqual(armoryMotionPose({...hit,visualMobility:{ability,born:1}},1),armoryMotionPose(hit,1));
   assert.deepEqual(armoryMotionPose({type,visualMobility:{ability,born:1}},1,false),idle);
   for(let i=0;i<=24;i++)assert.ok(Object.values(armoryPropPoint(type,sampleArmoryClip(name,i/24))).every(Number.isFinite));
  }
  assert.equal(keys.size,7);
 }
});

test('continuous movement retains alternating gait and settles without overriding release',()=>{
 for(const type of ARMORY_CHASSIS)for(const ability of ['followthrough','disengage']){
  const p={type,motionBlend:1,visualMobility:{ability,born:0,active:true}};
  const left=armoryMotionPose({...p,gaitPhase:Math.PI/2},.1),right=armoryMotionPose({...p,gaitPhase:Math.PI*1.5},.1);
  assert.ok(left.nearLegLift>0);assert.ok(right.farLegLift>0);
  assert.equal(left.farLegLift,undefined);assert.equal(right.nearLegLift,undefined);
 }
});

test('dodge rolls a complete turn, tucks around its center, and returns to neutral',()=>{
 for(const type of ARMORY_CHASSIS){
  const name=type+'Mobility:dodge',start=sampleArmoryClip(name,0),mid=sampleArmoryClip(name,.505),end=sampleArmoryClip(name,1);
  assert.deepEqual(start,end);assert.equal(mid.rollAngle,Math.PI);assert.equal(mid.rollTuck,1);
  assert.ok(Math.abs(armoryRollTransform(mid).scale-.94)<1e-9);
  assert.ok(sampleArmoryClip(name,.69).rollAngle>Math.PI);
  assert.ok(armoryRollPoint({x:120,y:50},mid).y>151);
  for(let i=0;i<=100;i++)assert.ok(armoryRollTransform(sampleArmoryClip(name,i/100)).scale>=.94-1e-9);
  const duration=ARMORY_MOBILITY_DURATION.dodge,now=1+(.505-.22)/.78*duration;
  const piece={type,facing:0,visualMobility:{ability:'dodge',born:1,duration,dx:20}};
  assert.ok(armoryMotionPose(piece,now).rollAngle>0);
  assert.ok(armoryMotionPose({...piece,visualMobility:{...piece.visualMobility,dx:-20}},now).rollAngle<0);
  assert.equal(armoryMotionPose(piece,now,false).rollAngle,undefined);
 }
});

test('shared squash and lift preserve the base and move attachment sockets coherently',()=>{
 const p={bodyScaleY:.875,bodyScaleX:1.0625};
 assert.deepEqual(armoryBodyPoint({x:120,y:225},p),{x:120,y:225});
 assert.deepEqual(armoryBodyPoint({x:152,y:161},p),{x:154,y:169});
 assert.deepEqual(armoryBodyPoint({x:120,y:225},{...p,bodyLift:12}),{x:120,y:213});
 for(const type of ARMORY_CHASSIS){
  const flank=sampleArmoryClip(type+'Mobility:flank',.22),intercept=sampleArmoryClip(type+'Mobility:intercept',.48);
  assert.ok(flank.bodyLift>=15);assert.ok(intercept.bodyScaleY<.95);
  for(const ability of ['followthrough','disengage']){
   const pose=armoryMotionPose({type,motionBlend:1,gaitPhase:Math.PI/2,visualMobility:{ability,active:true,born:0}},.1);
   assert.equal(pose.bodyLift,undefined);
  }
 }
});

test('dash, backstep and flank preserve unmistakable burst silhouettes after landing events',()=>{
 for(const type of ARMORY_CHASSIS){
  const dash=sampleArmoryClip(type+'Mobility:dash',.22),back=sampleArmoryClip(type+'Mobility:backstep',.22),flank=sampleArmoryClip(type+'Mobility:flank',.22);
  assert.ok(dash.bodyAngle>=.48&&dash.bodyScaleY<=.80&&!dash.bodyLift);
  assert.ok(back.bodyAngle<=-.40&&back.bodyLift>=20);
  assert.ok(flank.bodyLift>=30&&flank.nearLegLift>=15&&flank.farLegLift>=15);
  for(const ability of ['dash','backstep','flank']){
   const duration=ARMORY_MOBILITY_DURATION[ability],pose=sampleArmoryClip(type+'Mobility:'+ability,.22);
   assert.deepEqual(sampleArmoryClip(type+'Mobility:'+ability,.40),pose);
   const actor={type,attackPhase:'recovery',attackDuration:1,attackElapsed:.25,visualMobility:{ability,born:1,duration}};
   assert.deepEqual(armoryMotionPose(actor,1.05),pose);
   assert.deepEqual(armoryMotionPose({...actor,attackElapsed:0},1),sampleArmoryClip(type+'Recovery',0));
  }
 }
});

test('movement attack openers and exact release share one semantic attack clock',()=>{
 for(const type of ARMORY_CHASSIS)for(const ability of ['dash','flank','backstep']){
  const clip=type+'MobilityAttack:'+ability;
  const idle=sampleArmoryClip(type+'Idle',0);
  assert.deepEqual(sampleArmoryClip(clip,0),idle);
  assert.deepEqual(sampleArmoryClip(clip,1),idle);
  const hit=armoryMotionPose({type,visualAttackMobility:ability,attackPhase:'recovery',attackDuration:1,attackElapsed:0},0);
  assert.deepEqual(sampleArmoryClip(clip,.55),hit);
  if(type==='ranged')for(const fit of [{weapon:'bow'},{weapon:'staff'}])
   assert.deepEqual(armoryPropPoint(type,hit,fit),armoryPropPoint(type,sampleArmoryClip(type+'Recovery',0),fit));
  const opening=armoryMotionPose({type,visualAttackMobility:ability,attackPhase:'windup',attackDuration:1,attackElapsed:0},0);
  assert.deepEqual(opening,sampleArmoryClip(type+'Mobility:'+ability,.22));
  assert.deepEqual(armoryMotionPose({type,visualAttackMobility:ability,attackPhase:'recovery'},0,false),idle);
 }
});

test('movement attack anticipation lands before release',()=>{for(const type of ARMORY_CHASSIS)for(const ability of ['dash','flank','backstep']){const p=armoryMotionPose({type,visualAttackMobility:ability,attackPhase:'windup',attackDuration:1,attackElapsed:.8},0);assert.equal(p.bodyLift,undefined);assert.equal(p.nearLegLift,undefined);assert.equal(p.farLegLift,undefined);}});

test('late movement attacks blend from the actual landing rather than repeating the burst',()=>{for(const type of ARMORY_CHASSIS)for(const ability of ['dash','flank','backstep']){const actor={type,visualAttackMobility:ability,visualAttackMobilityProgress:.75,attackPhase:'windup',attackDuration:1,attackElapsed:0};assert.deepEqual(armoryMotionPose(actor,0),sampleArmoryClip(type+'Mobility:'+ability,.75));assert.equal(armoryMotionPose({...actor,attackElapsed:.2},0).bodyLift,undefined);const hit={...actor,attackPhase:'recovery',attackElapsed:.5,visualMobility:{ability:'dodge',born:0,duration:.38}};assert.ok(armoryMotionPose(hit,.14).rollAngle);}});

test('cartoon timing holds dominant poses and preserves event boundaries at 30 and 60 fps',()=>{
 for(const type of ARMORY_CHASSIS){
  const hit=sampleArmoryClip(type+'Recovery',0);
  for(const t of [.05,.12,.21])assert.deepEqual(sampleArmoryClip(type+'Recovery',t),hit);
  const follow=sampleArmoryClip(type+'Recovery',.40);
  assert.deepEqual(sampleArmoryClip(type+'Recovery',.50),follow);
  assert.notDeepEqual(hit,follow);
  for(const fps of [30,60])for(const phase of ['Windup','Recovery']){
   const duration=.20,n=Math.ceil(fps*duration);
   for(let i=0;i<=n;i++)assert.ok(Object.values(armoryPropPoint(type,sampleArmoryClip(type+phase,i/n))).every(Number.isFinite));
  }
  for(const ability of ['dash','backstep','flank']){
   const name=type+'Mobility:'+ability;
   assert.deepEqual(sampleArmoryClip(name,.55),sampleArmoryClip(name,.64));
   assert.notDeepEqual(sampleArmoryClip(name,.22),sampleArmoryClip(name,.64));
  }
 }
});
