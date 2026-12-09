import test from 'node:test';
import assert from 'node:assert/strict';
import {ARENAS,spawn,makeChassis,stats,tick,STEP} from '../src/simulation.js';
import {objectiveProposals,selectObjective,objectiveCompetence} from '../src/engine/objectives.js?v=engine-360-r16';
import {exploreWithoutTarget} from '../src/engine/exploration.js?v=engine-360-r16';
function fixture(){
 const b=spawn([{name:'A',hp:100,squad:[makeChassis('bruiser')]},{name:'B',hp:100,squad:[makeChassis('bruiser')]}],ARENAS[0],8127);
 const [u,e]=b.units;
 b.objectivePolicy='unified';b.moduleTelemetry={};
 b.arena={obstacles:[],terrain:[{x:70,y:240,w:100,h:90,tags:['beneficial']}]};
 Object.assign(u,{x:100,y:180,cd:1,hp:u.maxHp*.25});
 Object.assign(e,{x:350,y:180,focus:u.id});
 return {b,u,e};
}
test('shared objective proposals weigh recovery against engagement and travel',()=>{
 const {b,u,e}=fixture();
 const p=objectiveProposals(b,u,e,stats(u),[e],{x:500,y:180});
 assert.ok(p.some(x=>x.kind==='engage'));
 assert.ok(p.some(x=>x.kind==='travel'));
 assert.ok(p.some(x=>x.kind==='recover'));
 assert.equal(selectObjective(b,u,e,stats(u),[e]).kind,'recover');
});
test('healthy fighters pursue while a finishing attack beats optional recovery',()=>{
 const {b,u,e}=fixture();
 u.hp=u.maxHp;assert.equal(selectObjective(b,u,e,stats(u),[e]).kind,'engage');
 u.hp=u.maxHp*.25;u.cd=0;e.x=145;e.hp=1;u.objectivePlan=null;
 assert.equal(selectObjective(b,u,e,stats(u),[e]).kind,'engage');
});
test('existing tactics specialize appraisal independently of combat stats',()=>{
 const {b,u,e}=fixture();
 const st=stats(u);
 const before=objectiveProposals(b,u,e,st,[e]).find(x=>x.kind==='recover').score;
 u.chassis.tactics={adaptability:2,skirmish:2,coordinator:1};
 const skill=objectiveCompetence(u);
 const after=objectiveProposals(b,u,e,st,[e]).find(x=>x.kind==='recover').score;
 assert.ok(after>before);assert.ok(skill.cooperation>0&&skill.adaptation>0);
 assert.deepEqual(stats(u),st);
});
test('taunt and committed movement cannot be overridden by objective ranking',()=>{
 const {b,u,e}=fixture();
 u.tauntedUntil=3;
 const p=selectObjective(b,u,e,stats(u),[e]);
 assert.equal(p.kind,'engage');assert.equal(p.locked,true);
});
test('unopposed exploration can select recovery through the same evaluator',()=>{
 const {b,u}=fixture();
 b.exploration={partyOwner:0,goals:{[u.id]:{x:500,y:180}}};
 const y=u.y;exploreWithoutTarget(b,u,stats(u),STEP);
 assert.equal(u.objectivePlan.kind,'recover');assert.ok(u.y>y);
 assert.ok(b.moduleTelemetry[u.id].objective['selected:recover']>0);
});
test('production combat tick invokes opt-in evaluator, default remains control',()=>{
 const {b,u}=fixture();tick(b,STEP);
 assert.ok(u.objectivePlan);assert.equal(u.objectivePlan.kind,'recover');
 const f=fixture();delete f.b.objectivePolicy;tick(f.b,STEP);
 assert.equal(f.u.objectivePlan,undefined);
});
