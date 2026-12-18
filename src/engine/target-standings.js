// Match standings are read once per synchronous selection, preserving all
// original team sums and opponent eligibility. Public diagnostics stay exact.
import {placementRisk,teamPercent} from './round.js?v=engine-360-r16';

// Opt-in and bounded; neutral when there is only one opposing team.
export function standingsFeatures(state,u,e){
 const result={matchElimination:0,roundElimination:0,underdog:0};
 const players=state.players,w=u.chassis.weights;
 if(!players||!(w.matchElimination||w.roundElimination||w.underdog))return result;
 const active=players.filter(p=>p.hp>0).length;
 const owners=[...new Set(state.units.filter(a=>a.hp>0).map(a=>a.owner))];
 const opponents=owners.filter(i=>i!==u.owner&&players[i]?.hp>0);
 if(active<3||opponents.length<2||!opponents.includes(e.owner))return result;
 if(w.matchElimination)result.matchElimination=placementRisk(players[e.owner],state.round||1,owners.length,active);
 if(w.roundElimination)result.roundElimination=(1-teamPercent(state,e.owner));
 if(w.underdog){
  const hps=opponents.map(i=>players[i].hp);
  result.underdog=(players[e.owner].hp-Math.min(...hps))/Math.max(20,Math.max(...hps)-Math.min(...hps));
 }
 return result;
}
export function createStandingEvaluator(state,u){
 const players=state.players,w=u.chassis.weights,neutral={matchElimination:0,roundElimination:0,underdog:0};
 if(!players||!(w.matchElimination||w.roundElimination||w.underdog))return ()=>neutral;
 // Compute roster and HP aggregates only when a real candidate needs them.
 let prepared=false,active,owners,opponents,minHP,maxHP,totals;
 const cache=new Map();
 function prepare(){
  prepared=true;active=players.filter(p=>p.hp>0).length;
  const living=new Set();totals=w.roundElimination?new Map():null;
  for(const a of state.units){
   if(a.hp>0)living.add(a.owner);
   if(totals&&a.summonedBy==null){
    let row=totals.get(a.owner);if(!row){row={hp:0,max:0};totals.set(a.owner,row);}
    row.max+=a.maxHp;row.hp+=Math.max(0,a.hp);
   }
  }
  owners=living.size;opponents=new Set([...living].filter(i=>i!==u.owner&&players[i]?.hp>0));
  if(w.underdog){minHP=Infinity;maxHP=-Infinity;for(const i of opponents){minHP=Math.min(minHP,players[i].hp);maxHP=Math.max(maxHP,players[i].hp);}}
 }
 return e=>{
  if(!prepared)prepare();
  if(active<3||opponents.size<2||!opponents.has(e.owner))return neutral;
  if(cache.has(e.owner))return cache.get(e.owner);
  const row=totals?.get(e.owner),result={...neutral};
  if(w.matchElimination)result.matchElimination=placementRisk(players[e.owner],state.round||1,owners,active);
  if(w.roundElimination)result.roundElimination=Number.isNaN(e.owner)?1:1-(row?.max?row.hp/row.max:0);
  if(w.underdog)result.underdog=(players[e.owner].hp-minHP)/Math.max(20,maxHP-minHP);
  cache.set(e.owner,result);return result;
 };
}
