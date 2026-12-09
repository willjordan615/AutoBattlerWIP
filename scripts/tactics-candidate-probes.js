// Experimental tactics must earn their draft cost in the same simulation.
// Compare a single additional legal pick on identical seeded builds.
import {runScenario} from './dungeon-navigation-stress.js';
import {expeditionSquad} from '../src/dungeon-draft.js';
import {catalog,createMatch,assign} from '../src/headless.js';
import {ARENAS,spawn,tick,STEP} from '../src/simulation.js';
import {TACTIC_CANDIDATES} from '../src/engine/module-registry.js?v=engine-360-r16';
const cards=[catalog.find(c=>c.key==='adaptability'),catalog.find(c=>c.key==='precision'),{kind:'target',key:'pathfinder',name:'Tactics: '+TACTIC_CANDIDATES.pathfinder.name}];
function extraPick(squad,card){
 const m=createMatch(['bruiser'],1);m.players[0].squad=squad;
 m.draft={pool:[{...card,uid:'candidate'}],order:[0],turn:0,picks:[]};
 // One extra pick on the same rogue in each arm.
 assign(m,0,'candidate',1);return squad;
}
function arenaRun(seed,arena,card){
 const squad=extraPick(expeditionSquad(seed,'drafted'),card);
 const b=spawn([{name:'Trial',hp:100,squad},...Array.from({length:3},(_,i)=>({name:'Opponent '+i,hp:100,squad:expeditionSquad(seed+100+i,'drafted')}))],arena,seed,1);
 b.moduleTelemetry={};const party=b.units.filter(u=>u.owner===0),max=party.reduce((n,u)=>n+u.maxHp,0);
 let damage=0;for(let i=0;i<900;i++){
  const end=tick(b,STEP);
  for(const e of b.visualEvents)if(e.ability==='terrain-damage'&&party.some(u=>u.id===e.targetId))damage+=e.value;
  if(end!=null)break;
 }
 return {seed,arena:arena.name,key:card.key,hp:party.reduce((n,u)=>n+Math.max(0,u.hp),0)/max,allSurvived:party.every(u=>u.hp>0),won:b.units.filter(u=>u.owner!==0).every(u=>u.hp<=0),damage,seconds:b.time};
}
const results={dungeon:[],arena:[]};
for(const card of cards)for(const seed of [8213,8214,8215]){
 for(const depth of [1,4,8])results.dungeon.push({...runScenario({seed,depth,mode:'combat-drafted',objectivePolicy:'unified-v2',extraDraftCard:card}),key:card.key});
 for(const arena of ARENAS)results.arena.push(arenaRun(seed,arena,card));
}
const mean=(a,fn)=>a.reduce((n,r)=>n+fn(r),0)/Math.max(1,a.length);
const aggregate=cards.map(c=>{const d=results.dungeon.filter(r=>r.key===c.key),a=results.arena.filter(r=>r.key===c.key);return {key:c.key,dungeonRuns:d.length,completionHealth:mean(d,r=>r.completionHealth)*100,completionRate:mean(d,r=>Number(r.completed)),terrainDamage:mean(d,r=>r.fighters.reduce((n,f)=>n+f.terrainDamage,0)),arenaRuns:a.length,arenaHealth:mean(a,r=>r.hp)*100,arenaWins:a.filter(r=>r.won).length};});
console.log(JSON.stringify({aggregate,results}));
