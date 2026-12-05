// Whole-package comparisons: full-strength Horizon Hybrid drafts, identical
// seed and reversed seats. No hidden stat handicaps or new draft coefficients.
import assert from 'node:assert/strict';
import {createMatch,draftPool,assign,beginCombat,completeCombat,catalog,canEquip,rankRound} from '../src/headless.js';
import {chooseCpuDraft} from '../src/draft-ai.js';
import {CHASSIS,ARENAS,makeChassis,spawn,tick,STEP} from '../src/simulation.js';
import {SELECTED_POLICIES} from './utility-timing-audit.js';
const types=Object.keys(CHASSIS),keys=Object.keys(SELECTED_POLICIES);
const spec=mode=>mode==='selected'?{policies:SELECTED_POLICIES}:{key:'all',mode};
const add=(a,k,v=1)=>a[k]=(a[k]||0)+v;
function resolve(b){for(let i=0;i<900;i++)if(tick(b,STEP)!==null)return;throw Error('unfinished combat');}
function account(a,b,seat){
 for(const u of b.units.filter(x=>x.owner===seat)){
  add(a,'unitRounds');add(a,'damage',u.combatStats.damage);add(a,'taken',u.combatStats.damageTaken);add(a,'survived',Number(u.hp>0));
  for(const k of keys)if(u.chassis.mods[k]){
   const row=(a.modules||={})[k]||={};add(row,'exposure');add(row,'copies',u.chassis.mods[k]);
   const t=b.moduleTelemetry?.[u.id]?.[k]||{};for(const [metric,value] of Object.entries(t))add(row,metric,value);
  }
  add(a,'followthrough',u.combatStats.followthrough||0);add(a,'followthroughBonus',u.combatStats.followthroughBonus||0);
 }
}
function match(seed,policies,totals){
 const initial=[...types,types[seed%3]],m=createMatch(initial.map((_,i)=>initial[(i+seed%4)%4]),seed);
 draftPool(m);let rounds=0;
 while(m.phase!=='finished'&&m.round<=250){
  while(m.phase==='draft'){
   const seat=m.draft.order[m.draft.turn],choice=chooseCpuDraft(m,seat,{policy:'horizonBlend'}),a=totals[policies[seat]];
   add(a,'picks');add(a.picked||=(Object.create(null)),choice.card.kind+':'+choice.card.key);
   assign(m,seat,choice.card.uid,choice.chassisIndex,choice.passiveSlot,choice);
  }
  const b=beginCombat(m);b.moduleTelemetry={};b.mobilityTimingExperiment={owners:Object.fromEntries(policies.map((p,i)=>[i,spec(p)]))};
  resolve(b);const result=completeCombat(m,b);rounds++;
  for(const seat of result.ranking){const a=totals[policies[seat]];add(a,'rounds');add(a,'roundWins',Number(result.ranking[0]===seat));add(a,'rankSum',result.ranking.indexOf(seat)+1);add(a,'hpLost',result.damage[seat]);add(a,'timeouts',Number(b.time>=30-1e-6));account(a,b,seat);}
 }
 assert.equal(m.phase,'finished');for(let seat=0;seat<4;seat++){const a=totals[policies[seat]];add(a,'players');add(a,'wins',Number(m.players[seat].hp>0));}
 return rounds;
}
function equip(players,key,slot=0){
 const card={...catalog.find(c=>c.key===key),uid:'pair-audit'},unit=players[0].squad[0];assert.ok(card.key&&canEquip(unit,card));
 assign({players,phase:'draft',draft:{pool:[card],originalPool:[card],order:[0],turn:0,picks:[]}},0,card.uid,0,slot);
}
function pairs(seed,seeds){
 const totals={legacy:{},selected:{},balanced:{}};let n=0;
 const combinations=[['dash','flank'],['dash','backstep'],['dodge','backstep'],['flank','dodge'],['flank','intercept'],['backstep','intercept'],['flank','followthrough'],['flank','inspiration'],['backstep','disengage'],['dodge','intercept']];
 for(let i=0;i<seeds;i++)for(const type of types)for(const combo of combinations){
  const key=combo.join('+'),row=totals[key]||={legacy:{},selected:{},balanced:{}};
  for(const mode of ['legacy','selected','balanced']){
   const players=Array.from({length:4},(_,seat)=>({hp:100,streak:0,squad:Array.from({length:2},(_,j)=>makeChassis(types[(types.indexOf(type)+seat+j)%3]))}));
   equip(players,combo[0]);equip(players,combo[1],1);
   // Explicit high-damage build pressure; all arms share these draft choices.
   for(const attack of ['velocity','precision'])equip(players,attack);
   const b=spawn(players,ARENAS[(seed+i)%ARENAS.length],seed+i,6);b.moduleTelemetry={};b.mobilityTimingExperiment={owners:{0:spec(mode)}};
   resolve(b);const ranking=rankRound({players,seed:seed+i,round:6},b);const a=row[mode];
   add(a,'n');add(a,'wins',Number(ranking[0]===0));add(a,'rankSum',ranking.indexOf(0)+1);add(a,'timeouts',Number(b.time>=30-1e-6));account(a,b,0);
  }
  n++;
 }
 delete totals.legacy;delete totals.selected;delete totals.balanced;return {scenarios:n,simulations:n*3,totals};
}
const [kind='match',seedArg='28101',seedsArg='8',opponent='legacy']=process.argv.slice(2),seed=Number(seedArg),seeds=Number(seedsArg);
if(kind==='pairs')console.log('PACKAGE_SUMMARY '+JSON.stringify({kind,seed,seeds,...pairs(seed,seeds)}));
else{
 const totals={[opponent]:{},balanced:{}};let rounds=0;
 for(let i=0;i<seeds;i++){
  const s=seed+i,other=1+s%3,a=Array.from({length:4},(_,j)=>j===0||j===other?'balanced':opponent);
  rounds+=match(s,a,totals);rounds+=match(s,a.map(p=>p==='balanced'?opponent:'balanced'),totals);
 }
 console.log('PACKAGE_SUMMARY '+JSON.stringify({kind,seed,seeds,opponent,matches:seeds*2,rounds,totals}));
}
