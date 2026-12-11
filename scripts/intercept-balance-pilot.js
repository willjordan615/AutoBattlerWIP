// Matched-seed arena pilot. Descriptive balance results, not a win-rate gate.
import test from 'node:test';
import assert from 'node:assert/strict';
import {ARENAS,STEP,makeChassis,spawn,tick,teamPercent} from '../src/simulation.js';

const configs=[{copies:1,pathfinder:false},{copies:1,pathfinder:true},{copies:2,pathfinder:false},{copies:2,pathfinder:true}];
function trial(arena,seed,config,policy){
 const guard=makeChassis('bruiser');
 guard.mods[policy==='flank'?'flank':'intercept']=config.copies;
 if(config.pathfinder)guard.tactics={pathfinder:1};
 const shooter=makeChassis('ranged');
 const opponents=()=>{const u=makeChassis('ranged');u.mods.piercing=1;return u;};
 const teams=[
  [guard,makeChassis('ranged'),makeChassis('ranged')],
  [makeChassis('rogue'),makeChassis('bruiser'),shooter],
  [makeChassis('bruiser'),opponents(),makeChassis('ranged')],
  [makeChassis('rogue'),makeChassis('ranged'),makeChassis('bruiser')]
 ].map((squad,i)=>({name:'P'+i,hp:100,squad}));
 const state=spawn(teams,arena,seed);
 state.interceptRework=policy!=='legacy';
 if(policy==='extended'||policy==='pushExtended')state.interceptRangeFloor=64;
 state.interceptPush=policy==='push'||policy==='pushExtended';
 state.moduleTelemetry={};
 for(let i=0;i<900&&state.phase==='fight';i++){const done=tick(state,STEP);if(done)break;}
 const u=state.units.find(u=>u.owner===0&&u.type==='bruiser');
 const m=state.moduleTelemetry[u.id]?.intercept||{};
 return {hp:teamPercent(state,0),guardHp:u.hp/u.maxHp,allyHp:state.units.filter(a=>a.owner===0&&a!==u).reduce((n,a)=>n+a.hp,0)/state.units.filter(a=>a.owner===0&&a!==u).reduce((n,a)=>n+a.maxHp,0),eligibleProjectileChecks:m.eligibleProjectileChecks||0,eligibleMeleeChecks:m.eligibleMeleeChecks||0,damage:state.damageDealt[0],activations:m.activations||0,blocks:m.blocks||0,prevented:m.damagePrevented||0,distance:m.distance||0,pushActivations:m.pushActivations||0,pushDistance:m.pushDistance||0,movementBudgetSpent:m.movementBudgetSpent||0};
}
test('matched Intercept shared budget vs no push, legacy and Flank',t=>{
 const report=[];
 for(const config of configs){
  const metrics={legacy:[],candidate:[],extended:[],push:[],pushExtended:[],flank:[]};
  for(const arena of ARENAS)for(const seed of [271,811])for(const policy of Object.keys(metrics))
   metrics[policy].push(trial(arena,seed,config,policy));
  const means=Object.fromEntries(Object.entries(metrics).map(([policy,rows])=>[policy,Object.fromEntries(Object.keys(rows[0]).map(k=>[k,rows.reduce((n,row)=>n+row[k],0)/rows.length]))]));
  for(const row of [...metrics.candidate,...metrics.extended,...metrics.push,...metrics.pushExtended]){assert.ok(Number.isFinite(row.hp));assert.ok(row.blocks<=row.activations);assert.ok(row.prevented>=0);assert.ok(row.pushActivations<=row.activations);}
  report.push({config,roundsPerArm:metrics.candidate.length,...means});
 }
 t.diagnostic(JSON.stringify(report));
});
