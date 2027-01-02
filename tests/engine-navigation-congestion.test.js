import test from 'node:test';
import assert from 'node:assert/strict';
import {ARENAS,spawn,makeChassis,stats,STEP,distance,resolveCollision} from '../src/simulation.js';
import {moveTowardGoal} from '../src/engine/goal-navigation.js?v=engine-360-r16';
import {recordMotion} from '../src/engine/motion-history.js?v=engine-360-r16';
import {navigationPath} from '../src/engine/navigation.js?v=navmesh1';
function crossing(gap,opposing){
 const arena={obstacles:[{x:315,y:20,w:90,h:240-gap/2},{x:315,y:260+gap/2,w:90,h:240-gap/2}],terrain:[],navigationMode:'exact'};
 const starts=opposing?[{x:230,y:260},{x:490,y:260},{x:175,y:260}]:[{x:210,y:230},{x:170,y:260},{x:210,y:290}];
 const goals=opposing?[{x:500,y:235},{x:220,y:260},{x:540,y:290}]:[{x:510,y:210},{x:500,y:260},{x:510,y:310}];
 const b=spawn([{name:'Party',hp:100,squad:['bruiser','rogue','ranged'].map(makeChassis)}],ARENAS[0],8127);
 b.arena=arena;b.units.forEach((u,i)=>Object.assign(u,starts[i]));
 for(const u of b.units)assert.ok(navigationPath(u,goals[u.id],arena,stats(u).radius+3));
 for(let i=0;i<900;i++){
  b.time+=STEP;b.tick++;
  for(const u of b.units){u.stateTime=b.time;moveTowardGoal(b,u,goals[u.id],stats(u).speed,STEP);}
  resolveCollision(b);for(const u of b.units)recordMotion(b,u);
  if(b.units.every(u=>distance(u,goals[u.id])<=3))break;
 }
 return {gap,opposing,seconds:b.time,arrived:b.units.filter(u=>distance(u,goals[u.id])<=3).length};
}
test('allied yielding and waypoint skips resolve narrow exact corridors in both directions',()=>{
 for(const gap of [40,46,54,68])for(const opposing of [false,true]){
  const result=crossing(gap,opposing);
  assert.equal(result.arrived,3,JSON.stringify(result));
  assert.ok(result.seconds<15,JSON.stringify(result));
 }
});

test('escape routing stops at the selected reachable corner and preserves ties',async()=>{
 const {reachableCorner}=await import('../src/engine/navigation.js?v=navmesh1');
 const target={x:10,y:0},u={x:0,y:0};
 const corners=[{x:3,y:1},{x:3,y:-1},{x:2,y:0},{x:60,y:0}];
 for(const navAlternate of [0,1,2,3])for(let mask=0;mask<16;mask++){
  u.navAlternate=navAlternate;
  const available=p=>mask&(1<<corners.indexOf(p));
  const ranked=[corners[2],corners[0],corners[1],corners[3]];
  const eligible=ranked.filter(available);
  const expected=eligible[navAlternate%2]??eligible[0];
  const visited=[];
  const result=reachableCorner(u,target,corners,p=>{
   visited.push(p);
   return available(p)?[p]:null;
  });
  assert.equal(result?.p,expected);
  assert.equal(result?.route[0],expected);
  const needed=eligible[navAlternate%2];
  assert.deepEqual(visited,needed?ranked.slice(0,ranked.indexOf(needed)+1):ranked);
 }
});
