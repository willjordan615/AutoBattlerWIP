// Server-side award rules. These describe completed matches, not player-submitted claims.
import {summarizeMatch} from '../src/match-summary.js';
export const QUICK_VICTORY_ROUNDS=8,ROUND_STREAK_MIN=5,QUICK_EXIT_ROUNDS=5;
export const ACHIEVEMENT_KINDS=Object.freeze(['victory','close-victory','round-streak','solo-victory','mono-victory','mixed-victory','flawless-victory','comeback','quick-exit','off-meta','long-victory']);
const TYPES=['bruiser','rogue','ranged'];
export function compositionKey(squad){
 if(!Array.isArray(squad)||squad.length<1||squad.length>3||squad.some(c=>!TYPES.includes(c?.type)))return null;
 return TYPES.map(type=>squad.filter(c=>c.type===type).length).join('');
}
export function matchAchievements(match,seat,{uncommon=false}={}){
 if(match.phase!=='finished'||!match.players[seat])return [];
 const report=summarizeMatch(match,seat),player=match.players[seat],history=match.history||[],out=[];
 const add=(kind,value)=>out.push({kind,value});
 if(report.placement===1&&report.totalRounds>0){
  if(report.totalRounds<=QUICK_VICTORY_ROUNDS)add('victory',report.totalRounds);
  if(player.hp===1)add('close-victory',1);
  if(player.hp===100)add('flawless-victory',100);
  if(player.squad?.length===1)add('solo-victory',report.totalRounds);
  if(player.squad?.length===3){
   const types=new Set(player.squad.map(c=>c.type));
   if(types.size===1)add('mono-victory',TYPES.indexOf(player.squad[0].type)+1);
   if(types.size===3)add('mixed-victory',report.totalRounds);
  }
  if(uncommon)add('off-meta',report.totalRounds);
  if(report.totalRounds>=16)add('long-victory',report.totalRounds);
  if(history.some(r=>r.round>=3&&r.remaining[seat]>0&&r.remaining.filter(hp=>hp>0).length>=3&&r.remaining.every((hp,i)=>i===seat||hp===0||hp>r.remaining[seat])))add('comeback',report.totalRounds);
 }
 if(report.placement===4&&report.rounds>0&&report.rounds<=QUICK_EXIT_ROUNDS)add('quick-exit',report.rounds);
 let streak=0,best=0;
 for(const round of history){streak=round.ranking[0]===seat?streak+1:0;best=Math.max(best,streak);}
 if(best>=ROUND_STREAK_MIN)add('round-streak',best);
 return out;
}
