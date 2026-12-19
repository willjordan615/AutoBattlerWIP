import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn,makeChassis,stats,tick,STEP,ARENAS,distance} from '../src/simulation.js';
import {applyDraftCard,moduleCards} from '../src/dungeon-draft.js';
import {opportunitiesEnabled,conservativeOpportunities,targetOpportunities,opportunityTargetBonus,opportunityProposals,opportunityEnded,settleOpportunityObservation} from '../src/engine/opportunity-recognition.js?v=engine-360-r16';
import {chooseTarget} from '../src/engine/targeting.js?v=engine-360-r16';
import {staticAttackContacts} from '../src/engine/attack-geometry.js?v=engine-360-r16';
import {reactToThreat,tacticalAssessment} from '../src/engine/utilities.js?v=engine-360-r16';
const equip=(c,key)=>applyDraftCard([c],0,moduleCards.find(m=>m.key===key));
function fixture({type='rogue',ally=false,modules=[],rivalModules=[]}={}){
 const c=makeChassis(type),r=makeChassis('bruiser');
 for(const k of modules)equip(c,k);for(const k of rivalModules)equip(r,k);
 const b=spawn([{name:'Blue',hp:100,squad:ally?[c,makeChassis('bruiser')]:[c]},{name:'Red',hp:100,squad:[r]},{name:'Green',hp:100,squad:[makeChassis('bruiser')]}],ARENAS[0],8219);
 b.opportunityRecognition=true;b.moduleTelemetry={};b.arena={name:'Fixture',obstacles:[],terrain:[],navigationMode:'exact'};
 const u=b.units.find(a=>a.id===0),a=b.units.find(a=>a.id===1),e=b.units.find(a=>a.id===100),other=b.units.find(a=>a.id===200);
 Object.assign(u,{x:200,y:260,cd:0});Object.assign(e,{x:250,y:260,cd:.8,focus:u.id});Object.assign(other,{x:250,y:310,cd:.8,focus:e.id});
 if(a)Object.assign(a,{x:160,y:330});
 return {b,u,a,e,other,enemies:[e,other]};
}
test('recognize genuinely engaged independent rivals, not simply nearby third factions',()=>{
 const {b,u,e,other,enemies}=fixture();
 assert.equal(targetOpportunities(b,u,e,stats(u),u,enemies).distracted,undefined);
 e.focus=other.id;
 assert.ok(targetOpportunities(b,u,e,stats(u),u,enemies).distracted>0);
 assert.equal(targetOpportunities(b,u,e,stats(u),u,[e]).distracted,undefined);
 other.x=500;
 assert.equal(targetOpportunities(b,u,e,stats(u),u,enemies).distracted,undefined);
});
test('conditional attack benefits expire before contact and do not invent module effects',()=>{
 const {b,u,a,e,enemies}=fixture({ally:true,modules:['resonance','precision','chain']});
 e.lastAllyHit={owner:u.owner,sourceId:a.id,time:b.time};
 e.effects.expose={owner:u.owner,sourceId:a.id,stacks:2,until:1.5};
 const good=targetOpportunities(b,u,e,stats(u),u,enemies);
 assert.ok(good.precision>0&&good.resonance>0&&good.expose>0&&good.chain>0,JSON.stringify(good));
 e.effects.expose.until=.02;e.lastAllyHit.time=-1.49;e.hp=e.maxHp*.65;
 const expired=targetOpportunities(b,u,e,stats(u),u,enemies);
 assert.equal(expired.expose,undefined);assert.equal(expired.resonance,undefined);assert.equal(expired.precision,undefined);
 assert.equal(targetOpportunities(b,u,e,stats(u),u,[e]).chain,undefined);
});
test('opportunity scoring recognizes Dodge recharge and retains forced taunt',()=>{
 const {b,u,e,other,enemies}=fixture({rivalModules:['dodge']});
 e.reactionCd.dodge=b.time+3;
 assert.ok(targetOpportunities(b,u,e,stats(u),u,enemies).defensiveWindow>0);
 e.reactionCd.dodge=b.time;
 assert.equal(targetOpportunities(b,u,e,stats(u),u,enemies).defensiveWindow,undefined);
 u.tauntedBy=other.id;u.tauntedUntil=1;assert.equal(chooseTarget(b,u,enemies),other);
 b.opportunityRecognition=false;assert.deepEqual(targetOpportunities(b,u,e,stats(u),u,enemies),{});
});
test('shape preview recognizes multiple actual contacts and does not see through a wall',()=>{
 const {b,u,e,other,enemies}=fixture({type:'ranged',modules:['piercing']});
 Object.assign(e,{x:255,y:260});Object.assign(other,{x:305,y:260});
 assert.equal(staticAttackContacts(b,u,u,e,stats(u),enemies).length,2);
 assert.ok(targetOpportunities(b,u,e,stats(u),u,enemies).multiContact>0);
 b.arena.obstacles=[{x:280,y:220,w:10,h:80}];
 assert.equal(staticAttackContacts(b,u,u,e,stats(u),enemies).length,1);
 assert.equal(targetOpportunities(b,u,e,stats(u),u,enemies).multiContact,undefined);
});
test('bounded feint is only offered with a real available rival utility and safe re-entry',()=>{
 const {b,u,e,other,enemies}=fixture({type:'ranged',rivalModules:['dash']});
 u.cd=1;u.x=175;e.x=250;other.x=500;
 const p=opportunityProposals(b,u,e,stats(u),enemies).find(p=>p.kind==='utility-bait');
 assert.ok(p,JSON.stringify(opportunityProposals(b,u,e,stats(u),enemies)));
 assert.ok(distance(p.point,e)>distance(u,e));
 e.mobilityCd.dash=3;assert.ok(!opportunityProposals(b,u,e,stats(u),enemies).some(p=>p.kind==='utility-bait'));
 opportunityEnded(b,u,p,{kind:'engage'});
 assert.equal(b.moduleTelemetry[u.id].opportunity.baitObservedUse,1);
 assert.ok(u.baitCooldown>b.time);
 b.time+=1.1;settleOpportunityObservation(b,u);
 assert.equal(b.moduleTelemetry[u.id].opportunity.baitNoImmediateDamage,1);
 e.mobilityCd.dash=0;u.baitCooldown=0;u.objectivePlan={...p,started:-1};
 assert.ok(!opportunityProposals(b,u,e,stats(u),enemies).some(p=>p.kind==='utility-bait'));
 u.objectivePlan=null;b.arena.terrain=[{x:145,y:220,w:20,h:80,tags:['damage'],properties:{damagePerSecond:20}}];
 assert.ok(!opportunityProposals(b,u,e,stats(u),enemies).some(p=>p.kind==='utility-bait'));
});
test('real Inspiration is recognized only when an equipped utility is recharging',()=>{
 const {b,u,a,e,other,enemies}=fixture({ally:true,modules:['dash']});
 equip(a.chassis,'inspiration');u.cd=.8;u.mobilityCd.dash=4;
 Object.assign(u,{x:300,y:260});Object.assign(a,{x:72,y:260});Object.assign(e,{x:330,y:260});other.x=550;
 const p=opportunityProposals(b,u,e,stats(u),enemies).find(p=>p.kind==='benefit-position');
 assert.ok(p&&distance(p.point,a)<220,JSON.stringify(p));
 u.mobilityCd.dash=0;assert.ok(!opportunityProposals(b,u,e,stats(u),enemies).some(p=>p.kind==='benefit-position'));
});
test('does not spend Bulwark merely because two rivals are close and fighting each other',()=>{
 const {b,u,e,other,enemies}=fixture({modules:['bulwark']});
 e.focus=other.id;other.focus=e.id;
 const context=tacticalAssessment(b,u,e,stats(u),enemies);
 assert.equal(context.close.length,2);
 reactToThreat(b,u,e,stats(u),context);
 assert.equal(u.reactionCd.bulwark,undefined);
});
test('live ticks keep opportunity recognition bounded and preserve legal shared combat',()=>{
 const {b,u,e,other}=fixture({type:'ranged',modules:['flank','chain'],rivalModules:['dash']});
 e.focus=other.id;other.focus=e.id;
 for(let i=0;i<180;i++)tick(b,STEP);
 assert.ok(u.combatStats.attacks>0);
 assert.ok(Object.values(b.moduleTelemetry).some(m=>Object.keys(m.opportunity||{}).some(k=>k.startsWith('recognized:'))));
 for(const a of b.units)assert.ok(Number.isFinite(a.x)&&Number.isFinite(a.y)&&Number.isFinite(a.hp));
});

test('calibrated opportunities cannot abandon immediate access for a speculative target',()=>{
 const {b,u,e,other,enemies}=fixture({rivalModules:['dodge']});
 b.opportunityCalibration='conservative';e.x=u.x+stats(u).range+10;e.reactionCd.dodge=3;
 other.x=u.x+stats(u).range*.7;other.y=u.y;
 assert.ok(targetOpportunities(b,u,e,stats(u),u,enemies).defensiveWindow>0);
 assert.equal(opportunityTargetBonus(b,u,e,stats(u),enemies).bonus,0);
 assert.ok(opportunityTargetBonus(b,u,other,stats(u),enemies).bonus<=.32);
});
test('isolated diagnostic arms preserve other opportunity behavior',()=>{
 const {b,u,e,enemies}=fixture({rivalModules:['dodge']});
 e.reactionCd.dodge=3;b.opportunityGroups=['reaction'];
 assert.deepEqual(targetOpportunities(b,u,e,stats(u),u,enemies),{});
 assert.deepEqual(opportunityProposals(b,u,e,stats(u),enemies),[]);
 b.opportunityGroups=['target'];
 assert.ok(targetOpportunities(b,u,e,stats(u),u,enemies).defensiveWindow>0);
 assert.deepEqual(opportunityProposals(b,u,e,stats(u),enemies),[]);
});

test('release candidate selects refined targeting, reactions and conservative mobility; position stays experimental',()=>{
 const {b,u}=fixture();
 delete b.opportunityRecognition;
 assert.equal(opportunitiesEnabled(b,u,'mobility'),true);
 assert.equal(conservativeOpportunities(b),true);
 for(const group of ['target','reaction'])assert.equal(opportunitiesEnabled(b,u,group),true);
 assert.equal(opportunitiesEnabled(b,u,'position'),false);
 b.opportunityRecognition=false;assert.equal(opportunitiesEnabled(b,u,'mobility'),false);
 b.opportunityRecognition=true;assert.equal(opportunitiesEnabled(b,u,'target'),true);
 assert.equal(conservativeOpportunities(b),false);
 b.opportunityGroups=['mobility'];b.opportunityCalibration='conservative';
 assert.equal(opportunitiesEnabled(b,u,'target'),false);
 assert.equal(conservativeOpportunities(b),true);
 // Removed global AI selector must not override the explicit opportunity diagnostic.
 b.aiExperiment='legacy';assert.equal(opportunitiesEnabled(b,u,'mobility'),true);
});

test('default all-faction release candidate matches explicit refined policy deterministically',()=>{
 const make=()=>fixture({type:'ranged',modules:['dash','flank'],rivalModules:['dash']}).b;
 const a=make(),b=make();
 delete a.opportunityRecognition;
 b.opportunityGroups=['mobility','target','reaction'];b.opportunityCalibration='refined';
 for(let i=0;i<300;i++){const x=tick(a,STEP),y=tick(b,STEP);assert.deepEqual(x,y);if(x!=null)break;}
 const snapshot=s=>s.units.map(u=>({id:u.id,x:u.x,y:u.y,hp:u.hp,cd:u.cd,focus:u.focus,mobilityCd:u.mobilityCd,reactionCd:u.reactionCd,stats:u.combatStats}));
 assert.deepEqual(snapshot(a),snapshot(b));
});

test('refinement benchmark keeps production mobility for other factions',()=>{
 const {b,u,e}=fixture();
 b.opportunityOwners=[u.owner];b.opportunityBackgroundMobility=true;
 b.opportunityGroups=['mobility','target'];b.opportunityCalibration='refined';
 assert.equal(opportunitiesEnabled(b,u,'target'),true);
 assert.equal(opportunitiesEnabled(b,e,'target'),false);
 assert.equal(opportunitiesEnabled(b,e,'mobility'),true);
 assert.equal(conservativeOpportunities(b),true);
 b.opportunityBackgroundMobility=false;
 assert.equal(opportunitiesEnabled(b,e,'mobility'),false);
});
test('refined target appraisal ignores generic recovery and finish already scored by existing weights',()=>{
 const {b,u,e,other,enemies}=fixture();
 b.opportunityCalibration='refined';b.opportunityGroups=['target','mobility'];
 e.x=u.x+stats(u).range+1;e.hp=1;
 assert.equal(opportunityTargetBonus(b,u,e,stats(u),enemies).bonus,0);
});
test('refined position without opportunities matches the current engine on all factions',()=>{
 const a=fixture().b,b=fixture().b;
 a.opportunityGroups=['mobility'];a.opportunityCalibration='conservative';
 b.opportunityGroups=['mobility','position'];b.opportunityCalibration='refined';
 for(let i=0;i<180;i++){const x=tick(a,STEP),y=tick(b,STEP);assert.deepEqual(x,y);if(x!=null)break;}
 const snapshot=s=>s.units.map(u=>({x:u.x,y:u.y,hp:u.hp,focus:u.focus,cd:u.cd,combat:u.combatStats}));
 assert.deepEqual(snapshot(a),snapshot(b));
});
test('refined positioning cannot interrupt a committed attack',()=>{
 const {b,u,a,e,enemies}=fixture({ally:true,modules:['dash']});
 equip(a.chassis,'inspiration');u.cd=.8;u.mobilityCd.dash=4;
 b.opportunityCalibration='refined';u.attack={phase:'windup',elapsed:0};
 Object.assign(u,{x:300,y:260});Object.assign(a,{x:72,y:260});
 assert.deepEqual(opportunityProposals(b,u,e,stats(u),enemies),[]);
});

test('non-diagnostic refined unreachable score skips only discarded opportunity cues',()=>{
 const {b,u,e,enemies}=fixture({rivalModules:['dodge']});
 b.opportunityCalibration='refined';e.x=u.x+stats(u).range+10;e.reactionCd.dodge=3;
 const detail=opportunityTargetBonus(b,u,e,stats(u),enemies);
 assert.equal(detail.bonus,0);assert.ok(detail.values.defensiveWindow>0);
 assert.deepEqual(opportunityTargetBonus(b,u,e,stats(u),enemies,false),{bonus:0,values:{}});
 e.x=u.x+stats(u).range-2;
 assert.deepEqual(opportunityTargetBonus(b,u,e,stats(u),enemies,false),opportunityTargetBonus(b,u,e,stats(u),enemies));
});

import {createActionMovementIndex} from '../src/engine/action-movement-index.js?v=engine-360-r16';
test('indexed opportunity contact, chain and distracted-rival values match exhaustive perceived rows',()=>{
 for(const type of ['ranged','rogue']){
  const {b,u,e,other,enemies}=fixture({type,modules:['piercing','chain']});
  b.arena.bounds={right:3380,bottom:2980};b.actionMovementIndex='verify';
  const st=stats(u);Object.assign(e,{x:u.x+st.range*.4,y:u.y,focus:other.id});
  Object.assign(other,{x:u.x+st.range*.75,y:u.y,focus:e.id});
  for(let i=0;i<140;i++){
   const a={...structuredClone(other),id:1000+i,owner:1000+i,x:1000+(i%10)*120,y:1000+Math.floor(i/10)*100};
   b.units.push(a);enemies.push(a);
  }
  const frame=createActionMovementIndex(b);frame.actor(u);frame.opponents(u,enemies,true);
  try{
   const fast=targetOpportunities(b,u,e,st,u,enemies);b.targetNeighborhood=false;
   assert.deepEqual(fast,targetOpportunities(b,u,e,st,u,enemies));
   assert.ok(fast.chain>0&&fast.multiContact>0&&fast.distracted>0,JSON.stringify(fast));
  }finally{frame.close();}
 }
});
