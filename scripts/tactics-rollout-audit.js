// Actual production-card integration audit. Match all random inputs and use
// real draft assignment. Compare marginal value, stat-only alternatives and
// the response to opposing strategies. No runtime Monte Carlo.
import {catalog,assign,rankRound,TACTIC_MODULES,TACTIC_DEFINITIONS} from '../src/headless.js';
import {CHASSIS,makeChassis,spawn,tick,ARENAS,STEP,teamPercent} from '../src/simulation.js';
import {pathToFileURL} from 'node:url';
const types=Object.keys(CHASSIS);
const loadouts=[['sunder','rally','dash'],['burning','velocity','backstep'],['precision','range','regen']];
function equip(players,seat,slot,key){
 const candidate=TACTIC_DEFINITIONS[key];
 const card=catalog.find(c=>c.key===key)||(candidate?{kind:'target',key,name:'Tactics: '+candidate.name}:null);
 if(!card)throw Error('Unknown audit card '+key);
 const offer={...card,uid:'audit'};
 const m={players,phase:'draft',draft:{pool:[offer],originalPool:[offer],order:[seat],turn:0,picks:[]}};
 assign(m,seat,offer.uid,slot);
}
export function trial({key,type,size,teams,seed,stacks=1,build='developed',opposition='normal',arm='control'}){
 const players=Array.from({length:teams},(_,i)=>({hp:i===0?60:100,streak:0,squad:Array.from({length:size},(_,j)=>makeChassis(types[(types.indexOf(type)+i+j)%3]))}));
 if(build==='developed')for(let i=0;i<teams;i++)for(let j=0;j<size;j++)for(const card of loadouts[(seed+i+j)%3])equip(players,i,j,card);
 // Formation/pressure counterfactuals add two real existing module picks
 // to the opposing roster, not a hidden stat handicap.
 if(opposition!=='normal')for(let i=1;i<teams;i++){
  const cards=opposition==='disruption'?['followthrough','disruption']:opposition==='reach'?['range','dash']:['area','hazardous'];
  for(const card of cards)equip(players,i,0,card);
 }
 if(arm==='tactic')for(let i=0;i<stacks;i++)equip(players,0,0,key);
 if(arm==='stats')for(const [k,v] of Object.entries(TACTIC_DEFINITIONS[key].stats))players[0].squad[0].mods[k]+=v*stacks;
 const round=6+seed%3,b=spawn(players,ARENAS[seed%ARENAS.length],seed,round);
 if(arm==='legacyBaseline')b.baselineTactics=false;
 b.decisionAudit={interval:1000000,limit:1};
 for(let i=0;i<900;i++)if(tick(b,STEP)!==null)break;
 const u=b.units[0],ranking=rankRound({players,seed,round},b),c=b.decisionAudit.units?.[u.id]?.counts||{};
 return {win:Number(ranking[0]===0),placement:ranking.indexOf(0)+1,teamHp:teamPercent(b,0),
  teamDamage:b.damageDealt[0],damage:u.combatStats.damage,damageTaken:u.combatStats.damageTaken,
  attacks:u.combatStats.attacks,survival:Number(u.hp>0),timeout:Number(b.time>=30-1e-6),
  missedAccess:c.anyAccess?(c.alternateAccessOnly||0)/c.anyAccess:0,
  hold:c.actionFrames?(u.tacticsFrames?.hold||0)/c.actionFrames:0,
  retreat:c.actionFrames?(u.tacticsFrames?.retreat||0)/c.actionFrames:0};
}
export function audit({key,seed=16201,seeds=8,stacks=1,build='developed',opposition='normal'}={}){
 const rows=[];
 for(const type of types)for(const size of [1,2,3])for(const teams of [2,4]){
  if(TACTIC_DEFINITIONS[key]?.team&&size===1)continue;
  const row={key,type,size,teams,n:seeds,vsControl:{},vsStats:{}};
  for(let i=0;i<seeds;i++){
   const a={key,type,size,teams,seed:seed+i,stacks,build,opposition};
   const control=key==='baseline'?trial({...a,arm:'legacyBaseline'}):trial(a),stat=key==='baseline'?control:trial({...a,arm:'stats'}),tactic=key==='baseline'?trial(a):trial({...a,arm:'tactic'});
   for(const k of Object.keys(control)){
    row.vsControl[k]=(row.vsControl[k]||0)+(tactic[k]-control[k])/seeds;
    row.vsStats[k]=(row.vsStats[k]||0)+(tactic[k]-stat[k])/seeds;
   }
  }
  rows.push(row);
 }
 const n=rows.reduce((s,r)=>s+r.n,0),aggregate=group=>Object.fromEntries(Object.keys(rows[0][group]).map(k=>[k,Number((rows.reduce((s,r)=>s+r[group][k]*r.n,0)/n).toFixed(4))]));
 return {key,seed,seeds,stacks,build,opposition,pairedRounds:n,vsControl:aggregate('vsControl'),vsStats:aggregate('vsStats'),rows};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const [key,scenario='developed',seed='16201',seeds='8']=process.argv.slice(2);
 const options={key,seed:Number(seed),seeds:Number(seeds),stacks:scenario==='stacked'?2:1,build:scenario==='bare'?'bare':'developed',opposition:['disruption','reach','area'].includes(scenario)?scenario:'normal'};
 console.log(JSON.stringify(audit(options)));
}
