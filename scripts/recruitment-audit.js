// Read-only deterministic diagnostics using actual production pool and native draft policy.
import {pathToFileURL} from 'node:url';
import {catalog,createMatch,draftPool,legal,assign,fight} from '../src/headless.js';
import {chooseCpuDraft} from '../src/draft-ai.js';
import {draftTarget} from '../server/agent-draft.js';
const count=()=>({turns:0,offered:0,recruited:0,replaced:0,upgraded:0});
export function auditOffers(samples=2000){
 let boards=0,withRecruit=0,recruits=0;const seats=Array.from({length:4},count);
 for(let seed=1;seed<=samples;seed++){
  const m=createMatch(undefined,Math.imul(seed,0x9e3779b9)>>>0);draftPool(m);boards++;const n=m.draft.pool.filter(c=>c.kind==='unit').length;
  withRecruit+=Number(n>0);recruits+=n;
  while(m.phase==='draft'){const i=m.draft.order[m.draft.turn],p=m.players[i],r=seats[m.draft.turn];r.turns++;r.offered+=Number(m.draft.pool.some(c=>c.kind==='unit'&&legal(p,c)));
   const pick=chooseCpuDraft(m,i);r.recruited+=Number(pick.card.kind==='unit');assign(m,i,pick.card.uid,pick.chassisIndex,pick.passiveSlot,pick);
  }
 }
 return {catalog:catalog.length,boards,boardsWithRecruit:withRecruit,recruits,seats};
}
export function auditMatches(samples=24,maxRounds=40){
 const byRoundSize={},finalSize={},pickCounts=count();let completed=0,unfinished=0;
 for(let seed=1;seed<=samples;seed++){
  const m=createMatch(undefined,Math.imul(seed,0x9e3779b9)>>>0);draftPool(m);
  while(m.phase!=='finished'&&m.round<=maxRounds){
   while(m.phase==='draft'){
    const i=m.draft.order[m.draft.turn],p=m.players[i];pickCounts.turns++;
    pickCounts.offered+=Number(m.draft.pool.some(c=>c.kind==='unit'&&legal(p,c)));
    const d=chooseCpuDraft(m,i),o=draftTarget(p.squad,d.card,d.chassisIndex,d.passiveSlot);
    pickCounts.recruited+=Number(d.card.kind==='unit');pickCounts.replaced+=Number(o?.action==='replace');pickCounts.upgraded+=Number(o?.action==='upgrade');
    assign(m,i,d.card.uid,d.chassisIndex,d.passiveSlot,d);
   }
   const round=m.round,sizes=m.players.map(p=>p.hp>0?p.squad.length:0);
   const r=fight(m);
   for(let i=0;i<sizes.length;i++)if(sizes[i]){const k=round+':'+sizes[i],v=byRoundSize[k]??={observations:0,wins:0,hpLost:0};v.observations++;v.wins+=Number(r.ranking[0]===i);v.hpLost+=r.damage[i];}
  }
  if(m.phase!=='finished'){unfinished++;continue;}completed++;
  for(const [i,p] of m.players.entries()){const v=finalSize[p.squad.length]??={players:0,wins:0};v.players++;v.wins+=Number(m.lastRanking[0]===i);}
 }
 return {completed,unfinished,pickCounts,byRoundSize,finalSize,note:'Associations, not causal effects; same-round groups equalize draft opportunities, not exact build strength. Final sizes reflect survival and recruitment selection.'};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){const n=Number(process.argv[2]??2000),matches=Number(process.argv[3]??24);if(!Number.isSafeInteger(n)||n<1||n>20000||!Number.isSafeInteger(matches)||matches<0||matches>200)throw Error('Usage: recruitment-audit.js [boards 1-20000] [matches 0-200]');console.log(JSON.stringify({offers:auditOffers(n),matches:matches?auditMatches(matches):null},null,2));}
