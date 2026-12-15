import test from 'node:test';
import assert from 'node:assert/strict';
import {EMOTE_GROUPS,EMOTE_NAMES,ENTRANCE_MS,selectEmote,equippedEmotes,toggleEmote,validateEmotes} from '../src/armory-emotes.js';
import {defaultArmoryProfile,validateArmoryProfile,normalizeOutfit,outfitKey} from '../src/armory-outfit.js';
import {sampleArmoryClip,armoryMotionPose,sampleArmoryEmote} from '../src/character-motion.js';
import {createAnimationMotion,safeEmote} from '../src/browser/animation-motion.js';
test('emotes are catalog-only bounded per-spec cosmetic selections, independent of raster keys',()=>{
 const p=defaultArmoryProfile(),old=outfitKey(p.rogue);
 p.rogue=normalizeOutfit({...p.rogue,emotes:{victory:['dance','bow'],entrance:[]}});
 assert.deepEqual(validateArmoryProfile(p),p);assert.equal(outfitKey(p.rogue),old);
 assert.equal(selectEmote(p.rogue,'entrance',7,100,2),null);
 for(let i=0;i<30;i++){const a=selectEmote(p.rogue,'victory',7,100,i);assert.ok(['dance','bow'].includes(a));assert.equal(a,selectEmote(p.rogue,'victory',7,100,i));}
 for(const bad of [{victory:['unknown']},{victory:['dance','dance']},{other:[]},{victory:'dance'}])assert.equal(validateEmotes(bad),false);
 assert.ok(equippedEmotes(toggleEmote(p.rogue,'victory','pump'),'victory').includes('pump'));
 assert.equal(ENTRANCE_MS,1500);
});
test('all gesture clips return to ready and animate independently of gear',()=>{
 for(const type of ['bruiser','rogue','ranged'])for(const id of Object.keys(EMOTE_NAMES)){
  const ready=sampleArmoryClip(type+'Idle',0),clip=type+'Emote:'+id;
  assert.deepEqual(sampleArmoryClip(clip,0),ready);assert.deepEqual(sampleArmoryClip(clip,1),ready);
  assert.notDeepEqual(sampleArmoryClip(clip,.42),ready);
  assert.deepEqual(armoryMotionPose({type,visualEmote:{id,progress:.42}},0),sampleArmoryEmote(type,id,.42));
  assert.deepEqual(armoryMotionPose({type,visualEmote:{id,progress:.42}},0,false),ready);
  assert.deepEqual(armoryMotionPose({type,visualEmote:{id,progress:.42},attackPhase:'recovery',attackElapsed:0},0),sampleArmoryClip(type+'Recovery',0));
 }
});
test('confirmed defeat taunt requires safety and cancels on threat or commitment',()=>{
 const m=createAnimationMotion({chooseEmote:(_,g)=>g==='taunt'?'dismiss':null}),a={id:0,owner:0,type:'rogue',hp:100,x:10,y:10},dead={id:100,owner:1,type:'bruiser',hp:0,x:20,y:10},far={id:200,owner:2,type:'ranged',hp:100,x:600,y:10};
 const b={tick:1,time:.03,units:[a,dead,far],visualEvents:[]};
 assert.equal(m.decorate(b).units[0].visualEmote,undefined);
 b.tick++;b.time+=.03;b.visualEvents=[{kind:'defeatCredit',sourceId:0,targetId:100}];assert.equal(m.decorate(b).units[0].visualEmote.id,'dismiss');
 b.tick++;b.time+=.03;b.visualEvents=[];far.x=100;assert.equal(m.decorate(b).units[0].visualEmote,undefined);assert.equal(safeEmote(a,b),false);
 far.x=600;b.tick++;b.time+=.03;assert.equal(m.decorate(b).units[0].visualEmote,undefined);
 b.projectiles=[{owner:2,x:15,y:10}];assert.equal(safeEmote(a,b),false);
 b.projectiles=[];a.attack={phase:'windup',elapsed:0};assert.equal(safeEmote(a,b),false);
});

test('expanded entrance and victory catalog supports saved selections and distinct timelines',()=>{
 const profile=defaultArmoryProfile();profile.bruiser=normalizeOutfit({...profile.bruiser,emotes:{entrance:['meditation','lateArrival'],victory:['heelClick','exhausted'],group:['highfive','syncDance']}});
 assert.deepEqual(validateArmoryProfile(profile),profile);
 for(const type of ['bruiser','rogue','ranged'])for(const group of ['entrance','victory','group']){
  const signatures=EMOTE_GROUPS[group].map(id=>JSON.stringify([.17,.29,.42,.55,.69,.84].map(t=>sampleArmoryEmote(type,id,t))));
  assert.equal(new Set(signatures).size,signatures.length,type+' '+group);
 }
 assert.deepEqual(equippedEmotes({emotes:{group:[]}},'group'),[]);
});
