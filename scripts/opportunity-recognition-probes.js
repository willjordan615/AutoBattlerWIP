// Matched real draft builds, no special action rules. Health at the same
// time budget, not simply number of decisions or ability uses.
import {performance} from 'node:perf_hooks';
import {runScenario} from './dungeon-navigation-stress.js';
import {expeditionSquad,equipNamedCard} from '../src/dungeon-draft.js';
import {ARENAS,spawn,tick,STEP,makeChassis} from '../src/simulation.js';
import {placementGroups} from '../src/engine/round.js';
const arms={baseline:{enabled:false},original:{enabled:true},conservative:{enabled:true,calibration:'conservative'},target:{enabled:true,groups:['target'],calibration:'conservative'},position:{enabled:true,groups:['position'],calibration:'conservative'},reaction:{enabled:true,groups:['reaction'],calibration:'conservative'},mobility:{enabled:true,groups:['mobility'],calibration:'conservative'}};
arms.combined={enabled:true,groups:['target','reaction','mobility'],calibration:'conservative'};
arms.resource={enabled:true,groups:['reaction','mobility'],calibration:'conservative'};
// Compare new experimental groups against current 5.9.9 mobility on ALL
// factions, not against the retired pre-mobility policy.
arms.live={enabled:true,groups:['mobility'],calibration:'conservative',background:true};
arms.liveTarget={enabled:true,groups:['mobility','target'],calibration:'refined',background:true};
arms.liveReaction={enabled:true,groups:['mobility','reaction'],calibration:'refined',background:true};
arms.livePosition={enabled:true,groups:['mobility','position'],calibration:'refined',background:true};
arms.liveCombined={enabled:true,groups:['mobility','target','reaction','position'],calibration:'refined',background:true};
arms.liveReady={enabled:true,groups:['mobility','target','reaction'],calibration:'refined',background:true};
arms.liveAll={enabled:true,groups:['mobility'],calibration:'conservative',all:true};
arms.readyAll={enabled:true,groups:['mobility','target','reaction'],calibration:'refined',all:true};
arms.productionAll={...arms.readyAll,cover:true,recovery:true};
arms.recoveryOpportunityAll={...arms.productionAll,recoveryOpportunity:true};
const arm=process.argv[2];
if(arm&&!arms[arm])throw Error('Unknown opportunity arm '+arm);
const selected=arm?[arm]:Object.keys(arms);
const seeds=process.env.OPPORTUNITY_HELD_OUT==='2'?[10471,10472,10473,10474,10475,10476]:process.env.OPPORTUNITY_HELD_OUT==='1'?[9371,9372,9373,9374,9375,9376]:[8241,8242,8243,8244,8245,8246];
const mean=(a,fn)=>a.reduce((n,r)=>n+fn(r),0)/Math.max(1,a.length);
function probeSquad(seed,loadout){
 if(loadout==='solo-rogue'){
  const squad=[makeChassis('rogue')];
  for(const k of ['opportunist','followthrough','dash','dodge','pathfinder','momentum','resolve'])equipNamedCard(squad,0,k);
  return squad;
 }
 if(loadout!=='synergy')return expeditionSquad(seed,loadout);
 const squad=expeditionSquad(seed,'bare');
 // Exactly six ordinary module picks, like the standard drafted loadout.
 for(const [i,k] of [[0,'inspiration'],[0,'aegis'],[1,'dash'],[1,'flank'],[2,'rally'],[2,'dodge']]){
  equipNamedCard(squad,i,k);
  if(!squad[i].passives.includes(k)&&!(squad[i].mods[k]>0))throw Error('Invalid synergy fixture '+k);
 }
 return squad;
}
function arenaTrial(seed,arena,arm,loadout){
 const {enabled,groups=null,calibration=null,background=false,all=false,cover=false,recovery=false,recoveryOpportunity=false}=arms[arm];
 const owner=process.env.OPPORTUNITY_HELD_OUT==='1'||process.env.OPPORTUNITY_HELD_OUT==='2'?(seed+ARENAS.indexOf(arena))%4:0;
 const players=Array.from({length:4},(_,i)=>({name:'Team '+i,hp:100,squad:probeSquad(seed+i*100,loadout==='solo-rogue'&&i!==owner?'drafted':loadout)}));
 const b=spawn(players,arena,seed,1);b.moduleTelemetry={};b.coverReentry=cover;b.coordinatedRecovery=recovery;b.recoveryOpportunity=recoveryOpportunity;b.opportunityRecognition=enabled;if(!all)b.opportunityOwners=[owner];b.opportunityGroups=groups;b.opportunityCalibration=calibration;b.opportunityBackgroundMobility=background;
 const party=b.units.filter(u=>u.owner===owner),max=party.reduce((n,u)=>n+u.maxHp,0),start=performance.now();
 for(let i=0;i<900;i++){const end=tick(b,STEP);if(end!=null)break;}
 const ranks=placementGroups(b);let placement=1;for(const group of ranks){if(group.includes(owner)){placement+=(group.length-1)/2;break;}placement+=group.length;}
 return {seed,arena:arena.name,owner,arm,enabled,loadout,placement,damageDealt:party.reduce((n,u)=>n+u.combatStats.damage,0),damageTaken:party.reduce((n,u)=>n+u.combatStats.damageTaken,0),attacks:party.reduce((n,u)=>n+u.combatStats.attacks,0),hp:party.reduce((n,u)=>n+Math.max(0,u.hp),0)/max,
  first:ranks[0]?.includes(owner)?1/ranks[0].length:0,won:party.some(u=>u.hp>0)&&b.units.filter(u=>u.owner!==owner).every(u=>u.hp<=0),seconds:b.time,cpuMs:performance.now()-start,
  telemetry:party.map(u=>({modules:b.moduleTelemetry[u.id],combat:u.combatStats})),allTelemetry:b.moduleTelemetry};
}
const results={dungeon:[],arena:[]};
for(const arm of selected)for(const seed of seeds){
 const {enabled,groups=null,calibration=null,background=false,cover=false,recovery=false,recoveryOpportunity=false}=arms[arm];
 for(const depth of [1,4,8])for(const mode of ['combat-utilities','combat-drafted'])results.dungeon.push({...runScenario({seed,depth,mode,objectivePolicy:'unified-v2',opportunityRecognition:enabled,opportunityGroups:groups,opportunityCalibration:calibration,opportunityBackgroundMobility:background,coverReentry:cover,coordinatedRecovery:recovery,recoveryOpportunity}),enabled,arm});
 for(const arena of ARENAS)for(const loadout of ['drafted','utility','synergy','solo-rogue'])results.arena.push(arenaTrial(seed,arena,arm,loadout));
}
function sumMetrics(rows,get){
 const out={};
 for(const r of rows)for(const m of get(r))for(const [k,v] of Object.entries(m?.opportunity||{}))out[k]=(out[k]||0)+v;
 return out;
}
const aggregate=[];
for(const arm of selected){
 const {enabled}=arms[arm];
 for(const mode of ['combat-utilities','combat-drafted']){
  const rows=results.dungeon.filter(r=>r.arm===arm&&r.mode===mode);
  aggregate.push({arm,enabled,mode,runs:rows.length,completionHealth:mean(rows,r=>r.completionHealth)*100,completed:rows.filter(r=>r.completed).length,damage:mean(rows,r=>r.fighters.reduce((n,f)=>n+f.terrainDamage,0)),cpuMs:mean(rows,r=>r.cpuMs),opportunities:sumMetrics(rows,r=>r.fighters.map(f=>f.modules))});
 }
 for(const loadout of ['drafted','utility','synergy','solo-rogue']){
  const rows=results.arena.filter(r=>r.arm===arm&&r.loadout===loadout);
  aggregate.push({arm,enabled,loadout,runs:rows.length,arenaHealth:mean(rows,r=>r.hp)*100,placement:mean(rows,r=>r.placement),damageDealt:mean(rows,r=>r.damageDealt),damageTaken:mean(rows,r=>r.damageTaken),attacks:mean(rows,r=>r.attacks),firstPlaceCredit:rows.reduce((n,r)=>n+r.first,0),wins:rows.filter(r=>r.won).length,timeouts:rows.filter(r=>r.seconds>=29.99).length,cpuMs:mean(rows,r=>r.cpuMs),opportunities:sumMetrics(rows,r=>r.telemetry.map(t=>t.modules)),allOpportunities:sumMetrics(rows,r=>Object.values(r.allTelemetry)),coverReentries:rows.reduce((n,r)=>n+Object.values(r.allTelemetry).reduce((m,v)=>m+(v?.objective?.coverReentry||0),0),0)});
 }
}
console.log(JSON.stringify({aggregate,results}));
