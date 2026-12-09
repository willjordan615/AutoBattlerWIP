// Matched real draft builds, no special action rules. Health at the same
// time budget, not simply number of decisions or ability uses.
import {performance} from 'node:perf_hooks';
import {runScenario} from './dungeon-navigation-stress.js';
import {expeditionSquad} from '../src/dungeon-draft.js';
import {ARENAS,spawn,tick,STEP} from '../src/simulation.js';
const seeds=[8241,8242,8243,8244,8245,8246];
const mean=(a,fn)=>a.reduce((n,r)=>n+fn(r),0)/Math.max(1,a.length);
function arenaTrial(seed,arena,enabled,loadout){
 const players=Array.from({length:4},(_,i)=>({name:'Team '+i,hp:100,squad:expeditionSquad(seed+i*100,loadout)}));
 const b=spawn(players,arena,seed,1);b.moduleTelemetry={};b.opportunityRecognition=enabled;b.opportunityOwners=[0];
 const party=b.units.filter(u=>u.owner===0),max=party.reduce((n,u)=>n+u.maxHp,0),start=performance.now();
 for(let i=0;i<900;i++){const end=tick(b,STEP);if(end!=null)break;}
 return {seed,arena:arena.name,enabled,loadout,hp:party.reduce((n,u)=>n+Math.max(0,u.hp),0)/max,
  won:party.some(u=>u.hp>0)&&b.units.filter(u=>u.owner!==0).every(u=>u.hp<=0),seconds:b.time,cpuMs:performance.now()-start,
  telemetry:party.map(u=>({modules:b.moduleTelemetry[u.id],combat:u.combatStats})),allTelemetry:b.moduleTelemetry};
}
const results={dungeon:[],arena:[]};
for(const enabled of [false,true])for(const seed of seeds){
 for(const depth of [1,4,8])for(const mode of ['combat-utilities','combat-drafted'])results.dungeon.push({...runScenario({seed,depth,mode,objectivePolicy:'unified-v2',opportunityRecognition:enabled}),enabled});
 for(const arena of ARENAS)for(const loadout of ['drafted','utility'])results.arena.push(arenaTrial(seed,arena,enabled,loadout));
}
function sumMetrics(rows,get){
 const out={};
 for(const r of rows)for(const m of get(r))for(const [k,v] of Object.entries(m?.opportunity||{}))out[k]=(out[k]||0)+v;
 return out;
}
const aggregate=[];
for(const enabled of [false,true]){
 for(const mode of ['combat-utilities','combat-drafted']){
  const rows=results.dungeon.filter(r=>r.enabled===enabled&&r.mode===mode);
  aggregate.push({enabled,mode,runs:rows.length,completionHealth:mean(rows,r=>r.completionHealth)*100,completed:rows.filter(r=>r.completed).length,damage:mean(rows,r=>r.fighters.reduce((n,f)=>n+f.terrainDamage,0)),cpuMs:mean(rows,r=>r.cpuMs),opportunities:sumMetrics(rows,r=>r.fighters.map(f=>f.modules))});
 }
 for(const loadout of ['drafted','utility']){
  const rows=results.arena.filter(r=>r.enabled===enabled&&r.loadout===loadout);
  aggregate.push({enabled,loadout,runs:rows.length,arenaHealth:mean(rows,r=>r.hp)*100,wins:rows.filter(r=>r.won).length,timeouts:rows.filter(r=>r.seconds>=29.99).length,cpuMs:mean(rows,r=>r.cpuMs),opportunities:sumMetrics(rows,r=>r.telemetry.map(t=>t.modules)),allOpportunities:sumMetrics(rows,r=>Object.values(r.allTelemetry))});
 }
}
console.log(JSON.stringify({aggregate,results}));
