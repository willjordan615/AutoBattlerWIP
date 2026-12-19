import test from 'node:test';
import assert from 'node:assert/strict';
import {ARENAS,makeChassis,spawn,stats,tick,STEP,chooseTarget,chooseMovement,encirclementContext,encirclementRisk} from '../src/simulation.js';
import {attackOpportunityTarget,credibleFinish,currentAttackAccess,threatFocus} from '../src/engine/combat-judgment.js?v=engine-360-r16';
import {holdContainedAttack} from '../src/engine/containment.js?v=engine-360-r16';
import {movementOpportunity} from '../src/engine/movement-opportunity.js?v=engine-360-r16';
import {staticAttackContacts} from '../src/engine/attack-geometry.js?v=engine-360-r16';

function fixture(type,types,points){
 const b=spawn([type,...types].map(t=>({hp:100,squad:[makeChassis(t)]})),ARENAS[0],41,1,null,points.map(([x,y])=>[{x,y}]));
 const [u,...es]=b.units;u.cd=0;u.focus=null;
 for(const e of es){e.focus=u.id;e.cd=0;e.intent={x:0,y:0};}
 return {b,u,es};
}
for(const type of ['bruiser','rogue','ranged']){
 test(type+' takes live access instead of chasing distant weak prey',()=>{
  const {b,u,es}=fixture(type,['bruiser','rogue'],[[360,260],[400,260],[360,60]]);
  es[1].hp=1;b.combatJudgment=false;
  assert.equal(chooseTarget(b,u,es,'action'),es[1]);
  b.combatJudgment=true;
  assert.equal(chooseTarget(b,u,es,'action'),es[0]);
  tick(b,STEP);assert.equal(u.attack?.targetId,es[0].id);
  assert.equal(attackOpportunityTarget(b,u,es[1],es,'action'),es[0]);
  u.focus=es[1].id;b.decisionCadence={targetTicks:1,movementTicks:1};
  assert.equal(chooseTarget(b,u,es,'action'),es[0]);
  es[0].hp=0;assert.equal(chooseTarget(b,u,[es[1]],'action'),es[1]);
 });
 test(type+' verifies a finishing lane against actual contacts',()=>{
  const {b,u,es}=fixture(type,['bruiser','rogue'],[[360,260],[390,260],[410,260]]);
  es[1].hp=1;const st=stats(u);
  assert.ok(credibleFinish(b,u,es[1],st));
  assert.deepEqual(staticAttackContacts(b,u,u,es[1],st,es),[es[0]]);
  assert.equal(attackOpportunityTarget(b,u,es[1],es,'action'),es[0]);
  es[0].x=330;
  assert.equal(attackOpportunityTarget(b,u,es[1],es,'action'),es[1]);
 });
}
test('finishing depends on shield/evasion and actual hostile focus',()=>{
 const {b,u,es}=fixture('rogue',['bruiser','rogue'],[[360,260],[400,260],[360,220]]);
 const [a,z]=es;z.hp=1;
 assert.equal(attackOpportunityTarget(b,u,a,es,'action'),z);
 z.shield=100;z.shieldUntil=2;
 assert.equal(credibleFinish(b,u,z,stats(u)),false);
 assert.equal(attackOpportunityTarget(b,u,a,es,'action'),a);
 z.shield=0;z.evadingUntil=2;assert.equal(credibleFinish(b,u,z,stats(u)),false);
 z.evadingUntil=0;z.focus=a.id;assert.ok(threatFocus(b,u,z)<threatFocus(b,u,a));
 z.attack={phase:'windup',targetId:u.id};assert.equal(threatFocus(b,u,z),1);
});
test('never overrides taunt, cooldown, windup, or terrain-obstructed legal access',()=>{
 const {b,u,es}=fixture('bruiser',['bruiser','rogue'],[[360,260],[400,260],[360,60]]);
 const [a,z]=es;z.hp=1;u.tauntedBy=z.id;u.tauntedUntil=1;
 assert.equal(attackOpportunityTarget(b,u,z,es,'action'),z);
 u.tauntedUntil=0;u.cd=.5;assert.equal(attackOpportunityTarget(b,u,z,es,'action'),z);
 u.cd=0;u.attack={phase:'windup',targetId:z.id};assert.equal(attackOpportunityTarget(b,u,z,es,'action'),z);
 u.attack=null;b.arena={obstacles:[{x:377,y:225,w:5,h:70}]};
 assert.equal(currentAttackAccess(b,u,a,stats(u)),false);
 assert.equal(attackOpportunityTarget(b,u,z,es,'action'),z);
});
function ring(){
 const f=fixture('bruiser',Array(5).fill('bruiser'),[[360,260],...Array.from({length:5},(_,i)=>[360+34*Math.cos(i*Math.PI*2/5),260+34*Math.sin(i*Math.PI*2/5)])]);
 f.u.attack={phase:'windup',targetId:f.es[0].id,elapsed:0,direction:0};return f;
}
test('body-enclosed attacker holds the productive windup but free escape invalidates the shortcut',()=>{
 const {b,u,es}=ring(),st=stats(u),target=es[0];target.hp=1;
 assert.equal(holdContainedAttack(b,u,target,st,es),true);
 assert.deepEqual(chooseMovement(b,u,target,st,es,STEP),{x:0,y:0});
 for(const e of es)e.owner=1;
 assert.equal(encirclementContext(b,u,es),null);
 assert.equal(holdContainedAttack(b,u,target,st,es),true);
 u.chassis.tactics={combatsense:1};
 assert.ok(encirclementRisk(encirclementContext(b,u,es),u)>.7);
 assert.equal(holdContainedAttack(b,u,target,st,es),true);
 // All enemies to one side with an actual clear route out.
 es.forEach((e,i)=>{e.x=390+i*7;e.y=240+i*9;});
 assert.equal(holdContainedAttack(b,u,target,st,es),false);
});
test('containment never overrides hazard escape, ordinary cooldown positioning, or unrelated fighting',()=>{
 const {b,u,es}=ring(),st=stats(u),target=es[0];
 es.forEach(e=>e.focus=999);
 assert.equal(holdContainedAttack(b,u,target,st,es),false);
 es.forEach(e=>e.focus=u.id);u.attack.phase='recovery';
 assert.equal(holdContainedAttack(b,u,target,st,es),false);
 u.attack.phase='windup';b.zones=[{x:u.x,y:u.y,radius:50,dps:10,owner:1,until:2}];
 assert.equal(holdContainedAttack(b,u,target,st,es),false);
});

test('retreat appraisal uses perceived enemies, not unexplored opponents',()=>{
 const {b,u,es}=fixture('bruiser',['bruiser','bruiser'],[[360,260],[400,260],[360,310]]);
 b.exploration={partyOwner:0,awarenessDistance:45};
 const st=stats(u),point={x:335,y:260};
 const known=movementOpportunity(b,u,es[0],st,point,.4,{enemies:[es[0]]});
 assert.deepEqual(movementOpportunity(b,u,es[0],st,point,.4),known);
 b.combatJudgment=false;assert.ok(movementOpportunity(b,u,es[0],st,point,.4).before>known.before);
});
