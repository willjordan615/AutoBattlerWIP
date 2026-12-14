import test from 'node:test';
import assert from 'node:assert/strict';
import {createMatch,beginCombat,completeCombat,catalog} from '../src/headless.js';
import {tick,STEP,makeChassis} from '../src/simulation.js';
import {roundTeamLedger,activityText} from '../src/round-ledger.js';
import {previewDraftAssignment} from '../src/draft-assignment-preview.js';
test('round ledger counts actual capped damage, defeat credit and healing without changing outcome',()=>{
 const match=createMatch(['bruiser','rogue','ranged','bruiser'],123);
 match.phase='combat';const b=beginCombat(match,{roundLedger:true}),a=b.units[0],v=b.units[1];
 b.units=[a,v];a.x=200;a.y=220;v.x=245;v.y=220;a.cd=0;v.cd=1e4;v.hp=v.maxHp=1;
 a.chassis.passives.push('regen');a.chassis.modules.push({key:'regen',kind:'passive'});a.hp-=10;
 for(let i=0;i<60&&v.hp>0;i++)tick(b,STEP);
 assert.equal(v.hp,0);assert.equal(a.combatStats.defeats,1);
 const r=completeCombat(match,b);const t=roundTeamLedger(r,0),loser=roundTeamLedger(r,1);
 assert.equal(t.defeats,1);assert.equal(loser.deaths,1);assert.equal(t.survived,1);
 assert.ok(t.healing>0);assert.equal(t.fighters[0].moduleActivity.regen.actualHealing,t.healing);
 assert.ok(loser.fighters[0].survivalSeconds>0);
 assert.ok(activityText(t.fighters[0].moduleActivity)[0].includes('HP restored'));
});
test('solo Coordinated preview flags condition without simulating or mutating the squad',()=>{
 const player={hp:100,squad:[makeChassis('bruiser')]},card=catalog.find(c=>c.key==='coordinated');
 const original=structuredClone(player),p=previewDraftAssignment(player,card);
 assert.ok(p.condition.includes('inactive'));assert.equal(p.statsAfter.hp,p.statsBefore.hp);
 assert.deepEqual(player,original);
 player.squad.push(makeChassis('rogue'));const duo=previewDraftAssignment(player,card);
 assert.equal(duo.condition,null);assert.ok(duo.statsAfter.hp>duo.statsBefore.hp);
});
test('opt-in activity counters preserve seeded combat outcomes',()=>{
 const m1=createMatch(undefined,4321),m2=createMatch(undefined,4321);m1.phase=m2.phase='combat';
 const a=beginCombat(m1),b=beginCombat(m2,{roundLedger:true});
 for(let i=0;i<900;i++){const x=tick(a,STEP),y=tick(b,STEP);assert.deepEqual(x,y);if(x!==null)break;}
 assert.deepEqual(a.units.map(u=>[u.id,u.hp,u.x,u.y]),b.units.map(u=>[u.id,u.hp,u.x,u.y]));
 assert.deepEqual(completeCombat(m1,a).ranking,completeCombat(m2,b).ranking);
});
