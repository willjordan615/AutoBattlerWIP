import test from 'node:test';
import assert from 'node:assert/strict';
import {ARENAS,makeChassis,spawn,stats,STEP,tick} from '../src/simulation.js';
import {evaluateUtilityWindow,evaluateDodgeWindow,timingMode,legalUtilityLanding} from '../src/engine/utility-timing.js?v=engine-360-r15';
function setup(types=['rogue','bruiser']){
 const b=spawn(types.map(type=>({hp:100,squad:[makeChassis(type)]})),{...ARENAS[0],obstacles:[]},24101);
 const [u,t]=b.units;Object.assign(u,{x:200,y:200,cd:0});Object.assign(t,{x:295,y:200,cd:1,intent:{x:0,y:0}});return {b,u,t,st:stats(u)};
}
test('balanced timing is live by default; experiments retain isolated legacy controls',()=>{
 const {b,u,t}=setup();assert.equal(timingMode(b,u,'dash'),'balanced');
 b.mobilityTimingExperiment={id:u.id,key:'dash',mode:'window'};
 assert.equal(timingMode(b,u,'dash'),'window');assert.equal(timingMode(b,u,'flank'),'legacy');assert.equal(timingMode(b,t,'dash'),'legacy');
});
test('Dash saves its cooldown when walking fits the attack clock, uses it for actionable access',()=>{
 const {b,u,t,st}=setup(),p={x:250,y:200};const args=[b,u,t,st,[t],'dash',p];
 assert.equal(evaluateUtilityWindow(...args,{positionGain:.5}).accepted,true);
 u.cd=1;assert.equal(evaluateUtilityWindow(...args,{positionGain:.5}).accepted,false); // ordinary walking can reach before the next attack
 t.x=330;assert.equal(evaluateUtilityWindow(...args,{positionGain:.5}).accepted,false);
 assert.equal(legalUtilityLanding(b,u,{x:710,y:200}),false);
});
test('Backstep and Intercept do not spend a charge on an unthreatening distant target',()=>{
 const {b,u,t,st}=setup();
 assert.equal(evaluateUtilityWindow(b,u,t,st,[t],'backstep',{x:170,y:200},{positionGain:.3}).accepted,false);
 const ally={...u,id:1,x:280,y:220,hp:50};b.units.push(ally);t.focus=u.id;
 assert.equal(evaluateUtilityWindow(b,u,t,st,[t],'intercept',{x:245,y:200},{positionGain:.5,ally,aggressor:t}).accepted,false);
});
test('Dodge assesses actual imminent projectile paths and rejects unneeded rolls',()=>{
 const {b,u,t,st}=setup(['rogue','ranged']);const point={x:200,y:240};
 assert.equal(evaluateDodgeWindow(b,u,t,st,point).accepted,false);
 b.projectiles.push({owner:1,x:175,y:200,vx:1,vy:0,speed:240,remaining:200,damage:20,radius:3});
 assert.equal(evaluateDodgeWindow(b,u,t,st,point).accepted,true);
 b.projectiles[0].y=240;assert.equal(evaluateDodgeWindow(b,u,t,st,point).accepted,false);
});
test('window mode preserves deterministic combat and telemetry is optional',()=>{
 const run=telemetry=>{const {b,u}=setup();u.chassis.passives=['dash'];u.chassis.mods.dash=1;b.mobilityTimingExperiment={key:'dash',id:u.id,mode:'window'};if(telemetry)b.moduleTelemetry={};
  for(let i=0;i<120;i++)if(tick(b,STEP)!==null)break;
  return b.units.map(v=>[v.id,v.hp,v.x,v.y,v.cd,v.mobilityCd]);};
 assert.deepEqual(run(true),run(false));
});
