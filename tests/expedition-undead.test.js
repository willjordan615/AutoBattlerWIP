import test from 'node:test';
import assert from 'node:assert/strict';
import {deploy,landscape,scale} from '../src/expedition/travel.js';
import {generateWorld} from '../src/expedition/world.js';
import {sentries,sightRadius} from '../src/expedition/cover.js';
import {encounter,stepBattle} from '../src/expedition/undead.js';

function setup(x,y,obstacles=[]){
 const s=deploy(400),arena={bounds:{right:14400,bottom:19200},obstacles,terrain:[]};
 const battle=encounter(arena,s,[{x:s.x+x,y:s.y+y}]);
 return {s,u:battle.guards[0],battle,tick:()=>stepBattle(battle,s)};
}
test('nearest living fighter requires individual line of sight',()=>{
 const at=deploy(400);
 const hidden=setup(-120,210,[{x:at.x-140,y:at.y+90,w:40,h:20}]);
 hidden.tick();assert.equal(hidden.u.focus,hidden.s.fighters.rogue.id);
 const {s,u,tick}=setup(-120,210);
 tick();assert.equal(u.focus,s.fighters.ranged.id);
 s.fighters.ranged.hp=0;tick();assert.equal(u.focus,s.fighters.rogue.id);
});
test('aggro boundary and immediate range loss',()=>{
 const {u,tick}=setup(-6*scale,3*scale+sightRadius+1);
 const before=u.y;tick();assert.equal(u.y,before);assert.equal(u.focus,null);
 u.y--;tick();assert(u.y<before-1);
 u.y+=100;const after=u.y;tick();assert.equal(u.y,after);assert.equal(u.focus,null);
});
test('losing sight mid-windup cancels damage through a wall',()=>{
 const {u,s,tick,battle}=setup(-120,110);
 for(let i=0;i<6;i++)tick();
 assert.equal(u.attack.phase,'windup');
 battle.arena.obstacles.push({x:s.x-500,y:s.y+85,w:1000,h:4});
 battle.sector=null;
 for(let i=0;i<40;i++)tick();
 assert.equal(u.attack,null);assert.equal(u.focus,null);
 for(const f of battle.team)assert.equal(f.hp,f.maxHp);
});
test('Dungeon Lab combat resolves melee for both teams and regroups',()=>{
 const {s,u,tick,battle}=setup(0,-121);
 for(let i=0;i<300;i++)tick();
 assert.equal(battle.state.tick,300);
 assert.equal(battle.run.battle,battle.state);
 assert.equal(s.fighters.bruiser,battle.state.units[0]);
 assert(u.combatStats.damage>0&&s.fighters.bruiser.combatStats.damage>0);
 assert(s.fighters.bruiser.combatStats.followthrough>0);
 assert.equal(u.hp,0);assert(!battle.engaged);assert(battle.lag<=3);
});
test('Wheat Field 3 uses engine projectiles and reports an elimination',()=>{
 const w=generateWorld(617),s=deploy(w.fields[2].id),battle=encounter(landscape(w),s,sentries(w));
 let projectile=false;
 for(let i=0;i<150;i++){
  stepBattle(battle,s);
  projectile ||= battle.state.projectiles.some(p=>p.source===s.fighters.ranged);
 }
 assert(projectile);assert(s.fighters.ranged.combatStats.hits>0);
 assert(battle.guards.some(g=>g.reported&&g.hp===0));
 assert(!battle.engaged);
});
