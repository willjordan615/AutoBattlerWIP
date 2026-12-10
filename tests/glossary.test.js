import test from 'node:test';
import assert from 'node:assert/strict';
import {catalog} from '../src/headless.js';
import {DETAILS} from '../src/module-info.js';
import {observeBenefit,initialRule} from '../src/browser/glossary-evidence.js';
import {entries,DUAL,createGlossaryBattle,advanceDemo,demoStats} from '../src/browser/glossary-scenarios.js';
test('glossary covers every current draft card exactly once with authoritative text',()=>{
 assert.deepEqual(entries.map(x=>x.id),catalog.map(x=>x.kind+':'+x.key));
 assert.equal(new Set(entries.map(x=>x.id)).size,entries.length);
 for(const card of entries)assert.ok(DETAILS[card.id],card.id);
});
test('all glossary fixtures run in isolation, including both delivery modes and control',()=>{
 for(const card of entries)for(const type of DUAL.has(card.key)?['ranged','bruiser']:[null])for(const enabled of [true,false]){
  const b=createGlossaryBattle(card,{enabled,type}),c=createGlossaryBattle(card,{enabled,type});
  const snapshot=state=>state.units.map(u=>[u.id,u.x,u.y,u.hp,u.focus]);
  assert.deepEqual(snapshot(b),snapshot(c),card.id);
  if(card.kind==='unit')assert.equal(b.players[0].squad.length,enabled?2:1,card.id);
  else assert.equal(b.units[0].chassis.modules.length,(enabled?1:0)+(card.key==='pathfinder'?1:0),card.id);
  for(let i=0;i<90;i++){advanceDemo(b);advanceDemo(c);}
  assert.deepEqual(snapshot(b),snapshot(c),card.id);
  const s=demoStats(b);assert.ok(Number.isFinite(s.damage)&&Number.isFinite(s.hp),card.id);
 }
});

// Explicit coverage gate: every rendered example must demonstrate its named effect.
test('all codex examples exhibit their named mechanic',()=>{
 const missed=[];
 for(const card of entries)for(const type of DUAL.has(card.key)?['ranged','bruiser']:[null]){
  const b=createGlossaryBattle(card,{type}),control=createGlossaryBattle(card,{enabled:false,type});
  initialRule(card,b,control);
  let observed=null;
  for(let i=0;i<210;i++){
   const result=advanceDemo(b);
   observed=observeBenefit(card,b,observed)||observed;
   if(observed||result)break;
  }
  if(!observed)missed.push(card.id+(type?' ('+type+')':''));
 }
 assert.deepEqual(missed,[],'Unobserved teaching examples must be tuned before release');
});

test('Knockback Codex reports real displacement and the new per-hit value',()=>{
 const card=entries.find(c=>c.key==='knockback'),b=createGlossaryBattle(card),control=createGlossaryBattle(card,{enabled:false});
 assert.ok(initialRule(card,b,control).some(s=>s.includes('0 → 8 units')));
 let evidence;for(let i=0;i<120&&!evidence;i++){advanceDemo(b);evidence=observeBenefit(card,b);}
 assert.ok(evidence?.value>0);assert.match(evidence.label,/actual knockback.*8 nominal per hit/);
});

test('Follow Through lesson demonstrates the real bonus, not merely activation',()=>{
 const card=entries.find(c=>c.key==='followthrough'),b=createGlossaryBattle(card);let evidence;
 for(let i=0;i<210&&!evidence;i++){advanceDemo(b);evidence=observeBenefit(card,b);}
 assert.ok(b.units[0].combatStats.followthroughBonus>0);assert.match(evidence?.label||'',/Full traversal completed/);
});

test('Anchor and Steadfast Codex examples show a real prevented traversal',()=>{
 for(const key of ['anchor','steadfast']){
  const card=entries.find(c=>c.key===key),b=createGlossaryBattle(card),control=createGlossaryBattle(card,{enabled:false});let evidence;
  for(let i=0;i<210&&!evidence;i++){advanceDemo(b);evidence=observeBenefit(card,b);}
  assert.match(evidence?.label||'',/blocked traversal/,key);
  for(let i=0;i<90;i++)advanceDemo(control);
  assert.ok(control.units.find(u=>u.owner===1).combatStats.followthroughBonus>0,key+' control traverses without defensive module');
 }
});

test('Pathfinder Codex demonstrates real reduced Dash cooldown using identical equipped abilities',()=>{
 const card=entries.find(c=>c.key==='pathfinder'),b=createGlossaryBattle(card),control=createGlossaryBattle(card,{enabled:false});
 assert.equal(b.units[0].chassis.mods.dash,1);assert.equal(control.units[0].chassis.mods.dash,1);
 assert.ok(initialRule(card,b,control).some(s=>s.startsWith('Dash recharge:')));
 let evidence;for(let i=0;i<210&&!evidence;i++){advanceDemo(b);evidence=observeBenefit(card,b);}
 assert.ok(evidence?.value>0);assert.match(evidence.label,/Dash activated/);
});

test('Intercept Codex demonstrates a real blocked hit rather than only a dash',()=>{
 const card=entries.find(c=>c.key==='intercept'),b=createGlossaryBattle(card),control=createGlossaryBattle(card,{enabled:false});
 assert.equal(b.units[1].type,'ranged');
 assert.ok(initialRule(card,b,control).some(s=>s.includes('Movement budget:')));
 let evidence;for(let i=0;i<120&&!evidence;i++){advanceDemo(b);evidence=observeBenefit(card,b);}
 assert.match(evidence?.label||'',/Intercept blocked/);
 assert.ok(b.moduleTelemetry[b.units[0].id].intercept.blocks>0);
});
