import {loaded} from './extraction-fixtures.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorld,join,advance} from '../server/extraction-world.js';
import {command,resolveParty} from '../server/extraction-party.js';
import {idleChoice,marchPace} from '../server/extraction-autonomy.js';
import {wanderingPlan,undeadBudget,patrols,wave} from '../server/extraction-pressure.js';
import {findLargePatrol,classifySpawn} from '../server/extraction-spawning.js';
import {generateWorld,open,W} from '../src/expedition/world.js';
import {storyArtwork} from '../src/expedition/story-art.js';
import {deploy,landscape} from '../src/expedition/travel.js';
import {rotation} from '../src/expedition/archetypes.js';
import {STEP,rng} from '../src/simulation.js';

test('settlements add connected low-value cottages and roadside scenes without adding Crown sites',()=>{
 for(const geography of rotation)for(let seed=0;seed<5;seed++){
  const w=generateWorld(seed,geography),secondaries=w.rooms.filter(r=>r.secondary),art=storyArtwork(w);
  assert.ok(secondaries.length>=38&&secondaries.length<=46);
  assert.equal(w.rooms.filter(r=>!r.secondary).length,9);
  assert.equal(w.stashes.length,8);
  assert.ok(secondaries.every(r=>w.blocked.has(r.plan.lot)&&r.plan.doors.every(d=>open(w,d.id))));
  assert.ok(art.trails.length>=70&&art.trails.length<=96);
  assert.ok(art.trails.every(t=>open(w,t.id)&&!w.roads.some(r=>r.ids.includes(t.id))));
  assert.deepEqual(art,storyArtwork(generateWorld(seed,geography)));
 }
 const r=createWorld(93);
 assert.equal(r.stock.cycle.length,9);
 for(const s of r.world.rooms.filter(s=>s.secondary)){
  const c=r.stock.caches.get(s.id);
  assert.equal(c.side.length,s.settlement?2:1);
  assert.ok([c,...c.side].every(a=>a.items.every(i=>i.kind!=='treasure')));
  if(!s.settlement)assert.ok([c,...c.side].every(a=>a.items.every(i=>i.kind==='relic'&&i.value<=8)));
 }
});

test('idle party moves with no input, explicit hold overrides indefinitely and manual rally supersedes autonomy',()=>{
 const r=createWorld(123,0),p=join(r,'a',{goal:r.world.sites[0].id,types:['bruiser','rogue','ranged']});
 const start={...p.team[0]};
 for(let i=1;i<=30*10;i++)advance(r,i*STEP,STEP);
 assert.ok(Math.hypot(p.team[0].x-start.x,p.team[0].y-start.y)>100);
 command(p,{action:'Hold'});
 const goal=p.state.exploration.goals[p.team[0].id];
 r.state.time+=10;resolveParty(p,[]);
 assert.equal(p.directive,'Hold');assert.equal(p.order,null);
 assert.deepEqual(p.state.exploration.goals[p.team[0].id],goal);
 const next=r.world.sites[1].id;
 command(p,{action:'Rally',goal:next,...deploy(next),request:44});
 r.state.time+=10;resolveParty(p,[]);
 assert.equal(p.order.goal,next);assert.equal(p.order.direct,true);assert.equal(p.rallyReceipt,44);
 loaded(p);command(p,{action:'Extract'});r.state.time+=10;resolveParty(p,[]);
 assert.equal(p.directive,'Extract');assert.equal(p.order.extract,true);
});

test('idle local search does not target hidden cache; threat stance and march pace use living local evidence',()=>{
 const r=createWorld(92),p=join(r,'a',{goal:r.world.sites[0].id,types:['bruiser']});
 const hidden=r.world.stashes.find(s=>s.kind==='hidden'),u=p.team[0];
 assert.notEqual(idleChoice(p)?.site?.id,hidden.id);
 const goal=r.world.sites[1].id;command(p,{action:'Rally',goal});
 assert.equal(marchPace(p),1.25);
 u.attack={targetId:0};assert.equal(marchPace(p),1);u.attack=null;
 p.stance='Defensive';assert.equal(idleChoice(p,[{id:900,hp:10}]).kind,'avoid');
 p.stance='Aggressive';assert.notEqual(idleChoice(p,[{id:900,hp:10}])?.kind,'avoid');
});

test('quiet windows have small roamers, dense patrol can reach 20 without exceeding shared cap or visible spawn',()=>{
 assert.equal(wave(1,2),null);
 assert.equal(wanderingPlan(1,2,1,1,36,0).size,2);
 let large;
 for(let seed=0;seed<20;seed++)if((large=wanderingPlan(1,160,seed,0,36,0)).large)break;
 assert.equal(large.size,20);assert.ok(large.cap<=undeadBudget);
 const w=generateWorld(1),r=createWorld(1),anchor={...deploy(15*W+10),hp:100};
 // Unobstructed fixture isolates the formation's placement safety.
 const run={world:{...w,water:new Set(),blocked:new Set()},arena:{bounds:{left:0,top:0,right:21600,bottom:28800},obstacles:[],terrain:[]},roomLots:new Map(),roomVisited:new Map(),clock:160,random:rng(123)};
 const points=findLargePatrol(run,anchor,20,[anchor],[],[]);
 assert.equal(points.length,20);
 assert.ok(points.every((p,i)=>classifySpawn(run,p,[anchor],points.filter((_,j)=>j!==i))?.tier===0));
 const p=join(r,'a',{goal:r.world.sites[0].id,types:['bruiser']});
 r.clock=2;patrols(r);
 assert.ok(r.state.units.filter(u=>u.owner===1).length>0);
 assert.ok(r.state.units.filter(u=>u.owner===1).length<=undeadBudget);
});
