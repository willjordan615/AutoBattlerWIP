// Compare identical utilities on matched production rosters. Real builds are
// obtained from shared drafts using the validated full-strength Horizon Hybrid.
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {catalog,createMatch,draftPool,assign,canEquip,beginCombat,completeCombat,rankRound} from '../src/headless.js';
import {chooseCpuDraft} from '../src/draft-ai.js';
import {CHASSIS,ARENAS,STEP,makeChassis,spawn,tick,teamPercent} from '../src/simulation.js';
const types=Object.keys(CHASSIS),modes=['off','legacy','selected','balanced'];
export const SELECTED_POLICIES=Object.freeze({dash:'revised',dodge:'patient',backstep:'extended',flank:'revised',intercept:'patient'});
function equip(players,seat,slot,key,copies){
 const card={...catalog.find(c=>c.key===key&&c.kind==='utility'),uid:'utility-audit'};
 assert.ok(card.key);
 const unit=players[seat].squad[slot];
 while((unit.mods[key]||0)<copies){
  if(!canEquip(unit,card))throw Error('Unexpected illegal utility '+key);
  assign({players,phase:'draft',draft:{pool:[card],originalPool:[card],order:[seat],turn:0,picks:[]}},seat,card.uid,slot,0);
 }
}
function resolve(b){
 for(let i=0;i<900;i++)if(tick(b,STEP)!==null)return;
 throw Error('Battle failed to finish');
}
function fixtures(key,seed,scenario){
 const out=[];
 if(scenario==='bare'){
  for(const type of types)for(const size of [1,2,3])for(const teams of [2,4]){
   if(key==='intercept'&&size===1)continue;
   const players=Array.from({length:teams},(_,i)=>({hp:100,streak:0,squad:Array.from({length:size},(_,j)=>makeChassis(types[(types.indexOf(type)+i+j)%3]))}));
   out.push({players,seat:0,slot:0,type,round:1,seed,arena:ARENAS[seed%ARENAS.length],copies:1});
  }
  return out;
 }
 const m=createMatch(types.concat(types[seed%3]),seed);draftPool(m);
 while(m.phase!=='finished'&&m.round<=8){
  while(m.phase==='draft'){
   const seat=m.draft.order[m.draft.turn],choice=chooseCpuDraft(m,seat,{policy:'horizonBlend'});
   assign(m,seat,choice.card.uid,choice.chassisIndex,choice.passiveSlot,choice);
  }
  if([3,6,8].includes(m.round)){
   for(const type of types){
    const candidates=m.players.flatMap((p,seat)=>p.hp<=0||key==='intercept'&&p.squad.length<2?[]:p.squad.map((u,slot)=>({u,seat,slot}))).filter(x=>x.u.type===type);
    if(!candidates.length)continue;
    const {seat,slot}=candidates[(seed+m.round)%candidates.length];
    const players=structuredClone(m.players),copies=scenario==='stacked'?2:Math.max(1,players[seat].squad[slot].mods[key]||0);
    out.push({players,seat,slot,type,round:m.round,seed:m.seed+m.round*991,arena:ARENAS[(m.round-1)%ARENAS.length],previous:m.lastSpawnSlots,copies,synergy:scenario==='followthrough'});
   }
  }
  const b=beginCombat(m);b.mobilityTimingExperiment={key:'all',mode:'legacy'};resolve(b);completeCombat(m,b);
 }
 return out;
}
function trial(f,key,mode){
 const players=structuredClone(f.players);equip(players,f.seat,f.slot,key,f.copies);
 if(f.synergy){
  const unit=players[f.seat].squad[f.slot],card={...catalog.find(c=>c.key==='followthrough'),uid:'synergy-audit'};
  assert.ok(card.key);
  if(!unit.mods.followthrough){assert.ok(canEquip(unit,card));assign({players,phase:'draft',draft:{pool:[card],originalPool:[card],order:[f.seat],turn:0,picks:[]}},f.seat,card.uid,f.slot);}
 }
 const b=spawn(players,f.arena,f.seed,f.round,f.previous);
 const u=b.units.find(x=>x.owner===f.seat&&x.id===f.seat*100+f.slot);
 assert.ok(u);
 b.moduleTelemetry={};b.mobilityTimingExperiment={key,id:u.id,mode:mode==='selected'?SELECTED_POLICIES[key]:mode};
 let activations=0,pending=[],observed=0,followedByAttack=0,followedByDamage=0,damageTakenAfter=0;
 for(let i=0;i<900;i++){
  const end=tick(b,STEP);
  const n=b.moduleTelemetry[u.id]?.[key]?.activations||0;
  if(n>activations){pending.push({time:b.time,attacks:u.combatStats.attacks,damage:u.combatStats.damage,taken:u.combatStats.damageTaken});activations=n;}
  for(const p of pending.filter(p=>b.time-p.time>=.65)){
   observed++;followedByAttack+=Number(u.combatStats.attacks>p.attacks);followedByDamage+=Number(u.combatStats.damage>p.damage);damageTakenAfter+=u.combatStats.damageTaken-p.taken;
  }
  pending=pending.filter(p=>b.time-p.time<.65);
  if(end!==null)break;
 }
 const ranking=rankRound({players,seed:f.seed,round:f.round},b);
 const a=b.moduleTelemetry[u.id]?.[key]||{};
 return {win:Number(ranking[0]===f.seat),placement:ranking.indexOf(f.seat)+1,
  teamHp:teamPercent(b,f.seat),teamDamage:b.damageDealt[f.seat],damage:u.combatStats.damage,
  taken:u.combatStats.damageTaken,attacks:u.combatStats.attacks,survival:Number(u.hp>0),timeout:Number(b.time>=30-1e-6),
  activations,observed,followedByAttack,followedByDamage,damageTakenAfter,distance:a.distance||0,cancelledWindups:a.cancelledWindups||0,evaded:u.combatStats.evaded||0,bonusAttacks:a.bonusAttacks||0,followthroughActivations:u.combatStats.followthrough||0,followthroughBonus:u.combatStats.followthroughBonus||0,escapeActivations:a.escapeActivations||0,predictedDamageAvoided:a.predictedDamageAvoided||0};
}
export function audit({key,scenario='bare',seed=24101,seeds=8}={}){
 const groups={},totals=Object.fromEntries(modes.map(m=>[m,{}]));let n=0;
 const add=(a,b)=>{for(const [k,v] of Object.entries(b))a[k]=(a[k]||0)+v;};
 for(let i=0;i<seeds;i++)for(const f of fixtures(key,seed+i,scenario)){
  const group=groups[f.type]||={n:0,totals:Object.fromEntries(modes.map(m=>[m,{}]))};
  group.n++;n++;
  for(const mode of modes){const r=trial(f,key,mode);add(totals[mode],r);add(group.totals[mode],r);}
 }
 assert.ok(n>0);
 const summarize=(t,n)=>Object.fromEntries(modes.map(m=>[m,Object.fromEntries(Object.entries(t[m]).map(([k,v])=>[k,Number((v/n).toFixed(5))]))]));
 return {key,scenario,seed,seeds,pairedRounds:n,simulations:n*modes.length,totals,means:summarize(totals,n),byType:Object.fromEntries(Object.entries(groups).map(([type,g])=>[type,{n:g.n,means:summarize(g.totals,g.n)}]))};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const [key,scenario='bare',seed='24101',seeds='8']=process.argv.slice(2);
 console.log('TIMING_SUMMARY '+JSON.stringify(audit({key,scenario,seed:Number(seed),seeds:Number(seeds)})));
}
