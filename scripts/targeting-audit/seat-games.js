import assert from 'node:assert/strict';
import {rng,STEP,tick,spawnSlots} from '../../src/simulation.js';
import {createMatch,draftPool,assign,skipDraft,beginCombat,completeCombat,previewCombatSpawn} from '../../src/headless.js';
import {chooseCpuDraft} from '../../src/draft-ai.js';
import {createPressureObserver} from './target-pressure.js';

const types=['bruiser','rogue','ranged'];
export function fixtures(first=1902){
 const draws=rng(first),cases=[];
 for(const mode of ['solo','quick']){
  const seen=new Set();
  for(let attempt=0;seen.size<24&&attempt<1000;attempt++){
   const seed=Math.floor(draws()*2**32);
   const slots=spawnSlots(seed+991+37),key=slots.join('');
   if(seen.has(key))continue;
   seen.add(key);
   const random=rng(seed),rivals=types.slice();
   if(mode==='solo')for(let i=2;i>0;i--){
    const j=Math.floor(random()*(i+1));
    [rivals[i],rivals[j]]=[rivals[j],rivals[i]];
   }
   if(mode==='quick')for(let i=0;i<3;i++)rivals[i]=types[Math.floor(random()*3)];
   const starter=types[((slots[1]-slots[0]+4)%4-1+first)%3];
   cases.push({seed,mode,slots,roster:[starter,...rivals]});
  }
  assert.equal(seen.size,24);
 }
 return cases;
}
export function start({seed,mode,roster}){
 const m=createMatch(roster,seed);
 if(mode==='quick')m.random=rng(seed^0x719b2bd1);
 draftPool(m);
 return m;
}
export function draft(m){
 while(m.phase==='draft'){
  const i=m.draft.order[m.draft.turn],p=chooseCpuDraft(m,i);
  if(p)assign(m,i,p.card.uid,p.chassisIndex,p.passiveSlot);
  else skipDraft(m,i);
 }
}
export function runRound(m,probe){
 const b=beginCombat(m,{combatLog:true,roundLedger:true});
 if(probe)b.probe=probe;
 const observer=createPressureObserver(b),rows=observer.rows;
 for(const row of rows){
  const units=b.units.filter(u=>u.owner===row.seat);
  row.size=units.length;
  row.max=units.reduce((s,u)=>s+u.maxHp,0);
  row.damage5=0;
 }
 let done=null;
 while(done===null&&b.tick<900){
  done=tick(b,STEP);observer.sample();
  if(b.tick<=Math.round(5/STEP))for(const r of rows)r.damage5=r.damage;
 }
 assert.notEqual(done,null);
 const result=completeCombat(m,b);
 return {r:b.round,ticks:b.tick,ranking:result.ranking,loss:result.damage,rows:rows.filter(row=>row.size)};
}
export function play(f,probe){
 const m=start(f),rounds=[];
 while(m.phase!=='finished'){
  assert.ok(m.round<=40);
  draft(m);
  if(m.round===1)assert.deepEqual(previewCombatSpawn(m).spawnSlots,f.slots);
  rounds.push(runRound(m,probe));
 }
 const winner=m.players.findIndex(p=>p.hp>0);
 assert.ok(winner>=0);
 return {...f,probe,winner,rounds};
}
