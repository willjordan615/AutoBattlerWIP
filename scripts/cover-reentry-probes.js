// Matched cover-exit scenario: injured rogue and healthy ranged ally against ranged opponent.
import {spawn,makeChassis,ARENAS,tick,STEP,placementGroups} from '../src/simulation.js';
import {equipNamedCard} from '../src/dungeon-draft.js';
import {selectObjective} from '../src/engine/objectives.js?v=engine-360-r16';
import {stats} from '../src/engine/stats.js?v=engine-360-r16';
function run(seed,policy,regen,offset,closing=false){
 const rogue=makeChassis('rogue');
 if(regen)equipNamedCard([rogue],0,'regen');
 const b=spawn([{name:'A',hp:100,squad:[rogue,makeChassis('ranged')]},{name:'B',hp:100,squad:[makeChassis('ranged')]}],ARENAS[0],seed);
 b.arena={name:'Pillar relief',obstacles:[{x:280,y:200,w:40,h:80}],terrain:[],navigationMode:'exact'};
 const enabled=policy!=='off';b.recoveryOpportunity=false;b.coordinatedRecovery=false;b.coverReentry=enabled;b.coverReentryPolicy=policy;b.moduleTelemetry={};b.time=2;
 const [u,a,e]=b.units;
 Object.assign(u,{x:258,y:240+offset,hp:u.maxHp*.28,cd:0,focus:e.id});
 Object.assign(a,{x:410,y:355,hp:a.maxHp,focus:e.id,lastAttackAt:1.9});
 Object.assign(e,{x:375,y:240,focus:a.id,cd:.7});
 if(closing){a.hp=a.maxHp*.34;a.cd=.1;e.hp=22;e.cd=1.1;}
 u.terrainGoal={kind:'cover',point:{x:u.x,y:u.y},path:[{x:u.x,y:u.y}],value:24,commitUntil:8,holdUntil:2.8,arrived:true};
 const initial=selectObjective(b,u,e,stats(u),[e]).kind;
 let firstAttack=null,firstExit=null;
 const start={x:u.x,y:u.y};
 for(let i=0;i<840;i++){
  const end=tick(b,STEP);
  if(firstExit===null&&Math.hypot(u.x-start.x,u.y-start.y)>12)firstExit=b.time-2;
  if(firstAttack===null&&u.combatStats.attacks>0)firstAttack=b.time-2;
  if(end!=null)break;
 }
 const partyHP=(Math.max(0,u.hp)+Math.max(0,a.hp))/(u.maxHp+a.maxHp);
 return {seed,policy,enabled,regen,offset,closing,initial,firstExit,firstAttack,partyHP,rogueHP:u.hp,allyHP:a.hp,enemyHP:e.hp,damage:u.combatStats.damage,reentries:b.moduleTelemetry[u.id]?.objective?.coverReentry||0,first:placementGroups(b)[0].includes(0),timeout:b.time>=29.99};
}
const rows=[];
for(const policy of ['off','initial','refined'])for(const regen of [false,true])for(const closing of [false,true])for(let i=0;i<6;i++)for(const offset of [-12,12])rows.push(run(11231+i,policy,regen,offset,closing));
const aggregate=[];
for(const policy of ['off','initial','refined'])for(const regen of [false,true])for(const closing of [false,true]){
 const cases=rows.filter(r=>r.policy===policy&&r.regen===regen&&r.closing===closing),mean=f=>cases.reduce((s,r)=>s+f(r),0)/cases.length;
 aggregate.push({policy,regen,closing,runs:cases.length,rejoin:cases.filter(r=>r.initial==='rejoin').length,exitSeconds:mean(r=>r.firstExit??28),attackSeconds:mean(r=>r.firstAttack??28),attacked:cases.filter(r=>r.firstAttack!==null).length,partyHP:mean(r=>r.partyHP)*100,damage:mean(r=>r.damage),first:cases.filter(r=>r.first).length,eliminationWins:cases.filter(r=>r.first&&r.enemyHP<=0).length,timeouts:cases.filter(r=>r.timeout).length});
}
console.log(JSON.stringify({aggregate,rows}));
