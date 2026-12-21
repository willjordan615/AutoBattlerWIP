import test from 'node:test';
import assert from 'node:assert/strict';
import {deploy,landscape,scale} from '../src/expedition/travel.js';
import {generateWorld} from '../src/expedition/world.js';
import {sentries,sightRadius} from '../src/expedition/cover.js';
import {encounter,stepUndead} from '../src/expedition/undead.js';

function setup(x,y){
 const s=deploy(400),u={x:s.x+x,y:s.y+y};
 const arena={bounds:{right:14400,bottom:19200},obstacles:[],terrain:[]};
 const battle=encounter(arena,s,[u]);
 return {s,u,arena,battle,tick:()=>stepUndead(battle,s)};
}
test('only the nearest individually visible living fighter is pursued',()=>{
 const {u,s,arena,tick,battle}=setup(-120,210);
 arena.obstacles.push({x:s.x-140,y:s.y+90,w:40,h:20});
 tick();assert.equal(u.focus,2);
 arena.obstacles.length=0;tick();assert.equal(u.focus,0);
 battle.team[0].hp=0;tick();assert.equal(u.focus,2);
});
test('aggro boundary and immediate range loss',()=>{
 const {s,u,tick}=setup(-6*scale,3*scale+sightRadius+1);
 const before=u.y;assert(!tick());assert.equal(u.y,before);
 s.y++;assert(tick());assert(u.y<before);
 s.y-=100;const after=u.y;assert(!tick());assert.equal(u.y,after);assert.equal(u.focus,null);
});
test('losing sight mid-windup cancels damage through a wall',()=>{
 const {u,s,arena,tick,battle}=setup(-120,110);
 tick();assert.equal(u.attack.phase,'windup');
 arena.obstacles.push({x:s.x-500,y:s.y+85,w:1000,h:4});
 for(let i=0;i<40;i++)tick();
 assert.equal(u.attack,null);assert.equal(u.focus,null);
 for(const f of battle.team)assert.equal(f.hp,f.maxHp);
});
test('Westwatch field encounter pursues, hits on cooldown and drops defeated target',()=>{
 const w=generateWorld(617),s=deploy(w.fields[2].id),battle=encounter(landscape(w),s,sentries(w));
 const tick=()=>stepUndead(battle,s);
 assert(tick());
 const guard=battle.guards.find(u=>u.focus!=null),victim=battle.team[guard.focus];
 assert(guard.walking);
 for(let i=0;i<95;i++)tick();
 assert(victim.hp<victim.maxHp&&victim.hp>0);
 for(let i=0;i<700;i++)tick();
 assert.equal(victim.hp,0);assert.notEqual(guard.focus,victim.id);
});
