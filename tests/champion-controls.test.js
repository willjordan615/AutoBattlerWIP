import test from 'node:test';
import assert from 'node:assert/strict';
import {makeChassis,squadStatMultiplier,stats} from '../src/engine/stats.js';
import {catalog} from '../src/headless.js';
import {previewDraftAssignment} from '../src/draft-assignment-preview.js';
import {nextFighter} from '../src/expedition/follow.js';
import {createWorld,join} from '../server/extraction-world.js';
import {command,resolveParty} from '../server/extraction-party.js';

const squad=n=>Array.from({length:n},()=>makeChassis('bruiser'));
test('the recruit preview reduces base HP and damage on every member, including the new fighter',()=>{
 const recruit=catalog.find(c=>c.key==='bruiser');
 const base=previewDraftAssignment({hp:100,squad:squad(1)},recruit).squadStatsBefore[0];
 for(let size=2;size<=12;size++){
  const player={hp:100,squad:squad(size-1),stableDraft:true};
  const copy=structuredClone(player);
  const preview=previewDraftAssignment(player,recruit);
  const expected=[0,1,.85,.7,.55][size]??2.2/size;
  assert.equal(preview.squadStatsAfter.length,size);
  assert.ok(squadStatMultiplier(size)<squadStatMultiplier(size-1));
  for(const u of preview.squadStatsAfter){
   assert.ok(Math.abs(u.hp-base.hp*expected)<1e-8);
   assert.ok(Math.abs(u.damage-base.damage*expected)<1e-8);
  }
  assert.deepEqual(player,copy);
 }
});
test('larger Extraction teams can focus, regroup, hold and independently bank cargo at the gate',()=>{
 const r=createWorld(128),n=8;
 const p=join(r,'a',{goal:r.world.sites.find(s=>s.kind==='start').id},null,{squad:squad(n)});
 const last=p.team.at(-1),goals=()=>p.state.exploration.goals;
 const preview=previewDraftAssignment({hp:100,squad:squad(n-1),stableDraft:true},catalog.find(c=>c.key==='bruiser'));
 for(const [i,u] of p.team.entries()){
  assert.equal(u.maxHp,preview.statsAfter.hp);
  assert.equal(stats(u).damage,preview.statsAfter.damage);
  assert.equal(nextFighter(p.team,u.id),p.team[(i+1)%n]);
 }
 command(p,{action:'Regroup',leader:last.id});
 assert.equal(p.directive,'Regroup');
 assert.equal(p.order.point?.id,last.id);
 command(p,{action:'Hold'});
 for(const u of p.team)assert.deepEqual(goals()[u.id],{x:u.x,y:u.y});
 command(p,{action:'Stance',value:'Aggressive'});
 assert.equal(p.stance,'Aggressive');
 p.bag.items.push({name:'Coin',kind:'relic',value:50,looterId:last.id});
 p.bag.value=50;
 command(p,{action:'Extract'});
 for(const u of p.team)Object.assign(u,goals()[u.id]);
 r.state.time=1;resolveParty(p,[]);
 r.state.time=31;resolveParty(p,[]);
 assert.equal(p.result.escaped,n);
 assert.equal(p.result.secured,50);
});
