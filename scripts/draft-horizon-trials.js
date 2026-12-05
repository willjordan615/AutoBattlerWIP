// Paired multi-round continuations from real shared draft boards.
// All future choices use the existing profile policy. No runtime rollouts.
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {createMatch,draftPool,assign,skipDraft,beginCombat,completeCombat} from '../src/headless.js';
import {rng,tick,STEP} from '../src/simulation.js';
import {chooseCpuDraft,draftContext} from '../src/draft-ai.js';
import {startingTypes} from './draft-intelligence-audit.js';
import {choices} from './draft-choice-trials.js';
import {horizonFeatures,draftStructure,horizonParts,HORIZON_POLICIES} from '../src/draft-horizon.js';
import {HORIZON_MODELS} from '../src/draft-horizon-model.js';
const mean=(xs,k)=>xs.reduce((s,x)=>s+x[k],0)/xs.length;
function attach(match,seed=match.seed,calls=0){
 const random=rng(seed);for(let i=0;i<calls;i++)random();
 match.randomCalls=calls;match.random=()=>{match.randomCalls++;return random();};
 return match;
}
export function forkMatch(match,variant=0){
 const {random,...data}=match,copy=structuredClone(data);
 copy.seed=(match.seed+variant*104729)>>>0;
 return attach(copy,copy.seed,match.randomCalls||0);
}
function pick(match){
 const seat=match.draft.order[match.draft.turn];
 const choice=chooseCpuDraft(match,seat,{policy:'candidate'});
 assign(match,seat,choice.card.uid,choice.chassisIndex,choice.passiveSlot,choice);
}
function combat(match){
 const b=beginCombat(match);let end=null;
 for(let i=0;i<900;i++)if((end=tick(b,STEP))!==null)break;
 assert.notEqual(end,null,'Combat did not finish');return completeCombat(match,b);
}
export function continuation(match,seat,option,variant=0,horizon=3){
 assert.equal(match.phase,'draft');
 assert.equal(match.draft.order[match.draft.turn],seat);
 const m=forkMatch(match,variant),initialHp=m.players[seat].hp;
 if(option)assign(m,seat,option.card.uid,option.slot,option.ps);
 else skipDraft(m,seat);
 let sum=0,weight=0,immediate=0,rounds=0,actual=0;
 for(let i=0;i<horizon;i++){
  let utility;
  if(m.players[seat].hp<=0)utility=0;
  else if(m.phase==='finished')utility=1;
  else{
   while(m.phase==='draft')pick(m);
   const r=combat(m);actual++;
   utility=1-(r.ranking.indexOf(seat))/Math.max(1,r.ranking.length-1);
  }
  if(i===0)immediate=utility;
  const w=.9**i;sum+=utility*w;weight+=w;rounds++;
 }
 const hp=m.players[seat].hp,won=m.phase==='finished'&&hp>0;
 const hpValue=won?1:hp/Math.max(1,initialHp);
 return {immediate,utility:.65*sum/weight+.35*hpValue,hp,alive:Number(hp>0),won:Number(won),rounds,actual};
}
export function sampleHorizonBoard(match,seat,{variants=2,horizon=3}={}){
 const p=match.players[seat],context=draftContext(match,seat),opts=choices(match,seat);
 const baseline=Array.from({length:variants},(_,v)=>continuation(match,seat,null,v,horizon));
 const rows=opts.map(o=>{
  const outcomes=Array.from({length:variants},(_,v)=>continuation(match,seat,o,v,horizon));
  return {...o,features:horizonFeatures(p,o.card,o.slot,o.ps,context),structure:draftStructure(p,o.card,o.slot,o.ps),
   utility:mean(outcomes,'utility'),delta:mean(outcomes,'utility')-mean(baseline,'utility'),
   immediateDelta:mean(outcomes,'immediate')-mean(baseline,'immediate'),
   hpSaved:mean(outcomes,'hp')-mean(baseline,'hp'),outcomes};
 });
 return {seed:match.seed,round:match.round,seat,turn:match.draft.turn,size:p.squad.length,opponents:context.opponents,baseline,options:rows};
}
export function collectHorizon({seed=19101,count=6,variants=2,horizon=3}={}){
 const boards=[];let sourceRounds=0;
 for(let i=0;i<count;i++){
  const s=seed+i,m=attach(createMatch(startingTypes(s),s));draftPool(m);
  let recruitedBoard=false;
  while(m.phase!=='finished'&&m.round<=250){
   let sampled=false;
   while(m.phase==='draft'){
    const seat=m.draft.order[m.draft.turn],p=m.players[seat];
    const recruit=m.draft.pool.some(c=>c.kind==='unit')&&p.squad.length<3;
    const scheduled=m.round===1||(m.round+s)%3===0;
    const turn=(s+m.round)%m.draft.order.length;
    // Include real early recruitment offers, then rotate through early,
    // middle and last pickers. At most one board per source round.
    if(!sampled&&((!recruitedBoard&&m.round<=5&&recruit)||(scheduled&&m.draft.turn===turn))){
     boards.push(sampleHorizonBoard(m,seat,{variants,horizon}));sampled=true;
     if(recruit)recruitedBoard=true;
    }
    pick(m);
   }
   combat(m);sourceRounds++;
  }
  assert.equal(m.phase,'finished');
 }
 return {seed,count,variants,horizon,sourceRounds,boards};
}
export function summarizeHorizon(boards,models=HORIZON_MODELS){
 const modes=['profile',...HORIZON_POLICIES],summary=Object.fromEntries(modes.map(k=>[k,{utility:0,hpSaved:0,recruits:0,replacements:0}]));
 const top=(os,score)=>os.reduce((a,b)=>score(b)>score(a)?b:a);
 let options=0,simulations=0,recruitBoards=0,replaceBoards=0,oracle=0;
 for(const b of boards){
  options+=b.options.length;
  simulations+=b.baseline.reduce((n,x)=>n+x.actual,0)+b.options.reduce((n,o)=>n+o.outcomes.reduce((q,x)=>q+x.actual,0),0);
  recruitBoards+=Number(b.options.some(o=>o.structure.recruit));
  replaceBoards+=Number(b.options.some(o=>o.structure.replace));
  oracle+=top(b.options,o=>o.utility).utility;
  for(const mode of modes){
   const o=top(b.options,o=>{
    if(mode==='profile')return o.profile;
    const parts=horizonParts({mode,profile:{score:o.profile,parts:[{reason:'Profile',points:o.profile}]},
     neutral:{score:o.profile-o.personalityTilt},features:o.features,structure:o.structure,models});
    return parts.reduce((n,p)=>n+p.points,0);
   });
   const r=summary[mode];r.utility+=o.utility;r.hpSaved+=o.hpSaved;r.recruits+=Number(o.structure.recruit);r.replacements+=Number(o.structure.replace);
  }
 }
 return {boards:boards.length,options,simulations,recruitBoards,replaceBoards,oracle,summary};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const [seed='19101',count='6',variants='2',horizon='3']=process.argv.slice(2);
 const r=collectHorizon({seed:Number(seed),count:Number(count),variants:Number(variants),horizon:Number(horizon)});
 console.log(JSON.stringify(r));
}
