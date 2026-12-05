// Matched-seed targeting audit; no production behavior or RNG changes.
// node scripts/tactics-audit.js [seeds=2] [seed=6101] [comma-separated module keys]
import {CHASSIS,ARENAS,STEP,spawn,tick,makeChassis,teamPercent} from '../src/simulation.js';
import {TARGET_MODULES,TARGET_STAT_BONUSES} from '../src/engine/module-registry.js';
import {rankRound,catalog,assign} from '../src/headless.js';
import {pathToFileURL} from 'node:url';

const TYPES=Object.keys(CHASSIS);
const KEYS=Object.keys(TARGET_MODULES);
// Hypotheses, not live cards. These only test compound weight adjustments;
// richer conditional awareness will need separate engine experiments.
export const TACTICS_CANDIDATES=Object.freeze({
 combatSense:{damage:1.5,distance:.5,preferredRange:.5},
 finisher:{kill:1.4,damage:1.1,distance:.35},
 vanguard:{protection:1.1,allyProximity:.7,damage:.8},
 skirmisher:{preferredRange:1.2,safety:.55,damage:.9},
 coordinator:{allyProximity:1.0,protection:.55,damage:1.0},
 survivor:{safety:1.0,damage:.9,preferredRange:.55},
 strategist:{matchElimination:.55,roundElimination:.55,kill:.6,damage:1.1},
 deliberation:{},
 adaptive:{damage:1.1,preferredRange:.6,safety:.4},
 tempo:{damage:1.1,preferredRange:.6,safety:.4}
});
export const MANEUVER_PROFILES=Object.freeze({
 deliberation:{hold:true,retreat:true,regroup:true},
 adaptive:{hold:true,retreat:true,regroup:true},
 tempo:{hold:true,retreat:true,regroup:true,tempo:true},
 combatSense:{hold:true},
 vanguard:{hold:true,retreat:true,regroup:true},
 skirmisher:{hold:true,retreat:true},
 survivor:{hold:true,retreat:true,regroup:true}
});
// Fractional existing stats: modest supplements, not final balance values.
export const HYBRID_BONUSES=Object.freeze({vanguard:{hp:.35},coordinator:{hp:.15,damage:.25},adaptive:{rate:.30},combatSense:{damage:.35},skirmisher:{speed:.25},tempo:{rate:.30}});
export const TACTICS_REFERENCES=['disengage','followthrough','burning','resolve','dash','dodge','regen','bruiser','rogue','ranged'];
const pct=(n,d)=>d?100*n/d:0;
const average=(n,d)=>d?n/d:0;
function auditAssign(players,seat,key,slot=0){
 const card=catalog.find(c=>c.key===key);
 if(!card)throw Error('Unknown draft key '+key);
 const offer={...card,uid:'audit'};
 const match={players,phase:'draft',draft:{order:[seat],turn:0,pool:[offer],originalPool:[offer],picks:[]}};
 assign(match,seat,offer.uid,slot);
}
export function tacticsFixture({key,type,size,teams,seed,stacks=1,arm='control',standings='spread',build='bare'}){
 if(!TARGET_MODULES[key]&&!TACTICS_CANDIDATES[key]&&!TACTICS_REFERENCES.includes(key))throw Error('Unknown audit key: '+key);
 if(!TYPES.includes(type)||![1,2,3].includes(size)||![2,3,4].includes(teams))throw Error('Invalid roster');
 if(!['control','stats','module','candidate','weights','reference','hybrid','hybridStats','conditionalUtility','impulseUtility'].includes(arm)||!['spread','even'].includes(standings)||!['bare','developed'].includes(build))throw Error('Invalid audit arm');
 const opponents=[12,48,92];
 const players=Array.from({length:teams},(_,i)=>({
  name:'P'+i,hp:standings==='even'?100:i===0?60:opponents[(i-1+seed%3)%3],
  streak:0,squad:Array.from({length:size},(_,j)=>makeChassis(TYPES[(TYPES.indexOf(type)+i+j)%TYPES.length]))
 }));
 // Fixed, diverse, legal background drafts. The intervention is always
 // the same extra pick (or picks) on the same focal fighter.
 if(build==='developed'){
  const loadouts=[['sunder','rally','dash'],['burning','velocity','backstep'],['precision','range','regen']];
  for(let seat=0;seat<teams;seat++){
   for(let slot=0;slot<size;slot++){
    const cards=loadouts[(seed+seat+slot)%loadouts.length];
    for(const card of cards)auditAssign(players,seat,card,slot);
   }
  }
 }
 const ch=players[0].squad[0];
 if(arm==='module'||arm==='candidate'||arm==='weights'||arm==='hybrid'){
  const profile=arm==='module'?TARGET_MODULES[key]:TACTICS_CANDIDATES[key];
  if(!profile)throw Error('Invalid profile '+key);
  for(const [k,v] of Object.entries(profile))ch.weights[k]=(ch.weights[k]||0)+v*stacks;
  if((arm==='candidate'||arm==='hybrid')&&MANEUVER_PROFILES[key])ch.tacticsExperiment={...MANEUVER_PROFILES[key]};
 }
 if(arm==='hybrid'||arm==='hybridStats'){
  for(const [k,v] of Object.entries(HYBRID_BONUSES[key]||{}))ch.mods[k]=(ch.mods[k]||0)+v*stacks;
 }
 if(arm==='reference'||arm==='conditionalUtility'||arm==='impulseUtility'){
  const card=catalog.find(c=>c.key===key);
  if(!card||!TACTICS_REFERENCES.includes(key)||card.kind==='unit'&&(size>=3||stacks!==1)||['resolve','regen'].includes(key)&&stacks!==1)throw Error('Invalid reference pick '+key);
  for(let i=0;i<stacks;i++)auditAssign(players,0,key);
  if(arm==='conditionalUtility'){
   if(!['disengage','followthrough'].includes(key))throw Error('Invalid conditional utility');
   ch.utilityExperiment={[key]:true};
  }
  if(arm==='impulseUtility'){
   if(key!=='followthrough')throw Error('Invalid impulse utility');
   ch.utilityExperiment={impulse:true};
  }
 }
 if(arm==='stats'||arm==='module')for(const [k,v] of Object.entries(TARGET_STAT_BONUSES[key]||{}))ch.mods[k]=(ch.mods[k]||0)+v*stacks;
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
  regularAttacks:u.combatStats.attacks-(u.combatStats.followthroughBonus||0),followthroughBonuses:u.combatStats.followthroughBonus||0,
  commitmentPct:pct(c['mode:commit']||0,c.actionFrames||0),
  teamDamage:battle.damageDealt[0],teamDamageTaken:battle.units.filter(x=>x.owner===0).reduce((n,x)=>n+x.combatStats.damageTaken,0),
  survival:Number(u.hp>0),timeout:Number(battle.time>=30-1e-6),
  actionFrames:frames,accessFrames:c.anyAccess||0,chosenAccessFrames:c.chosenAccess||0,
  // Conditional on a usable target existing; not all inaccessible movement is bad.
  missedAccessPct:pct(c.alternateAccessOnly||0,c.anyAccess||0),
  idleWithoutAccessPct:pct(c.idleWithoutAccess||0,frames),
  switchPer100Frames:pct(c.actionSwitches||0,frames),
  intentDisagreementPct:pct(c.intentActionDisagreements||0,c.actionCalls||0),
  deliberateHoldPct:pct(u.tacticsFrames?.hold||0,frames),deliberateRetreatPct:pct(u.tacticsFrames?.retreat||0,frames),
  holdPct:pct(c['mode:hold']||0,frames),forcedRetreatPct:pct(c['mode:retreat']||0,frames),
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
// Each row compares one legal draft opportunity against the identical
// no-pick encounter. Report both team and focal-fighter results: recruitment
// changes roster size and every squad member's stats, not just fighter zero.
export function benchmarkTactics({seeds=2,seed=7101,sizes=[1,2,3],teams=[2,4],standings=['spread'],keys=[...Object.keys(TACTICS_CANDIDATES),...TACTICS_REFERENCES]}={}){
 if(!Number.isInteger(seeds)||seeds<1||!Number.isInteger(seed)||seed<0)throw Error('Invalid seeds');
 const rows=[];
 for(const type of TYPES)for(const size of sizes)for(const teamCount of teams)for(const profile of standings){
  const controls=Array.from({length:seeds},(_,i)=>tacticsTrial({key:'hunter',type,size,teams:teamCount,standings:profile,seed:seed+i,arm:'control'}));
  for(const key of keys){
   const candidate=Object.hasOwn(TACTICS_CANDIDATES,key);
   if(size===1&&['vanguard','coordinator'].includes(key))continue;
   if(size===3&&TYPES.includes(key))continue;
   const row={key,kind:candidate?'tactics':'reference',type,size,teams:teamCount,standings:profile,n:seeds,delta:{},maneuverDelta:{}};
   for(let i=0;i<seeds;i++){
    const result=tacticsTrial({key,type,size,teams:teamCount,standings:profile,seed:seed+i,arm:candidate?'candidate':'reference'});
    const weightOnly=candidate&&MANEUVER_PROFILES[key]?tacticsTrial({key,type,size,teams:teamCount,standings:profile,seed:seed+i,arm:'weights'}):result;
    for(const k of Object.keys(result)){
     row.delta[k]=(row.delta[k]||0)+(result[k]-controls[i][k])/seeds;
     row.maneuverDelta[k]=(row.maneuverDelta[k]||0)+(result[k]-weightOnly[k])/seeds;
    }
   }
   rows.push(row);
  }
 }
 return {config:{seeds,seed,sizes,teams,standings,keys},pairedRounds:rows.reduce((n,r)=>n+r.n,0),rows};
}
// Independent validation: compare pure tactics, stat-only and hybrid arms
// against the identical no-pick state. Stacked comparisons also measure
// incremental value above a single pick; no second recruit at full capacity.
export function validateTactics({seeds=3,seed=9201,sizes=[1,2,3],teams=[2,4],build='developed',stacks=1,keys=Object.keys(HYBRID_BONUSES),types=TYPES}={}){
 if(!Number.isInteger(seeds)||seeds<1||!Number.isInteger(stacks)||stacks<1||stacks>2)throw Error('Invalid validation config');
 const rows=[];
 for(const type of types)for(const size of sizes)for(const teamCount of teams){
  const args={type,size,teams:teamCount,standings:'spread',build};
  const controls=Array.from({length:seeds},(_,i)=>tacticsTrial({...args,key:'hunter',arm:'control',seed:seed+i}));
  for(const key of keys){
   const candidate=Object.hasOwn(TACTICS_CANDIDATES,key);
   if(size===1&&['vanguard','coordinator'].includes(key))continue;
   if(TYPES.includes(key)&&(size===3||stacks!==1))continue;
   if(stacks>1&&['resolve','regen'].includes(key))continue;
   // Developed builds may already contain the selected utility/passive. Only
   // compare legal additional picks, using identical cases across all arms.
   const eligible=[];
   for(let i=0;i<seeds;i++){
    if(!candidate){
     try{tacticsFixture({...args,key,arm:'reference',stacks,seed:seed+i});}
     catch(e){if(/Illegal draft pick|cannot equip/.test(e.message))continue;throw e;}
    }
    eligible.push(i);
   }
   if(!eligible.length)continue;
   const arms=candidate?['candidate','hybridStats','hybrid']:['reference'];
   for(const arm of arms){
    const row={key,arm,type,size,teams:teamCount,build,stacks,n:eligible.length,delta:{},marginal:{}};
    for(const i of eligible){
     const trialArgs={...args,key,arm,seed:seed+i};
     const result=tacticsTrial({...trialArgs,stacks});
     const prev=stacks===2?tacticsTrial({...trialArgs,stacks:1}):controls[i];
     for(const k of Object.keys(result)){
      row.delta[k]=(row.delta[k]||0)+(result[k]-controls[i][k])/row.n;
      row.marginal[k]=(row.marginal[k]||0)+(result[k]-prev[k])/row.n;
     }
    }
    rows.push(row);
   }
  }
 }
 return {config:{seeds,seed,sizes,teams,build,stacks,keys,types},pairedRounds:rows.reduce((n,r)=>n+r.n,0),rows};
}
// Compare identical actual module picks with and without the new opportunity
// policy. All scenarios retain the same seed, background loadout and stack.
export function validateUtilityPolicy({key,seeds=6,seed=12401,sizes=[1,2,3],teams=[2,4],build='developed',stacks=1,types=TYPES}={}){
 if(!['disengage','followthrough'].includes(key))throw Error('Invalid utility policy key');
 const rows=[];
 for(const type of types)for(const size of sizes)for(const teamCount of teams){
  const row={key,type,size,teams:teamCount,build,stacks,n:0,automatic:{},conditional:{},policyDelta:{},impulse:{},impulseDelta:{}};
  for(let i=0;i<seeds;i++){
   const args={key,type,size,teams:teamCount,build,stacks,seed:seed+i,standings:'spread'};
   const base=tacticsTrial({...args,arm:'control'});
   const automatic=tacticsTrial({...args,arm:'reference'});
   const conditional=tacticsTrial({...args,arm:'conditionalUtility'});
   const impulse=key==='followthrough'?tacticsTrial({...args,arm:'impulseUtility'}):null;
   row.n++;
   for(const k of Object.keys(base)){
    row.automatic[k]=(row.automatic[k]||0)+automatic[k]-base[k];
    row.conditional[k]=(row.conditional[k]||0)+conditional[k]-base[k];
    row.policyDelta[k]=(row.policyDelta[k]||0)+conditional[k]-automatic[k];
    if(impulse){row.impulse[k]=(row.impulse[k]||0)+impulse[k]-base[k];row.impulseDelta[k]=(row.impulseDelta[k]||0)+impulse[k]-automatic[k];}
   }
  }
  for(const group of ['automatic','conditional','policyDelta','impulse','impulseDelta'])for(const k of Object.keys(row[group]))row[group][k]/=row.n;
  rows.push(row);
 }
 return {config:{key,seeds,seed,sizes,teams,build,stacks,types},pairedRounds:rows.reduce((n,r)=>n+r.n,0),rows};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const [n,s,k]=process.argv.slice(2);
 console.log(JSON.stringify(k==='benchmark'?benchmarkTactics({seeds:Number(n||2),seed:Number(s||7101)}):auditTactics({seeds:Number(n||2),seed:Number(s||6101),keys:k?k.split(','):KEYS}),null,2));
}
