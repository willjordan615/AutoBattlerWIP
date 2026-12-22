import test from 'node:test';
import assert from 'node:assert/strict';
import {deploy,landscape} from '../src/expedition/travel.js';
import {generateWorld,W} from '../src/expedition/world.js';
import {sightRadius} from '../src/expedition/cover.js';
import {encounter,stepBattle,assignPoint} from '../src/expedition/undead.js';
import {makeChassis} from '../src/simulation.js';

const storage=(...types)=>({getItem:()=>JSON.stringify(types.map(makeChassis))});
function setup(x,y,obstacles=[]){
 const s=deploy(400),arena={bounds:{right:14400,bottom:19200},obstacles,terrain:[]};
 const battle=encounter(arena,s,617);
 battle.nextGroup=Infinity;
 const u=battle.live.spawnAt({x:s.x+x,y:s.y+y,type:'bruiser'});
 return {s,u,battle,tick:()=>stepBattle(battle)};
}
test('nearest living fighter requires individual line of sight',()=>{
 const at=deploy(400);
 const hidden=setup(-64,210,[{x:at.x-74,y:at.y+90,w:20,h:20}]);
 hidden.tick();assert.equal(hidden.u.focus,hidden.battle.team[1].id);
 const {battle,u,tick}=setup(-64,210);
 tick();assert.equal(u.focus,battle.team[0].id);
 battle.team[0].hp=0;tick();assert.equal(u.focus,battle.team[1].id);
});
test('patrol only engages in range and drops distant targets',()=>{
 const {u,tick,s}=setup(0,sightRadius+20);
 tick();assert.equal(u.focus,null);
 u.y=s.y+600;tick();assert.notEqual(u.focus,null);
 u.y=s.y+900;tick();assert.equal(u.focus,null);
});
test('losing sight during windup prevents damage through a wall',()=>{
 const {u,s,tick,battle}=setup(-64,44);
 for(let i=0;i<30&&!u.attack;i++)tick();assert.equal(u.attack.phase,'windup');
 battle.arena.obstacles.push({x:s.x-500,y:s.y+22,w:1000,h:4});
 for(let i=0;i<40;i++)tick();
 assert.equal(u.attack,null);assert.equal(u.focus,null);
 for(const f of battle.team)assert.equal(f.hp,f.maxHp);
});
test('live menu combat resolves melee and resumes exploration',()=>{
 const {u,tick,battle}=setup(-64,44);
 assignPoint(battle,401);
 for(let i=0;i<300;i++)tick();
 assert.equal(battle.state.tick,300);
 assert.equal(battle.live.battle,battle.state);
 assert.equal(battle.team[0],battle.state.units[0]);
 assert(u.combatStats.damage>0);
 assert.equal(u.hp,0);assert(!battle.engaged);assert.equal(battle.live.kills,1);
 assert(battle.team.every(f=>f.x>deploy(400).x+100));
});
test('saved solo archer uses engine projectiles in wheat',()=>{
 const w=generateWorld(617),s=deploy(w.fields[2].id),b=encounter(landscape(w),s,617,storage('ranged'));
 b.nextGroup=Infinity;
 assert.equal(b.team.length,1);
 const u=b.live.spawnAt({...s,x:s.x+120,type:'bruiser'});
 let projectile=false;
 for(let i=0;i<150;i++){
  stepBattle(b);
  projectile ||= b.state.projectiles.some(p=>p.source===b.team[0]);
 }
 assert(projectile);assert(b.team[0].combatStats.hits>0);
 assert.equal(u.hp,0);assert.equal(b.live.kills,1);
});
test('duplicate chassis retain separate goals while seeded groups roam and replenish',()=>{
 const w=generateWorld(617),b=encounter(landscape(w),deploy(w.sites[0].id),617,storage('rogue','rogue'));
 assignPoint(b,w.sites.at(-1).id);
 assert.deepEqual(b.team.map(u=>u.type),['rogue','rogue']);
 assert.notDeepEqual(...Object.values(b.state.exploration.goals));
 stepBattle(b);
 const pack=b.state.units.filter(u=>u.owner===1);
 // The two surviving fighters receive 75% of the original 4–6 pack.
 assert(pack.length>=3&&pack.length<=5);
 const starts=pack.map(u=>u.x);
 stepBattle(b);assert(pack.some((u,i)=>u.x!==starts[i]));
 b.nextGroup=b.state.time;stepBattle(b);
 assert(b.state.units.length>pack.length+2);
});
test('march keeps mixed speeds together and releases dead teammates',()=>{
 const b=encounter({bounds:{right:14400,bottom:19200},obstacles:[],terrain:[]},deploy(400),617);
 b.nextGroup=Infinity;
 assignPoint(b,410);
 const start=b.team.map(u=>u.x);
 for(let i=0;i<600;i++)stepBattle(b);
 const advances=b.team.map((u,i)=>u.x-start[i]);
 assert(Math.min(...advances)>600);
 assert(Math.max(...advances)-Math.min(...advances)<100);
 const rogue=b.team.find(u=>u.type==='rogue'),x=rogue.x;
 for(const u of b.team)if(u!==rogue)u.hp=0;
 for(let i=0;i<60;i++)stepBattle(b);
 assert(rogue.x-x>130);
 assignPoint(b,null);
 const held=rogue.x;
 for(let i=0;i<30;i++)stepBattle(b);
 assert.equal(rogue.x,held);
});
test('injured squad can evaluate cover under pressure on the full wheat map',()=>{
 const world=generateWorld(617),p=deploy(world.fields[0].id);
 const b=encounter(landscape(world),p,617);
 b.nextGroup=Infinity;
 b.team[1].hp=15;
 for(let i=0;i<12;i++){
  const u=b.live.spawnAt({x:p.x+(i%4-1.5)*40,y:p.y-95+Math.floor(i/4)*40,type:i%3?'rogue':'ranged'});
  u.focus=b.team[1].id;
 }
 for(let i=0;i<15;i++)stepBattle(b);
 assert.equal(b.state.tick,15);
 assert(b.engaged);
});

import {chooseTerrainGoal} from '../src/engine/terrain-tactics.js';
import {stats} from '../src/simulation.js';
function retreatFixture(offset){
 const {s,battle,u:enemy}=setup(-62,0);
 const [ally,hero,other]=battle.team;
 hero.hp=15;hero.cd=1;enemy.focus=hero.id;enemy.chassis.mods.damage=1;
 ally.x=s.x+46;other.x=s.x+37;other.hp=other.maxHp*.85;
 battle.arena.obstacles.push({x:s.x-32,y:s.y+offset,w:18,h:24});
 const choose=()=>chooseTerrainGoal(battle.state,hero,enemy,stats(hero),[enemy]);
 return {choose,hero,ally,other,enemy};
}
test('injured fighter chooses a healthy screen before nearby cover',()=>{
 const {choose,hero,ally,other}=retreatFixture(23);
 const goal=choose();
 assert.equal(goal?.kind,'regroup');
 assert(goal.point.x>ally.x);
 assert.equal(goal.point.x,ally.x+15+14+10);
 ally.hp=1;assert.equal(choose()?.kind,'regroup');
 assert.equal(goal.path.length,1);
 ally.hp=other.hp=1;
 assert.equal(choose()?.kind,'cover');
});
test('distant cover does not pull wounded fighters away from combat',()=>{
 const {choose,ally,other}=retreatFixture(200);
 ally.hp=other.hp=1;
 assert.equal(choose(),null);
});

test('a full party walks through a cottage door and back out',()=>{
 const w=generateWorld(617),room=w.cottages[0];
 const b=encounter(landscape(w),deploy(room.id),617,storage('rogue','rogue','rogue'));
 b.nextGroup=Infinity;
 assert.equal(b.team.length,3);
 for(const id of [room.id-W,room.id]){
  assignPoint(b,id);
  const arrived=()=>b.team.every(u=>Math.hypot(u.x-b.state.exploration.goals[u.id].x,u.y-b.state.exploration.goals[u.id].y)<45);
  for(let i=0;i<600&&!arrived();i++)stepBattle(b);
  assert(arrived());
 }
});
