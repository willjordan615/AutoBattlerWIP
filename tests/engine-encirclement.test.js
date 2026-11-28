import test from 'node:test';
import assert from 'node:assert/strict';
import {ARENAS,STEP,makeChassis,spawn,stats,encirclementContext,encirclementRisk,chooseMovement,positionScore} from '../src/simulation.js';
function scene(){
 const b=spawn(['ranged','bruiser','bruiser'].map(type=>({hp:100,squad:[makeChassis(type)]})),ARENAS[0],41);
 const [u,a,z]=b.units;
 Object.assign(u,{x:360,y:260});
 Object.assign(a,{x:245,y:260,intent:{x:1,y:0},focus:u.id});
 Object.assign(z,{x:475,y:260,intent:{x:-1,y:0},focus:u.id});
 return {b,u,a,z,enemies:[a,z]};
}
test('cross-team convergence raises risk; safe lateral space reduces it',()=>{
 const {b,u,a,z,enemies}=scene(),ctx=encirclementContext(b,u,enemies);
 const risk=encirclementRisk(ctx,u);
 assert.ok(risk>.7);assert.ok(encirclementRisk(ctx,{x:360,y:325})<risk*.55);
 z.owner=a.owner;
 assert.equal(encirclementRisk(encirclementContext(b,u,enemies),u),0);
});
test('distant stationary, same-side and terrain-occluded pieces are not treated as encirclement',()=>{
 const {b,u,a,z,enemies}=scene();
 a.intent=z.intent={x:0,y:0};
 assert.equal(encirclementRisk(encirclementContext(b,u,enemies),u),0);
 a.intent={x:1,y:0};z.intent={x:-1,y:0};
 b.arena={obstacles:[{x:417,y:180,w:12,h:160}]};
 assert.equal(encirclementRisk(encirclementContext(b,u,enemies),u),0);
 b.arena=ARENAS[0];Object.assign(z,{x:245,y:290,intent:{x:1,y:0}});
 assert.equal(encirclementRisk(encirclementContext(b,u,enemies),u),0);
});
test('nearby allied support reduces but does not erase risk',()=>{
 const {b,u,enemies}=scene(),risk=encirclementRisk(encirclementContext(b,u,enemies),u);
 b.units.push({...u,id:9,x:360,y:292});
 const supported=encirclementRisk(encirclementContext(b,u,enemies),u);
 assert.ok(supported>0&&supported<risk);
});
test('ranged movement chooses a direction that lowers forecast exposure; zero Safety disables the extra preference',()=>{
 const {b,u,a,enemies}=scene(),st=stats(u),ctx=encirclementContext(b,u,enemies);
 const dir=chooseMovement(b,u,a,st,enemies,STEP);
 assert.ok(Math.abs(dir.y)>.5,JSON.stringify(dir));
 assert.ok(encirclementRisk(ctx,{x:u.x+dir.x*st.speed*.85,y:u.y+dir.y*st.speed*.85})<encirclementRisk(ctx,u));
 u.chassis.weights.safety=0;
 assert.equal(encirclementContext(b,u,enemies),null);
 const point={x:360,y:260},before=positionScore(b,u,a,point,st,enemies);
 b.aiExperiment='threat-position';
 assert.equal(positionScore(b,u,a,point,st,enemies),before);
});
