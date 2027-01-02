// Rebuild pre-round combatants from the original picks and rankings. Only
// advance the reference history, so the counterfactuals share every input.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {patched} from './order-probe.js';
const {draft,start}=await import('./seat-games.js');
const {previewCombatSpawn,applyCombatResult}=await import('../../src/headless.js');
const {tick}=await import('../../src/simulation.js');
assert.equal(patched.size,7);
function inspect(m,probe){
 const b=previewCombatSpawn(m);
 b.probe=probe;
 tick(b);
 const owners=new Map(b.units.map(u=>[u.id,u.owner]));
 const targets=b.units.map(u=>[u.id,u.focus]);
 const counts=m.players.map((p,i)=>p.hp>0?new Set(b.units.filter(u=>owners.get(u.focus)===i).map(u=>u.owner)).size:null);
 return {targets,counts};
}
for(const path of process.argv.slice(2)){
 for(const line of readFileSync(path,'utf8').trim().split('\n')){
  const g=JSON.parse(line),m=start(g);assert.equal(g.probe,0);
  for(const r of g.rounds){
   draft(m);
   const b=previewCombatSpawn(m);
   assert.deepEqual(b.spawnSlots,m.players.map((_,i)=>r.rows.find(x=>x.seat===i)?.slot??null));
   assert.deepEqual(b.units.length,r.rows.reduce((n,x)=>n+x.size,0));
   for(const row of r.rows){
    const units=b.units.filter(u=>u.owner===row.seat);
    assert.equal(units.length,row.size);
    assert.equal(units.reduce((n,u)=>n+u.maxHp,0),row.max);
   }
   if(r.rows.length>=3){
    const probes=[0,1,2,3,4,5,6,7,8,10,16,18,24,26];
    const arms=probes.map(probe=>inspect(m,probe));
    for(const row of r.rows)assert.equal(arms[0].counts[row.seat],row.opening);
    const sensitivity=[0,8,16,24].map(mask=>{
     const a=arms[probes.indexOf(mask)],b=arms[probes.indexOf(mask+2)];
     return a.targets.some(([id,v],i)=>b.targets[i][1]!==v);
    });
    const count=arms.map(a=>a.counts),changed=arms.map(a=>a.targets.some(([id,v],i)=>arms[0].targets[i][1]!==v));
    console.log(JSON.stringify({mode:g.mode,seed:g.seed,r:r.r,n:r.rows.length,count,changed,sensitivity}));
   }
   m.lastSpawnSlots=b.spawnSlots;
   applyCombatResult(m,{round:r.r,ranking:r.ranking});
  }
  assert.equal(m.phase,'finished');
 }
}
