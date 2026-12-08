import test from 'node:test';
import assert from 'node:assert/strict';
import {STEP,makeChassis} from '../src/simulation.js?v=engine-360-r16';
import {createMenuShowcase,menuQuiet} from '../src/browser/menu-showcase.js';
import {createMenuEncounter} from '../src/browser/menu-encounter.js';
const hero=(id,x,y=200)=>({id,owner:0,type:'rogue',chassis:makeChassis('rogue'),x,y,hp:95,maxHp:95});
const handPoint=(u,side)=>({x:u.x+23*side,y:u.y-30});
const available={victory:['pump','bow'],group:['highfive','syncDance'],entrance:['hello'],taunt:['beckon'],idle:['adjust']};
test('menu showcase rotates only equipped animations including synchronized pairs',()=>{
 const b={time:0,units:[hero(0,337),hero(1,383)],projectiles:[],zones:[],arena:{obstacles:[]}};
 const s=createMenuShowcase({emotesFor:(_,group)=>available[group]||[],handPoint,firstBreak:0,interval:.05});
 let groupPose=false;
 for(let i=0;i<1800;i++){
  b.time+=STEP;s.update(b);const p=s.pose(b);
  assert.ok(p.units.every(u=>!u.visualEmote||Object.values(available).flat().includes(u.visualEmote.id)));
  if(p.units.every(u=>u.visualEmote?.id==='highfive'))groupPose=true;
 }
 assert.ok(groupPose,'high five has a simultaneous visible pose');
 for(const id of Object.values(available).flat())assert.ok(s.seen.includes(id),'rotated '+id);
});
test('showcase never runs over enemies, projectiles or hostile zones, and respects empty loadouts',()=>{
 const b={time:5,units:[hero(0,337),{...hero(100,383),owner:1}],projectiles:[],zones:[],arena:{obstacles:[]}};
 const s=createMenuShowcase({emotesFor:()=>[],handPoint,firstBreak:0});
 assert.equal(menuQuiet(b),false);s.update(b);assert.equal(s.started,0);
 b.units.pop();b.projectiles.push({owner:1});assert.equal(menuQuiet(b),false);s.update(b);assert.equal(s.started,0);
 b.projectiles=[];b.zones.push({owner:1,until:7});assert.equal(menuQuiet(b),false);s.update(b);assert.equal(s.started,0);
 b.time=8;assert.equal(menuQuiet(b),true);s.update(b);assert.equal(s.started,0);
 assert.equal(s.holdSpawns(b.time),false);
});
test('endless menu clears a wave, celebrates, then resumes fighting',()=>{
 const e=createMenuEncounter(['bruiser','rogue','ranged'].map(makeChassis),2026);
 const s=createMenuShowcase({emotesFor:(_,g)=>available[g]||[],handPoint,firstBreak:6,interval:8});
 let resumed=false;
 for(let i=0;i<2400;i++){
  e.step({holdSpawns:s.holdSpawns(e.battle.time)});s.update(e.battle);
  if(s.active)assert.ok(menuQuiet(e.battle),'no active enemies during a showcase clip');
  if(s.started&&e.battle.units.some(u=>u.owner===1))resumed=true;
 }
 assert.ok(s.started>1);assert.ok(resumed);assert.ok(s.seen.includes('highfive')||s.seen.includes('syncDance'));
});

test('quiet break waits for the last released attack to recover',()=>{
 const u=hero(0,337);u.attack={phase:'recovery',elapsed:0};
 const b={time:1,units:[u],projectiles:[],zones:[],arena:{obstacles:[]}};
 const s=createMenuShowcase({emotesFor:(_,g)=>available[g]||[],handPoint,firstBreak:0});
 s.update(b);assert.equal(s.started,0);assert.equal(u.attack.phase,'recovery');
 u.attack=null;s.update(b);assert.equal(s.started,1);
});
