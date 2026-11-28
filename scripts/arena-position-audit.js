// node scripts/arena-position-audit.js [matches=4] [seed=4101]
import {createArenaObserver,mergeReports,summarizeArena} from './arena-position-telemetry.js';
import {createMatch,draftPool,beginCombat,completeCombat,assign,skipDraft} from '../src/headless.js';
import {chooseCpuDraft} from '../src/draft-ai.js';
import {ARENAS,STEP,spawn,tick,makeChassis} from '../src/simulation.js';
const n=Number(process.argv[2]||4),seed=Number(process.argv[3]||4101);
function play(b,observer){for(let i=0;i<900;i++){const result=tick(b,STEP);observer.sample(b);if(result!==null)break;}observer.end(b);return b.time>=30-1e-6;}
const fixed=createArenaObserver(),live=createArenaObserver(),cases=[];
const types=['bruiser','rogue','ranged'];
for(const arena of ARENAS)for(let i=0;i<8;i++){
 const players=Array.from({length:4},(_,owner)=>({name:'P'+owner,hp:100,streak:0,squad:[makeChassis(types[(i+owner)%3]),makeChassis(types[(i+owner+1)%3])]}));
 // Mixed baseline and strongly specialized builds, same inputs across revisions.
 if(i%2)for(const p of players){p.squad[0].weights.kill+=3;p.squad[1].weights.safety+=2;}
 const b=spawn(players,arena,seed+i);b.auditSeed=seed+i;const timeout=play(b,fixed);cases.push({arena:arena.name,seed:seed+i,timeout,elapsed:+b.time.toFixed(2),damage:b.units.map(u=>+(u.combatStats.damage||0).toFixed(1))});
}
let rounds=0,timeouts=0;const games=[];
for(let i=0;i<n;i++){
 const m=createMatch(undefined,seed+i);
 while(m.phase!=='finished'&&m.round<=30){
  if(m.phase==='draft'&&!m.draft)draftPool(m);
  while(m.phase==='draft'){
   const p=m.draft.order[m.draft.turn],choice=chooseCpuDraft(m,p);
   if(!choice?.card)skipDraft(m,p);else assign(m,p,choice.card.uid,choice.chassisIndex,choice.passiveSlot);
  }
  const b=beginCombat(m);b.auditSeed=seed+i;timeouts+=Number(play(b,live));rounds++;completeCombat(m,b);
 }
 games.push({seed:seed+i,completed:m.phase==='finished',rounds:m.history.length,remaining:m.players.map(p=>p.hp)});
}
const f=fixed.report(),l=live.report();
const report={fixed:{cases,summary:summarizeArena(f),raw:f},live:{games,rounds,timeouts,summary:summarizeArena(l),raw:l}};
console.log(JSON.stringify(report));
// Strict acceptance gate is optional for historical comparisons.
if(process.argv.includes('--require-zero')&&[f,l].some(r=>Object.values(r.groups).some(g=>g.exposedIdleSamples>0)))process.exitCode=1;
