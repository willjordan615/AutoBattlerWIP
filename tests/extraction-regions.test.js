import test from 'node:test';
import assert from 'node:assert/strict';
import {regionPlanner} from '../scripts/capacity/regions.js';
import {advance,createWorld,join} from '../server/extraction-world.js';
import {captureWorld} from '../server/extraction-checkpoint.js';
import {extractionRate} from '../server/extraction-rate.js';

const unit=(id,x,owner=id+1)=>({id,owner,hp:10,x,y:0});
const state=(...units)=>({units,time:0,projectiles:[],zones:[]});

test('regions merge transitively before contact and separate after sustained distance',()=>{
 const plan=regionPlanner(),s=state(unit(1,0),unit(2,2000),unit(3,4000));
 assert.equal(plan(s).length,3);
 s.units[1].x=1000;s.units[2].x=2000;
 assert.deepEqual(plan(s).map(g=>g.actors),[[1,2,3]]);
 s.units.reverse();s.units[0].x=4000;s.time=.9;
 assert.equal(plan(s).length,1);
 s.time=1.1;
 assert.deepEqual(plan(s).map(g=>g.actors),[[1,2],[3]]);
});

test('squads stay intact, unrelated undead remain independent, dead actors drop out',()=>{
 const s=state(unit(8,0,2),unit(5,5000,2),unit(3,9000,1),unit(4,11000,1),{...unit(9,10000),hp:0});
 const plan=regionPlanner();
 assert.deepEqual(plan(s).map(g=>g.actors),[[3],[4],[5,8]]);
 s.units.reverse();
 assert.deepEqual(plan(s).map(g=>g.actors),[[3],[4],[5,8]]);
});

test('remote combat dependencies and hazards bridge otherwise separate groups',()=>{
 const a=unit(1,0),b=unit(2,5000),s=state(a,b),plan=regionPlanner();
 for(const link of [{focus:2},{attack:{targetId:2}},{cast:{enemyId:2}},{hookPull:{sourceId:2}},{summonedBy:2}]){
  s.units[0]={...a,...link};
  assert.equal(plan(s).length,1);
 }
 s.units[0]=a;
 s.projectiles.push({x:2000,y:0,remaining:2200,radius:2,source:a});
 assert.equal(plan(s).length,1);
 s.projectiles=[];
 s.zones.push({source:a,x:4960,y:0,radius:100});
 assert.equal(plan(s).length,1);
 s.zones=[];
 assert.equal(plan(s).length,2);
});

test('20 squads can occupy one region, and split across five areas without losing any member',()=>{
 const plan=regionPlanner(),s=state(...Array.from({length:60},(_,i)=>unit(i,0,2+Math.floor(i/3))));
 assert.equal(plan(s)[0].owners.length,20);
 for(const u of s.units)u.x=Math.floor(u.id/12)*3000;
 s.time=2;
 const groups=plan(s);
 assert.deepEqual(groups.map(g=>g.owners.length),[4,4,4,4,4]);
 assert.deepEqual(groups.flatMap(g=>g.actors),s.units.map(u=>u.id));
});

test('shadow observation preserves checkpoint bytes including random state every tick',()=>{
 const world=createWorld(128),plan=regionPlanner(),rate=extractionRate();
 const posts=world.world.sites.filter(s=>s.kind==='start');
 for(let i=0;i<4;i++)join(world,String(i),{goal:posts[i].id});
 const capture=()=>captureWorld(world,rate,'same');
 for(let i=0;i<10;i++){
  const before=capture();
  plan(world.state);
  assert.deepEqual(capture(),before);
  advance(world,(i+1)/10,.1);
 }
});
