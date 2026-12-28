import {loaded} from './extraction-fixtures.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorld,join,advance} from '../server/extraction-world.js';
import {command} from '../server/extraction-party.js';
import {perceivedOpponents} from '../src/engine/exploration.js';
import {prepareLeash} from '../server/extraction-leash.js';
import {W} from '../src/expedition/world.js';

function setup(stance='Normal'){
 const r=createWorld(128),goal=r.world.sites[0].id;
 const opts={goal,types:['bruiser']};
 const p=join(r,'one',{...opts,stance,hostility:'Hostile'});
 const b=join(r,'two',{...opts,hostility:'Passive'});
 const [u]=p.team,[v]=b.team;
 const home={x:u.x,y:u.y};
 r.lastSecond=0;
 // Isolate combat pursuit from the new idle objective policy.
 p.autoAt=b.autoAt=Infinity;
 function place(d){
  v.x=home.x;v.y=home.y+d;
  command(b,{action:'Hold'});
 }
 return {r,p,u,v,place,home,goal,run(n){for(let i=0;i<n;i++)advance(r,0);}};
}
for(const [mode,radius] of [['Defensive',90],['Normal',216],['Aggressive',360]]){
 test(mode+' breaks pursuit and returns even when the enemy remains in personal range',()=>{
  const {u,v,home,place,run}=setup(mode);
  place(radius-5);run(20);
  assert.equal(u.focus,v.id);
  assert.ok(u.y>home.y+6);
  place(radius+5);
  assert.ok(v.y-u.y<radius);
  run(100);
  assert.equal(u.focus,null);
  assert.ok(Math.abs(u.y-home.y)<=21);
  run(60);
  assert.equal(u.focus,null);
  place(radius-5);run(2);
  assert.equal(u.focus,v.id);
 });
}
test('return waypoints preserve the rally queue and forced orders release pursuit',()=>{
 const {p,u,v,goal,place,run}=setup();
 command(p,{action:'Rally',goal:goal+3*W});
 command(p,{action:'Queue',goal});
 const saved=p.state.exploration.goals[u.id];
 place(190);run(30);assert.equal(u.focus,v.id);
 place(270);run(3);
 assert.ok(u.pursuit.returning);
 assert.equal(p.state.exploration.goals[u.id],saved);
 assert.equal(p.queue[0].goal,goal);
 loaded(p);command(p,{action:'Extract'});run(1);
 assert.equal(u.pursuit,undefined);assert.equal(u.focus,null);
});
test('retaliation beyond the normal radius only permits the attacker, never bypassing passive',()=>{
 const {r,p,u,v,place}=setup('Defensive');
 place(180);
 prepareLeash(p,{});
 u.awarenessDistance=720;u.guardUntil=2;
 assert.deepEqual(perceivedOpponents(r.state,u),[]);
 u.lastAttacker=v.id;
 assert.ok(perceivedOpponents(r.state,u).includes(v));
 command(p,{action:'Default',value:'Passive'});
 assert.deepEqual(perceivedOpponents(r.state,u),[]);
});
test('an interrupted march resumes its original route once the enemy leaves',()=>{
 const {p,u,goal,place,run,home}=setup();
 command(p,{action:'Rally',goal:goal+3*W});
 place(190);run(30);
 place(1100);run(150);
 assert.equal(u.focus,null);
 assert.ok(!u.pursuit.returning);
 assert.ok(u.y>home.y+120);
 assert.equal(p.order.goal,goal+3*W);
});

