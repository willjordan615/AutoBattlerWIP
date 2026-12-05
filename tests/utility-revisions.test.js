import test from 'node:test';
import assert from 'node:assert/strict';
import {ARENAS,makeChassis,spawn,stats,tick,STEP} from '../src/simulation.js';
import {flankAccess,flankDestinations,backstepDestination,dashEscapeDestinations} from '../src/engine/utility-revisions.js?v=engine-360-r16';
import {releaseFlankBonus} from '../src/engine/combat.js?v=engine-360-r16';
import {applyFollowthrough,resolveFollowthroughImpacts} from '../src/engine/followthrough.js?v=engine-360-r16';
function setup(types=['rogue','bruiser']){
 const b=spawn(types.map(type=>({hp:100,squad:[makeChassis(type)]})),{...ARENAS[0],obstacles:[]},26101);
 const [u,t]=b.units;Object.assign(u,{x:200,y:200,cd:.6});Object.assign(t,{x:250,y:200,cd:1,facing:Math.PI,intent:{x:0,y:0}});return {b,u,t,st:stats(u)};
}
test('Flank bonus needs genuine legal access, movement and angle or new engagement',()=>{
 const {b,u,t,st}=setup();
 assert.equal(flankAccess(b,u,u,{x:200,y:200},t,st),false);
 assert.equal(flankAccess(b,u,u,{x:250,y:245},t,st),true);
 assert.equal(flankAccess(b,u,u,{x:250,y:290},t,st),false);
 b.arena.obstacles=[{x:235,y:219,w:30,h:6}];
 assert.equal(flankAccess(b,u,u,{x:250,y:245},t,st),false);
});
test('Flank bonus preserves attack clock and can trigger Follow Through once',()=>{
 const {b,u,t}=setup();u.chassis.mods.followthrough=1;u.chassis.mods.disengage=1;
 const hits=[],cd=u.cd;assert.equal(releaseFlankBonus(b,u,t,hits),true);
 assert.equal(u.cd,cd);assert.equal(u.attack,null);assert.equal(u.disengageUntil,0);
 assert.ok(hits.length);assert.equal(hits[0].flankBonus,true);
 resolveFollowthroughImpacts(b,hits);
 assert.equal(u.followthroughCommit?.attackId,hits[0].attackId);
 assert.ok(u.followthroughAt>b.time);
 assert.equal(applyFollowthrough(b,hits[0]),false);
 u.followthroughCommit=null;u.followthroughAt=0;
 assert.equal(applyFollowthrough(b,{...hits[0],attackId:hits[0].attackId+1,followthroughBonus:true}),false);
 t.x=500;assert.equal(releaseFlankBonus(b,u,t,hits),false);
});
test('Backstep waits for an imminent hit, then uses longer safe displacement without evasion',()=>{
 const {b,u,t,st}=setup();const context={shots:[],melee:[]};
 assert.equal(backstepDestination(b,u,t,st,context,'revised'),null);
 t.attack={phase:'windup',elapsed:.25,direction:Math.PI,locked:true,targetId:u.id};
 context.melee=[t];
 const a=backstepDestination(b,u,t,st,context,'revised'),z=backstepDestination(b,u,t,st,context,'extended');
 assert.ok(a&&z);assert.ok(Math.hypot(z.p.x-u.x,z.p.y-u.y)>Math.hypot(a.p.x-u.x,a.p.y-u.y));
 u.chassis.mods.backstep=1;u.chassis.passives=['backstep'];b.mobilityTimingExperiment={key:'backstep',id:u.id,mode:'revised'};
 tick(b,STEP);assert.ok(u.mobilityCd.backstep>0);assert.equal(u.evadingUntil,0);
});
test('Dash escape is optional and does not trigger without danger',()=>{
 const {b,u,t,st}=setup();t.x=400;
 assert.deepEqual(dashEscapeDestinations(b,u,t,st,[t],'revised'),[]);
});
test('Flank can find a meaningful accessible landing during cooldown',()=>{
 const {b,u,t,st}=setup();assert.ok(flankDestinations(b,u,t,st,[t],'revised').length);
});
