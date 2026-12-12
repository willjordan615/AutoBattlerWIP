// Shared deterministic Champions Arena replay contract. No draft and no match HP progression.
import {ARENAS,STEP,spawn,tick,teamPercent} from './simulation.js?v=engine-360-r16';
export const CHAMPION_RULESET='engine-360-r16-champions-1';
export const ROUND_SLOT_MS=32000,SERIES_SLOT_MS=ROUND_SLOT_MS*3,CHAMPION_LANES=10;
export function roundRobin(size,lanes=CHAMPION_LANES){
 if(!Number.isInteger(size)||size<2||size>100||!Number.isInteger(lanes)||lanes<1||lanes>50)throw Error('Invalid tournament size or lanes');
 const wheel=Array.from({length:size},(_,i)=>i);if(size%2)wheel.push(-1);
 const out=[];let offset=0;
 for(let r=0;r<wheel.length-1;r++){
  let n=0;
  for(let i=0;i<wheel.length/2;i++){
   const a=wheel[i],b=wheel[wheel.length-1-i];if(a<0||b<0)continue;
   out.push({index:out.length,round:r+1,lane:n%lanes,offsetMs:offset+Math.floor(n/lanes)*SERIES_SLOT_MS,a,b});n++;
  }
  offset+=Math.ceil(n/lanes)*SERIES_SLOT_MS;
  wheel.splice(1,0,wheel.pop());
 }
 return {series:out,durationMs:offset};
}
export function championBattle(teams,round){
 const players=teams.map(t=>({name:t.name,hp:100,squad:structuredClone(t.squad),streak:0}));
 return spawn(players,ARENAS[round.arena],round.seed,round.number,round.previousSlots||null);
}
export function championRoundWinner(battle,tieSeat){
 const alive=[0,1].map(owner=>battle.units.some(u=>u.owner===owner&&u.hp>0));
 if(alive[0]!==alive[1])return alive[0]?0:1;
 // Same timeout priority as ordinary matches: damage, then surviving HP.
 const diff=(battle.damageDealt[0]-battle.damageDealt[1])||(teamPercent(battle,0)-teamPercent(battle,1));
 return diff===0?tieSeat:diff>0?0:1;
}
export function simulateChampionSeries(teams,seed){
 const rounds=[],wins=[0,0];let previousSlots=null;
 for(let i=0;i<3&&Math.max(...wins)<2;i++){
  const round={number:i+1,arena:((seed>>>0)+i)%ARENAS.length,seed:(seed+Math.imul(i+1,2654435761))>>>0,previousSlots,tieSeat:((seed>>>0)+i)%2};
  const battle=championBattle(teams,round);
  for(let n=0;n<900;n++){const done=tick(battle,STEP);battle.events.length=0;battle.visualEvents.length=0;if(done!==null)break;}
  previousSlots=battle.spawnSlots.slice();
  const winner=championRoundWinner(battle,round.tieSeat);wins[winner]++;
  rounds.push({...round,winner,ticks:battle.tick});
 }
 return {rounds,wins,winner:wins[0]===2?0:1};
}
