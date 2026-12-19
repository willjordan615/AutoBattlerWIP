import test from 'node:test';
import assert from 'node:assert/strict';
import {makeScalingState} from '../scripts/scalability-benchmark.js';
import {stats} from '../src/engine/stats.js?v=engine-360-r16';
import {distance,attackLine} from '../src/engine/geometry.js?v=engine-360-r16';
import {shortlistTargets} from '../src/engine/workload-policy.js?v=engine-360-r16';
import {createActionMovementIndex} from '../src/engine/action-movement-index.js?v=engine-360-r16';
import {markActionPosition} from '../src/engine/action-position-tracking.js?v=engine-360-r16';
import {createRankCutoff} from '../src/engine/target-rank-bounds.js?v=engine-360-r16';

// Reference: the pre-S1 full sort, including stable ties and per-owner winners.
function sortedOracle(state,u,enemies,context,policy){
 if(!policy||enemies.length<=policy.shortlist)return enemies;
 const {st,allies,allyIds,allyFocus}=context,w=u.chassis.weights;
 const rows=[],ownerBest=new Map();
 const order=(a,b)=>b.score-a.score||a.i-b.i;
 let nearest=null,wounded=null,current=null;
 for(let i=0;i<enemies.length;i++){
  const e=enemies[i],d=distance(u,e),es=context.statsFor(e),ratio=Math.max(0,Math.min(1,e.hp/e.maxHp));
  const access=d<=st.range?.40:.40*.20/.65*Math.max(0,1-(d-st.range)/Math.max(35,st.range*.5));
  const efficiency=Math.max(0,Math.min(1,Math.max(1,st.damage-es.defense)/Math.max(1,st.damage)));
  const standing=context.standingFor(e);
  const score=(w.matchElimination||0)*standing.matchElimination+(w.roundElimination||0)*standing.roundElimination+(w.underdog||0)*standing.underdog+(w.kill||0)*(1-ratio)+(w.damage||0)*access*(.75+.25*efficiency)
   +(w.threat||0)*(es.damage/30+(e.focus===u.id?.5:0))
   +(w.distance||0)*(1-d/500)+(w.safety||0)*d/500
   +(w.protection||0)*Number(allyIds.has(e.focus))
   +(w.preferredRange||0)*(1-Math.abs(d-st.range)/500)
   +(w.independent||0)*Number(allies.length>0&&!allyFocus.has(e.id))
   +(w.opportunist||0)*Math.max(0,Math.min(1,(e.cd||0)/Math.max(.1,es.rate)))
   +(w.pursuer||0)*(e.disengageUntil>state.time?1:Math.max(0,((e.intent?.x||0)*(e.x-u.x)+(e.intent?.y||0)*(e.y-u.y))/Math.max(1,d)))
   +(w.challenger||0)*ratio+(u.focus===e.id?.2:0);
  // A nonfinite rank is not safely comparable: fall back to exhaustive.
  if(!Number.isFinite(score)||!Number.isFinite(d)||!Number.isFinite(ratio))return enemies;
  const row={e,i,d,ratio,score};rows.push(row);
  if(e.id===u.focus&&(!current||order(row,current)<0))current=row;
  const previous=ownerBest.get(e.owner);
  if(!previous||score>previous.score)ownerBest.set(e.owner,row);
  if(!nearest||d<nearest.d)nearest=row;
  if(!wounded||ratio<wounded.ratio)wounded=row;
 }
 rows.sort(order);
 const selected=new Set();
 const add=row=>{if(row&&selected.size<policy.shortlist)selected.add(row.e);};
 add(current);
 // Retain actual attack-access alternatives, even if cheap rank overlooks them.
 let accessible=0;
 for(const row of rows)if(row.d<=st.range&&attackLine(u,row.e,state.arena,st)){
  add(row);if(++accessible>=2)break;
 }
 add(rows[0]);add(nearest);add(wounded);
 let firstOwner=null,secondOwner=null;
 for(const row of ownerBest.values()){
  if(!firstOwner||order(row,firstOwner)<0){secondOwner=firstOwner;firstOwner=row;}
  else if(!secondOwner||order(row,secondOwner)<0)secondOwner=row;
 }
 add(firstOwner);add(secondOwner);
 for(const row of rows){if(selected.size>=policy.shortlist)break;add(row);}
 const finalists=enemies.filter(e=>selected.has(e));
 return finalists;
}

test('bounded shortlist exactly matches sorted oracle in singleton and mixed teams',()=>{
 for(const seed of [17,71,8127])for(const count of [36,100,240]){
  const state=makeScalingState(count,seed),u=state.units[0];
  state.arena={obstacles:[{x:130,y:150,w:30,h:110}]};
  for(const singleton of [true,false]){
   for(const [i,e] of state.units.entries()){
    e.owner=singleton?i:i%7;e.x=95+i%11*12;e.y=100+i%13*14;e.hp=e.maxHp*(i%4?1:.5);e.focus=i%5;e.cd=i%3*.1;
   }
   const enemies=state.units.filter(e=>e.owner!==u.owner);
   const allies=state.units.filter(e=>e!==u&&e.owner===u.owner);
   for(const current of [null,enemies.at(-1).id,enemies[3].id]){
    u.focus=current;
    const context={st:stats(u),allies,allyIds:new Set(allies.map(a=>a.id)),allyFocus:new Set(allies.map(a=>a.focus)),statsFor:stats,standingFor:()=>({matchElimination:0,roundElimination:0,underdog:0})};
    for(const shortlist of [6,8,10,12]){
     assert.deepEqual(shortlistTargets(state,u,enemies,context,{shortlist}),sortedOracle(state,u,enemies,context,{shortlist}));
    }
   }
   // Identical scores/distances, with distinct owners and duplicate IDs.
   for(const e of enemies){e.x=110;e.y=100;e.id=9;e.hp=e.maxHp;e.cd=0;e.focus=null;e.intent={x:0,y:0};}
   const context={st:stats(u),allies,allyIds:new Set(),allyFocus:new Set(),statsFor:stats,standingFor:()=>({matchElimination:0,roundElimination:0,underdog:0})};
   assert.deepEqual(shortlistTargets(state,u,enemies,context,{shortlist:8}),sortedOracle(state,u,enemies,context,{shortlist:8}));
  }
 }
});


test('action-phase cache preserves live actor stats and cross-actor rally invalidation',async()=>{
 const {beginActionStats}=await import('../src/engine/stats.js?v=engine-360-r16');
 const {applyAttackRally}=await import('../src/engine/effects.js?v=engine-360-r16');
 const state=makeScalingState(12,17),[a,b]=state.units;
 a.owner=b.owner=0;a.x=b.x=100;a.y=b.y=100;a.chassis.mods.rally=2;
 state.time=1;b.stateTime=1;
 const ctx=beginActionStats();
 try{
  ctx.actor(a);const old=stats(b);
  assert.equal(stats(b),old);
  applyAttackRally(state,a);
  assert.ok(stats(b).speed>old.speed);
  ctx.actor(b);b.stateTime=5;
  assert.equal(stats(b).speed,old.speed);
 }finally{ctx.close();}
 assert.notEqual(stats(b),stats(b));
});
test('dense action stat scope preserves full state across FFA and team ticks',async()=>{
 const {createCourse,stepCourse}=await import('../src/dungeon-course.js');
 for(const [benchmark,count] of [['ffa-concentrated',100],['ffa-distributed',100],['distributed',150]]){
  const options={worldPreset:'benchmark'+count,benchmark,utilities:true};
  const a=createCourse(71,options),b=createCourse(71,options);b.battle.actionStatCache=false;
  const snapshot=r=>JSON.stringify(r.battle,(key,value)=>key==='actionStatCache'?undefined:value);
  for(let i=0;i<30;i++){stepCourse(a);stepCourse(b);assert.equal(snapshot(a),snapshot(b),benchmark+' tick '+i);}
 }
});
test('cross-actor cast morphology invalidates previously cached stats',async()=>{
 const {beginActionStats}=await import('../src/engine/stats.js?v=engine-360-r16');
 const {advanceCast}=await import('../src/engine/cast-utilities.js?v=engine-360-r16');
 const state=makeScalingState(12,17),u=state.units[0],target=state.units.find(v=>v.owner!==u.owner);
 state.arena={obstacles:[]};state.time=1;state.visualEvents=[];
 Object.assign(u,{x:100,y:100,stateTime:1,cast:{key:'hex',targetId:target.id,until:1}});
 Object.assign(target,{x:125,y:100,stateTime:1});u.chassis.mods.hex=1;
 const ctx=beginActionStats();
 try{
  ctx.actor(u);const old=stats(target);
  assert.ok(advanceCast(state,u,[]));
  assert.equal(target.spellMorphTier,-1);
  assert.ok(stats(target).damage<old.damage);
  assert.equal(target.maxHp,stats(target).hp);
 }finally{ctx.close();}
});


test('neutral solo fast ranking preserves sorted oracle including degenerate numeric inputs',()=>{
 const state=makeScalingState(240,8127),u=state.units[0];
 const enemies=state.units.slice(1);state.arena={obstacles:[{x:90,y:90,w:40,h:80}]};
 const context={st:stats(u),allies:[],allyIds:new Set(),allyFocus:new Set(),statsFor:stats,standingFor:()=>({matchElimination:0,roundElimination:0,underdog:0}),neutralStandings:true};
 for(const [i,e] of enemies.entries()){e.owner=i+1;e.x=25+i%20*35;e.y=35+i%17*45;e.hp=e.maxHp*(i%4?.7:1);e.intent={x:(i%3-1)*.5,y:(i%5-2)*.2};e.cd=i%3*.2;e.focus=i%3===0?u.id:null;}
 for(const focus of [null,enemies[12].id,enemies.at(-1).id]){
  u.focus=focus;
  for(const shortlist of [6,8,12])assert.deepEqual(shortlistTargets(state,u,enemies,context,{shortlist}),sortedOracle(state,u,enemies,context,{shortlist}));
 }
 // With zero pursuer weight, an invalid dot product still triggers the same
 // exhaustive fallback as the original 0 * NaN expression.
 enemies[19].intent={x:Infinity,y:0};enemies[19].x=u.x;
 assert.equal(shortlistTargets(state,u,enemies,context,{shortlist:8}),enemies);
});


test('proved far rank cutoff protects every shortlist slot and avoids actual rank calls',()=>{
 const state=makeScalingState(240,8127),u=state.units[0],enemies=state.units.slice(1);
 state.actionMovementIndex='verify';state.arena={width:12000,height:8000,obstacles:[]};u.x=100;u.y=100;
 for(let i=0;i<enemies.length;i++){
  const e=enemies[i];e.owner=(i%7)+1;e.x=i<24?140+i%5*32:3000+i%21*210;e.y=i<24?90+i%4*26:2200+i%17*160;
  e.hp=e.maxHp*(i%5?.7:1);e.intent={x:(i%3-1)*.6,y:(i%5-2)*.2};e.cd=i%3*.2;e.focus=i%3===0?u.id:null;
 }
 // A far current favorite and a far wounded actor are pinned globally.
 u.focus=enemies.at(-1).id;enemies.at(-2).hp=enemies.at(-2).maxHp*.1;
 let calls=0;
 const context={st:stats(u),allies:[],allyIds:new Set(),allyFocus:new Set(),statsFor:e=>{calls++;return stats(e);},standingFor:()=>({matchElimination:0,roundElimination:0,underdog:0}),neutralStandings:true,phaseRankInputs:true};
 const policy={shortlist:8},frame=createActionMovementIndex(state);assert.ok(frame);frame.actor(u);frame.opponents(u,enemies);
 try{
  assert.ok(createRankCutoff(state,u,enemies,context));
  const expected=sortedOracle(state,u,enemies,context,policy);calls=0;
  assert.deepEqual(shortlistTargets(state,u,enemies,context,policy),expected);assert.ok(calls<enemies.length*.45,`only ${calls} full rank calls expected`);
  state.targetRankPruning='verify';assert.deepEqual(shortlistTargets(state,u,enemies,context,policy),expected);
  // Nonzero unusual weights and varied teammate owners remain exact.
  Object.assign(u.chassis.weights,{challenger:.6,opportunist:.5,pursuer:1.3});
  assert.deepEqual(shortlistTargets(state,u,enemies,context,policy),sortedOracle(state,u,enemies,context,policy));
  // Move and buff a previously irrelevant actor, with phase-local invalidation.
  const shifted=enemies[90];shifted.x=u.x+20;shifted.y=u.y;shifted.chassis.mods.damage+=30;markActionPosition(state,shifted);
  assert.deepEqual(shortlistTargets(state,u,enemies,context,policy),sortedOracle(state,u,enemies,context,policy));
  // A divergent far preference and invalid rank operands must use the full path.
  const old=u.chassis.weights.safety;u.chassis.weights.safety=31;
  assert.equal(createRankCutoff(state,u,enemies,context),null);u.chassis.weights.safety=old;
  shifted.intent={x:Infinity,y:0};markActionPosition(state,shifted);
  assert.equal(createRankCutoff(state,u,enemies,context),null);
 }finally{frame.close();}
});


test('nearby exact seeds accelerate proof even when the useful actors occur last in ordinal order',()=>{
 const state=makeScalingState(240,17),u=state.units[0];state.actionMovementIndex='verify';state.arena={width:12000,height:8000,obstacles:[]};
 const base=state.units.slice(1);for(let i=0;i<360;i++)state.units.push({...structuredClone(base[i%base.length]),id:3000+i});
 const enemies=state.units.slice(1);u.x=100;u.y=100;
 for(let i=0;i<enemies.length;i++){
  const e=enemies[i];e.owner=i+1;e.x=i<enemies.length-30?3600+i%23*130:135+i%6*23;e.y=i<enemies.length-30?2300+i%21*110:85+i%5*18;
  e.hp=e.maxHp*.8;e.intent={x:0,y:0};e.cd=0;e.focus=null;
 }
 enemies[0].hp=enemies[0].maxHp*.1;u.focus=enemies[1].id;
 let calls=0;const context={st:stats(u),allies:[],allyIds:new Set(),allyFocus:new Set(),statsFor:e=>{calls++;return stats(e);},standingFor:()=>({matchElimination:0,roundElimination:0,underdog:0}),neutralStandings:true,phaseRankInputs:true};
 const frame=createActionMovementIndex(state);frame.actor(u);frame.opponents(u,enemies,true);const policy={shortlist:8};
 try{
  const expected=sortedOracle(state,u,enemies,context,policy);
  state.targetRankSeeding=false;calls=0;assert.deepEqual(shortlistTargets(state,u,enemies,context,policy),expected);const before=calls;
  delete state.targetRankSeeding;calls=0;assert.deepEqual(shortlistTargets(state,u,enemies,context,policy),expected);
  assert.ok(calls<before*.8,`seeded ${calls} ranks vs ${before} unseeded`);
  state.targetRankPruning='verify';assert.deepEqual(shortlistTargets(state,u,enemies,context,policy),expected);
 }finally{frame.close();}
});
