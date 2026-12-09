// Equal-card-cost builds, real draft application, shared simulation.
// Results are diagnostic: this is not a global card power ranking.
import {createMatch,assign,catalog} from '../src/headless.js';
import {ARENAS,STEP,spawn,tick,stats,makeChassis} from '../src/simulation.js';
import {createCourse,stepCourse,courseSummary} from '../src/dungeon-course.js';
import {generateDungeon} from '../src/dungeon-generator.js';
const types=['bruiser','rogue','ranged'];
const builds={
 offense:[['attack','precision'],['attack','burning'],['attack','sunder']],
 tactics:[['target','combatsense'],['target','adaptability'],['target','skirmish']],
 mixed:[['attack','precision'],['target','adaptability'],['attack','burning']]
};
function applyBuild(squad,build){
 const match=createMatch(['bruiser'],8127);match.players[0].squad=squad;
 for(let i=0;i<squad.length;i++)for(const [kind,key] of builds[build]){
  const card=catalog.find(c=>c.kind===kind&&c.key===key);
  if(!card)throw Error('Unknown build module '+key);
  match.phase='draft';match.draft={pool:[{...card,uid:'probe'}],order:[0],turn:0,picks:[]};
  assign(match,0,'probe',i);
 }
 return squad;
}
const round=n=>Math.round(n*100)/100;
function metrics(b){
 const party=b.units.filter(u=>u.owner===0),foes=b.units.filter(u=>u.owner!==0);
 const telemetry=party.map(u=>b.moduleTelemetry?.[u.id]?.objective||{});
 return {survivors:party.filter(u=>u.hp>0).length,hp:round(party.reduce((n,u)=>n+u.hp,0)/Math.max(1,party.reduce((n,u)=>n+u.maxHp,0))),defeated:foes.filter(u=>u.hp<=0).length,damage:round(b.damageDealt?.[0]||0),seconds:round(b.time),terrainDamage:round(party.reduce((n,u)=>n+(u.auditTerrainDamage||0),0)),failedApproaches:telemetry.reduce((n,t)=>n+(t.failedApproaches||0),0),trapWaitFrames:telemetry.reduce((n,t)=>n+(t.trapWaitFrames||0),0),evaluations:telemetry.reduce((n,t)=>n+(t.evaluations||0),0)};
}
function capture(b){
 for(const e of b.visualEvents||[])if(e.ability==='terrain-damage'||e.ability==='terrain-lethal'){
  const u=b.units.find(u=>u.id===e.targetId&&u.owner===0);
  if(u)u.auditTerrainDamage=(u.auditTerrainDamage||0)+e.value;
 }
}
function dungeon(seed,depth,build,policy){
 const run=createCourse(seed,{utilities:false,loadout:'bare',layout:generateDungeon(seed,depth)}),b=run.battle;
 b.objectivePolicy=policy;const party=b.units.filter(u=>u.owner===0);
 applyBuild(party.map(u=>u.chassis),build);
 for(const u of party)u.hp=u.maxHp=stats(u).hp;
 for(let i=0;i<2700&&run.status==='exploring';i++){stepCourse(run);capture(b);}
 return {context:'dungeon',seed,depth,build,policy,completed:run.status==='complete',...metrics(b)};
}
function arena(seed,index,build,policy){
 const squad=applyBuild(types.map(makeChassis),build);
 const rivals=applyBuild(types.map(makeChassis),'offense');
 const b=spawn([{name:'Test',hp:100,squad},{name:'Control',hp:100,squad:rivals}],ARENAS[index],seed,1);
 b.objectivePolicy=policy;b.moduleTelemetry={};
 for(let i=0;i<900;i++){const end=tick(b,STEP);capture(b);if(end!=null)break;}
 return {context:'arena',seed,arena:ARENAS[index].name,build,policy,completed:b.units.filter(u=>u.owner!==0).every(u=>u.hp<=0),...metrics(b)};
}
const results=[];
for(const policy of ['legacy','unified','unified-v2'])for(const build of Object.keys(builds)){
 for(const seed of [8135,8136]){
  for(const depth of [4,8])results.push(dungeon(seed,depth,build,policy));
  for(let i=0;i<ARENAS.length;i++)results.push(arena(seed,i,build,policy));
 }
}
const aggregate=[];
for(const policy of ['legacy','unified','unified-v2'])for(const build of Object.keys(builds))for(const context of ['dungeon','arena']){
 const a=results.filter(r=>r.policy===policy&&r.build===build&&r.context===context);
 aggregate.push({policy,build,context,runs:a.length,completed:a.filter(r=>r.completed).length,avgSurvivors:round(a.reduce((n,r)=>n+r.survivors,0)/a.length),avgHp:round(a.reduce((n,r)=>n+r.hp,0)/a.length),avgDamage:round(a.reduce((n,r)=>n+r.damage,0)/a.length),avgTerrainDamage:round(a.reduce((n,r)=>n+r.terrainDamage,0)/a.length),failedApproaches:a.reduce((n,r)=>n+r.failedApproaches,0),trapWaitFrames:a.reduce((n,r)=>n+r.trapWaitFrames,0)});
}
console.log(JSON.stringify({builds,aggregate,results}));
