// Matched tactical policy validation: rotate which owners receive the new
// policy in ordinary rounds; separately measure actual full-function FFA
// CPU ticks, without decision instrumentation. Fixed simulated time, same seeds.
import {ARENAS,makeChassis,spawn,tick,STEP} from '../src/simulation.js';
import {createCourse,stepCourse} from '../src/dungeon-course.js';
const arg=k=>process.argv.find(a=>a.startsWith('--'+k+'='))?.split('=')[1];
const seeds=Number(arg('seeds')||3),ticks=Number(arg('ticks')||12),counts=(arg('counts')||'36,100,300').split(',').map(Number);
const types=['bruiser','rogue','ranged'];
const hp=(s,owner)=>s.units.filter(u=>u.owner===owner).reduce((v,u)=>v+Math.max(0,u.hp),0);
const sum=(s,owner,key)=>s.units.filter(u=>u.owner===owner).reduce((n,u)=>n+(u.combatStats?.[key]||0),0);
if(!process.argv.includes('--profile-only')){
 const totals={candidate:{hp:0,damage:0,attacks:0,hit:0,wins:0},legacy:{hp:0,damage:0,attacks:0,hit:0,wins:0}};let rounds=0,timeouts=0;
 for(let seed=1;seed<=seeds;seed++)for(const arena of ARENAS)for(const size of [1,2,3])for(const flip of [0,1]){
  const players=Array.from({length:4},(_,owner)=>({hp:100,squad:Array.from({length:size},(_,i)=>makeChassis(types[(owner+i+seed)%3]))}));
  const state=spawn(players,arena,seed);
  state.combatJudgmentOwners=[flip,flip+2];
  const initial=players.map((_,i)=>hp(state,i));let result=null;
  for(let i=0;i<900&&!result;i++)result=tick(state,STEP);
  if(state.time>=30-1e-6)timeouts++;
  const ratios=players.map((_,i)=>hp(state,i)/initial[i]),best=Math.max(...ratios);
  for(let i=0;i<4;i++){
   const r=state.combatJudgmentOwners.includes(i)?totals.candidate:totals.legacy;
   r.hp+=ratios[i];r.damage+=sum(state,i,'damage');r.attacks+=sum(state,i,'attacks');r.hit+=sum(state,i,'hits');
   if(best>0&&ratios[i]===best)r.wins+=1/ratios.filter(x=>x===best).length;
  }
  rounds++;
 }
 for(const row of Object.values(totals)){row.hp/=rounds*2;row.wins/=rounds;}
 console.log(JSON.stringify({kind:'rotated-owners',rounds,timeouts,totals}));
}
if(!process.argv.includes('--arena-only'))for(const layout of ['ffa-concentrated','ffa-distributed'])for(const count of counts){
 // Two paired sequences in opposite arm order control warmup/order effects.
 const rows=[];
 for(let rep=0;rep<2;rep++)for(const judgment of rep?[true,false]:[false,true]){
  const run=createCourse(8127+rep,{worldPreset:'benchmark'+count,benchmark:layout,utilities:true,workload:'balanced'});
  run.battle.combatJudgment=judgment;
  const samples=[];
  for(let i=0;i<ticks+2&&run.status==='exploring';i++){
   const start=performance.now();stepCourse(run);
   if(i>=2)samples.push(performance.now()-start);
  }
  const ms=samples.reduce((n,v)=>n+v,0)/samples.length;
  rows.push({judgment,rep,ms,ticks:samples.length,holds:run.battle.workloadCounts?.containedAttackHolds||0});
 }
 const mean=judgment=>rows.filter(r=>r.judgment===judgment).reduce((n,r)=>n+r.ms,0)/2;
 console.log(JSON.stringify({kind:'cpu-ticks',layout,count,oldMs:mean(false),newMs:mean(true),ratio:mean(true)/mean(false),rows}));
}
