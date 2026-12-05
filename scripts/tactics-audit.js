// Matched-seed targeting audit; no production behavior or RNG changes.
// node scripts/tactics-audit.js [seeds=2] [seed=6101] [comma-separated module keys]
import {CHASSIS,ARENAS,STEP,spawn,tick,makeChassis,teamPercent} from '../src/simulation.js';
import {TARGET_MODULES,TARGET_STAT_BONUSES} from '../src/engine/module-registry.js';
import {rankRound} from '../src/headless.js';
import {pathToFileURL} from 'node:url';

const TYPES=Object.keys(CHASSIS);
const KEYS=Object.keys(TARGET_MODULES);
const pct=(n,d)=>d?100*n/d:0;
const average=(n,d)=>d?n/d:0;
export function tacticsFixture({key,type,size,teams,seed,stacks=1,arm='control',standings='spread'}){
 if(!TARGET_MODULES[key])throw Error('Unknown targeting module: '+key);
 if(!TYPES.includes(type)||![1,2,3].includes(size)||![2,3,4].includes(teams))throw Error('Invalid roster');
 if(!['control','stats','module'].includes(arm)||!['spread','even'].includes(standings))throw Error('Invalid audit arm');
 const opponents=[12,48,92];
 const players=Array.from({length:teams},(_,i)=>({
  name:'P'+i,hp:standings==='even'?100:i===0?60:opponents[(i-1+seed%3)%3],
  streak:0,squad:Array.from({length:size},(_,j)=>makeChassis(TYPES[(TYPES.indexOf(type)+i+j)%TYPES.length]))
 }));
 const ch=players[0].squad[0];
 if(arm==='module')for(const [k,v] of Object.entries(TARGET_MODULES[key]))ch.weights[k]=(ch.weights[k]||0)+v*stacks;
 if(arm!=='control')for(const [k,v] of Object.entries(TARGET_STAT_BONUSES[key]||{}))ch.mods[k]=(ch.mods[k]||0)+v*stacks;
 const round=6+seed%3,arena=ARENAS[seed%ARENAS.length];
 return {players,round,arena,seed};
}
export function tacticsTrial(options){
 const {players,round,arena,seed}=tacticsFixture(options);
 const battle=spawn(players,arena,seed,round);
 // Keep aggregate decision counters but avoid retaining large per-tick samples.
 battle.decisionAudit={interval:1000000,limit:1};
 for(let i=0;i<900;i++)if(tick(battle,STEP)!==null)break;
 const u=battle.units.find(x=>x.id===0),c=battle.decisionAudit.units?.[0]?.counts||{};
 const ranking=rankRound({players,seed,round},battle);
 const frames=c.actionFrames||0;
 return {placement:ranking.indexOf(0)+1,win:Number(ranking[0]===0),teamHp:teamPercent(battle,0),
  damage:u.combatStats.damage,damageTaken:u.combatStats.damageTaken,attacks:u.combatStats.attacks,
  survival:Number(u.hp>0),timeout:Number(battle.time>=30-1e-6),
  actionFrames:frames,accessFrames:c.anyAccess||0,chosenAccessFrames:c.chosenAccess||0,
  // Conditional on a usable target existing; not all inaccessible movement is bad.
  missedAccessPct:pct(c.alternateAccessOnly||0,c.anyAccess||0),
  idleWithoutAccessPct:pct(c.idleWithoutAccess||0,frames),
  switchPer100Frames:pct(c.actionSwitches||0,frames),
  intentDisagreementPct:pct(c.intentActionDisagreements||0,c.actionCalls||0),
  exposedRetargets:u.exposedRetargets||0,engagementRecoveries:u.engagementRecoveries||0};
}
export function auditTactics({keys=KEYS,seeds=2,seed=6101,sizes=[1,3],teams=[2,4],standings=['even','spread'],stackCounts=[1]}={}){
 if(!Number.isInteger(seeds)||seeds<1||!Number.isInteger(seed)||seed<0)throw Error('Invalid seeds');
 const rows=[];
 for(const key of keys)for(const type of TYPES)for(const size of sizes)for(const teamCount of teams)for(const profile of standings)for(const stacks of stackCounts){
  if(size===1&&key==='guardian')continue;
  const row={key,type,size,teams:teamCount,standings:profile,stacks,n:0,control:{},module:{},delta:{},preferenceDelta:{}};
  const hasStats=Object.keys(TARGET_STAT_BONUSES[key]||{}).length>0;
  for(let i=0;i<seeds;i++){
   const args={key,type,size,teams:teamCount,standings:profile,stacks,seed:seed+i};
   const a=tacticsTrial({...args,arm:'control'}),b=tacticsTrial({...args,arm:'module'});
   const statOnly=hasStats?tacticsTrial({...args,arm:'stats'}):a;
   row.n++;
   for(const k of Object.keys(a)){
    row.control[k]=(row.control[k]||0)+a[k];
    row.module[k]=(row.module[k]||0)+b[k];
    row.delta[k]=(row.delta[k]||0)+b[k]-a[k];
    row.preferenceDelta[k]=(row.preferenceDelta[k]||0)+b[k]-statOnly[k];
   }
  }
  for(const group of ['control','module','delta','preferenceDelta'])for(const k of Object.keys(row[group]))row[group][k]=average(row[group][k],row.n);
  rows.push(row);
 }
 return {config:{keys,seeds,seed,sizes,teams,standings,stackCounts},pairedRounds:rows.reduce((n,r)=>n+r.n,0),rows};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const [n,s,k]=process.argv.slice(2);
 console.log(JSON.stringify(auditTactics({seeds:Number(n||2),seed:Number(s||6101),keys:k?k.split(','):KEYS}),null,2));
}
