// Paired competitive trials, one experimental team per round; all others
// retain the full-frequency control. These are exploratory, not a proof of balance.
import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {makeScalingState,fingerprint} from './scalability-benchmark.js';
import {tick,STEP} from '../src/simulation.js?v=engine-360-r16';
const variants=[[3,1],[1,2],[1,3],[3,2],[3,3]],groups=new Map();
function trial(seed,owner,targetTicks,movementTicks,modules){
 const state=makeScalingState(12,seed);
 if(modules)for(const u of state.units){
  u.chassis.weights.safety+=.5;u.chassis.weights.kill+=.5;
  const key=u.type==='rogue'?'dodge':u.type==='ranged'?'piercing':'knockback';
  u.chassis.mods[key]=1;if(key==='dodge')u.chassis.passives.push(key);
 }
 // A scoped experiment leaves all other owners at full frequency, even
 // after the production default changes.
 state.decisionCadence={targetTicks,movementTicks,owners:[owner]};
 state.workloadPolicy=null;
 const initial=state.units.filter(u=>u.owner===owner).reduce((n,u)=>n+u.maxHp,0);
 const start=performance.now();let outcome=null,steps=0;
 while(steps<900&&outcome===null){outcome=tick(state,STEP);steps++;}
 assert.ok(state.units.every(u=>[u.x,u.y,u.hp].every(Number.isFinite)));
 const team=state.units.filter(u=>u.owner===owner);
 const row={seed,owner,targetTicks,movementTicks,modules,steps,wallMs:performance.now()-start,
  teamHp:team.reduce((n,u)=>n+Math.max(0,u.hp),0)/initial,
  attacks:team.reduce((n,u)=>n+(u.combatStats?.attacks||0),0),
  damage:team.reduce((n,u)=>n+(u.combatStats?.damage||0),0),
  survivors:team.filter(u=>u.hp>0).length,
  survivingTeam:team.some(u=>u.hp>0)?1:0,
  outcome,counts:state.decisionCadenceCounts??null,moveCounts:state.movementCadenceCounts??null,fingerprint:fingerprint(state)};
 console.log('CADENCE_TRIAL '+JSON.stringify(row));return row;
}
for(const seed of [17,71,101,193])for(const owner of [0,1,2,3]){
 const modules=seed===71||seed===193,base=trial(seed,owner,1,1,modules);
 for(const [target,movement] of variants){
  const c=trial(seed,owner,target,movement,modules),key=target+'-'+movement+'-'+(modules?'modified':'standard');
  const row=groups.get(key)||{targetTicks:target,movementTicks:movement,modules,pairs:0,baseDamage:0,damage:0,baseAttacks:0,attacks:0,baseHp:0,hp:0,baseSurvival:0,survival:0,baseSurvivors:0,survivors:0,damageLoss25:0,damageGain25:0};
  row.pairs++;row.baseDamage+=base.damage;row.damage+=c.damage;row.baseAttacks+=base.attacks;row.attacks+=c.attacks;row.baseHp+=base.teamHp;row.hp+=c.teamHp;row.baseSurvival+=base.survivingTeam;row.survival+=c.survivingTeam;row.baseSurvivors+=base.survivors;row.survivors+=c.survivors;
  if(base.damage>0&&c.damage<base.damage*.75)row.damageLoss25++;
  if(base.damage>0&&c.damage>base.damage*1.25)row.damageGain25++;
  groups.set(key,row);
  console.log('CADENCE_PAIR '+JSON.stringify({seed,owner,targetTicks:target,movementTicks:movement,modules,hpDelta:c.teamHp-base.teamHp,damageDelta:c.damage-base.damage,attackDelta:c.attacks-base.attacks,survivalDelta:c.survivingTeam-base.survivingTeam}));
 }
}
for(const row of groups.values())console.log('CADENCE_SUMMARY '+JSON.stringify({...row,damageRatio:row.baseDamage?row.damage/row.baseDamage:null,attackRatio:row.baseAttacks?row.attacks/row.baseAttacks:null,meanHpDelta:(row.hp-row.baseHp)/row.pairs}));
