// Round result presentation; match transitions remain in game.js.
import {CHASSIS,ARENAS} from '../simulation.js?v=engine-360-r16';
import {roundTeamLedger,activityText} from '../round-ledger.js?v=round-ledger-1';
import {renderMatchSummary} from '../match-summary.js?v=2026-12-18-movement-efficiency-6114';
// Only display a completed local replay of this exact round. Reconnecting
// clients still get authoritative results, never a fabricated final formation.
export function confirmedResultScene(battle,result){
 const confirmed=!!battle&&!!result&&battle.round===result.round&&Math.abs(battle.time-result.time)<1e-6;
 return {confirmed,battle:confirmed?battle:{round:result?.round||1,time:0,arena:ARENAS[((result?.round||1)-1)%ARENAS.length],units:[],zones:[],projectiles:[]}};
}
export function roundOutcome(result,seat){
 const placement=result.ranking.indexOf(seat);
 if(placement<0)return 'spectating';
 if(placement===0)return 'victory';
 if(result.remaining[seat]===0)return 'eliminated';
 return 'placed';
}
export function renderRoundResults({$,result,match,localSeat,COLORS,view,log,reset,playAgain}){
 $('resultDetails').open=false;$('matchActions').replaceChildren();
 const lines=result.ranking.map((i,rank)=>match.players[i].name+' #'+(rank+1)+' · -'+result.damage[i]+' HP'+(result.remaining[i]===0?' · Eliminated':''));
 $('results').replaceChildren();result.ranking.forEach((i,rank)=>{const row=document.createElement('div');row.className='placement-row';row.dataset.local=String(i===localSeat);row.dataset.rank=String(rank+1);const name=document.createElement('strong');name.textContent='#'+(rank+1)+' '+match.players[i].name;name.style.color=COLORS[i];const hp=document.createElement('span');hp.textContent='−'+result.damage[i]+' HP · '+result.remaining[i]+' left';row.append(name,hp);$('results').append(row)});lines.forEach(log);const headline=$('resultHeadline');headline.setAttribute('data-outcome',roundOutcome(result,localSeat));headline.replaceChildren();const placement=result.ranking.indexOf(localSeat);const h=document.createElement('strong');h.textContent=placement<0?'Spectating':(['1st','2nd','3rd','4th'][placement]+' place');const note=document.createElement('p');note.textContent='−'+result.damage[localSeat]+' match HP · '+result.remaining[localSeat]+' remaining';const reason=document.createElement('p');reason.className='muted';reason.textContent=result.time>=30-1e-6?'Time limit: surviving teams ranked by damage dealt, then remaining health.':'Combat ended with one or fewer surviving teams.';headline.append(h,note);if(result.time>=30-1e-6)headline.append(reason);
 const summary=$('roundSummary');summary.replaceChildren();
 const header=document.createElement('strong');header.textContent='Your squad · combat breakdown';summary.append(header);
 const team=roundTeamLedger(result,localSeat),own=team.fighters;
 if(team.ledgerVersion===1&&team.deployed){const outcome=document.createElement('p');outcome.className='muted';outcome.textContent=team.defeats+' defeats · '+team.deaths+' lost · '+team.survived+'/'+team.deployed+' fighters survived';headline.append(outcome);}
 const recap=document.createElement('div');recap.className='round-stat';const recapTitle=document.createElement('strong');recapTitle.textContent='Round '+result.round+' · '+team.survived+'/'+team.deployed+' fighters survived';const recapValues=document.createElement('span');recapValues.textContent=team.defeats+' defeats · '+team.deaths+' fighter deaths · '+team.healing+' HP restored';recap.append(recapTitle,recapValues);if(team.ledgerVersion===1)summary.append(recap);
 const fmt=n=>Math.round(n*10)/10;
 for(const u of own){
  const row=document.createElement('div');row.className='round-stat';
  const heading=document.createElement('strong');heading.textContent=(u.summonedBy!=null?'Withered · ':'')+CHASSIS[u.type].name+(u.summonedBy==null?' #'+(u.id%100+1):'');
  const values=document.createElement('span');
  values.textContent=fmt(u.damage)+' dealt · '+fmt(u.damageTaken)+' taken'+
   (u.shots?' · '+u.hits+' hits / '+u.shots+' shots':' · '+u.attacks+' attacks')+
   (u.wallHits?' · '+u.wallHits+' wall impacts':'')+
   (u.interceptions?' · '+u.interceptions+' interceptions':'')+
   (u.dodges?' · '+u.dodges+' dodge rolls':'')+
   (u.evaded?' · '+u.evaded+' attacks evaded':'')+
   (u.prevented?' · '+fmt(u.prevented)+' blocked':'')+
   (u.haste?' · '+u.haste+' haste':'')+
   (u.focus?' · '+u.focus+' focus':'')+
   (u.bulwark?' · '+u.bulwark+' bulwark':'')+
   (u.followthrough?' · '+u.followthrough+' follow-through advances ('+fmt(u.followthroughDistance)+' units)':'');
  const bar=document.createElement('div');bar.className='damage-bar';const fill=document.createElement('i');fill.style.width=(100*u.damage/Math.max(1,...own.map(x=>x.damage)))+'%';bar.append(fill);row.append(heading,bar,values);
  if(Number.isFinite(u.survivalSeconds)){const outcome=document.createElement('span');outcome.textContent=(u.survived?'Survived':'Defeated')+' · '+fmt(u.survivalSeconds)+'s · '+(u.defeats||0)+' defeats · '+fmt(u.healing||0)+' HP restored'+(u.shieldAbsorbed?' · '+fmt(u.shieldAbsorbed)+' shield absorbed':'');row.append(outcome);}
  for(const line of activityText(u.moduleActivity)){const detail=document.createElement('small');detail.className='muted';detail.textContent=line;row.append(detail);}
  const bonus=Object.entries(u.moduleDamage||{}).filter(([,damage])=>damage>0.05).sort((a,b)=>b[1]-a[1]);
  if(bonus.length){
   const detail=document.createElement('small');detail.className='muted';
   detail.textContent='Module damage: '+bonus.map(([name,value])=>name+' '+fmt(value)).join(' · ');
   row.append(detail);
  }
  const delivery=Object.entries(u.moduleHits||{}).filter(([,damage])=>damage>0.05).sort((a,b)=>b[1]-a[1]);
  if(delivery.length){
   const detail=document.createElement('small');detail.className='muted';
   detail.textContent='Delivery-enabled hits (overlapping): '+delivery.map(([name,value])=>name+' '+fmt(value)).join(' · ');
   row.append(detail);
  }
  summary.append(row);
 }
 const totals=document.createElement('div');totals.className='round-team-totals';
 totals.textContent='Team damage · '+match.players.map((player,index)=>{
  const amount=result.combatReport.filter(u=>u.owner===index).reduce((sum,u)=>sum+u.damage,0);
  return player.name+' '+fmt(amount);
 }).join(' · ');
 summary.append(totals);
 if(view==='over'){
  const roundRecap=Array.from(summary.children);
  headline.setAttribute('data-outcome',match.players[localSeat]?.hp>0?'victory':'placed');
  renderMatchSummary({headline,results:$('results'),summary,actionsRoot:$('matchActions'),match,seat:localSeat,colors:COLORS,chassis:CHASSIS,onMenu:reset,onReplay:playAgain});
  const details=document.createElement('details');const label=document.createElement('summary');label.textContent='Final round breakdown';details.append(label,...roundRecap);summary.append(details);
 }
}
