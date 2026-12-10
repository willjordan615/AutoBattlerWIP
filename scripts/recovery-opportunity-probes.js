// Shared engine duel probes with real module assignments and paired starting states.
import {ARENAS,spawn,tick,STEP,makeChassis,placementGroups} from '../src/simulation.js';
import {equipNamedCard} from '../src/dungeon-draft.js';
import {optionalRecovery} from '../src/engine/objectives.js?v=engine-360-r16';
const seedset=Number(process.env.RECOVERY_SEEDSET||1);
function run(policy,type,enemyType,hp,build,variant,scenario){
 const squad=[makeChassis(type)],opposition=[makeChassis(enemyType)];
 equipNamedCard(squad,0,'regen');
 if(build==='drafted'){
  for(const k of ['recuperation','resolve','momentum','dash'])equipNamedCard(squad,0,k);
  for(const k of ['backstep','precision','fortify'])equipNamedCard(opposition,0,k);
 }
 const b=spawn([{name:'A',hp:100,squad},{name:'B',hp:100,squad:opposition}],ARENAS[0],seedset*7919+variant);
 b.recoveryOpportunity=policy!=='off';b.recoveryOpportunityPolicy=policy;b.moduleTelemetry={};b.time=scenario==='late'?22:8;
 b.arena={name:'Pillar choice',obstacles:[{x:280,y:200,w:40,h:80}],terrain:[],navigationMode:'exact'};
 const [u,e]=b.units;
 // A second geometry set changes approach distance, cover location and cooldown.
 // Seed changes alone cannot diversify a deterministic fixed-position fixture.
 const shift=seedset===2?18:0;
 Object.assign(u,{x:345+variant*7+shift,y:180+shift,hp:u.maxHp*hp,cd:.35,focus:e.id});
 Object.assign(e,{x:(scenario==='near'?415:465)+shift,y:180+variant*8-shift,hp:e.maxHp*(scenario==='late'?.65:scenario==='near'?.35:.85),cd:seedset===2?.85:.5,focus:u.id});
 let coverSeconds=0,firstAttack=null,initial=null;
 for(let i=0;i<900;i++){
  const done=tick(b,STEP);
  if(initial===null&&u.objectivePlan)initial=u.objectivePlan.kind;
  if(u.hp>0&&!u.attack&&optionalRecovery(u.objectivePlan))coverSeconds+=STEP;
  if(firstAttack===null&&u.combatStats.attacks>0)firstAttack=b.time-(scenario==='late'?22:8);
  if(done!=null)break;
 }
 return {policy,type,enemyType,hp,build,variant,scenario,initial,coverSeconds,firstAttack,health:Math.max(0,u.hp)/u.maxHp,enemyHealth:Math.max(0,e.hp)/e.maxHp,damage:u.combatStats.damage,win:placementGroups(b)[0]?.includes(0),elimination:u.hp>0&&e.hp<=0,timeout:b.time>=29.99,adjustments:b.moduleTelemetry[u.id]?.objective?.recoveryOpportunity||0};
}
const rows=[];
for(const policy of ['off','initial','refined'])for(const type of ['bruiser','rogue','ranged'])for(const enemyType of ['bruiser','rogue','ranged'])for(const hp of [.22,.55])for(const build of ['regen','drafted'])for(const variant of [-1,1])for(const scenario of ['near','far','late'])rows.push(run(policy,type,enemyType,hp,build,variant,scenario));
const aggregate=[];
for(const policy of ['off','initial','refined'])for(const type of ['bruiser','rogue','ranged'])for(const enemyType of ['bruiser','rogue','ranged']){
 const r=rows.filter(v=>v.policy===policy&&v.type===type&&v.enemyType===enemyType),mean=f=>r.reduce((n,v)=>n+f(v),0)/r.length;
 aggregate.push({policy,type,enemyType,runs:r.length,health:mean(v=>v.health)*100,enemyHealth:mean(v=>v.enemyHealth)*100,damage:mean(v=>v.damage),coverSeconds:mean(v=>v.coverSeconds),attacked:r.filter(v=>v.firstAttack!==null).length,wins:r.filter(v=>v.win).length,eliminations:r.filter(v=>v.elimination).length,timeouts:r.filter(v=>v.timeout).length,adjustments:r.reduce((n,v)=>n+v.adjustments,0)});
}
console.log(JSON.stringify({aggregate,rows}));
