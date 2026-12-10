// Controlled scenarios plus matched draft snapshots from match seed 27508505.
// Recorded picks and pre-round standings are preserved; spawn variants are
// independently seeded, not claimed to reproduce exact historical positions.
import {ARENAS,spawn,tick,STEP,makeChassis,placementGroups,stats} from '../src/simulation.js';
import {equipNamedCard} from '../src/dungeon-draft.js';
import {optionalRecovery} from '../src/engine/objectives.js?v=engine-360-r16';
const draft=[
 [[0,'opportunist'],[1,'taunt'],[2,'steadfast'],[3,'knockback']],
 [[0,'backstep'],[1,'restless'],[2,'opener'],[3,'sunder']],
 [[1,'ranged',0,true],[3,'bulwark'],[2,'resolve'],[0,'fortify']],
 [[2,'bruiser',0,true],[0,'rogue',0,true],[1,'burning'],[3,'chain']],
 [[3,'resolve'],[0,'combatsense',1],[1,'aegis',1],[2,'repulsion']],
 [[3,'restless'],[1,'coordinator',1],[2,'rally'],[0,'followthrough',1]],
 [[1,'chain',1],[3,'burning'],[0,'inspiration',1],[2,'anchor']],
 [[0,'bulwark',1],[1,'retaliation',1],[2,'skirmish']],
 [[0,'dodge',1],[2,'burning'],[1,'growth']],
 [[2,'expose',1],[1,'momentum']],
 [[2,'disengage'],[1,'focus']],
 [[1,'siphon',1],[2,'growth']],
 [[2,'regen',1],[1,'disengage',1]],
 [[2,'projectiles'],[1,'bruiser',0,true]]
];
const pre=[[100,100,100,100],[91,94,97,100],[91,80,93,92],[81,75,78,92],[67,69,78,74],[67,55,71,49],[59,27,71,28],[40,18,71,0],[16,18,61,0],[0,18,50,0],[0,18,38,0],[0,4,38,0],[0,4,23,0],[0,4,5,0]];
function simulate(b,policy,scenario,focal=0){
 b.recoveryOpportunity=false;b.coordinatedRecovery=policy;b.moduleTelemetry={};
 let overlap=0,allHidden=0;
 for(let i=0;i<900;i++){
  const done=tick(b,STEP);
  for(const owner of new Set(b.units.filter(u=>u.hp>0).map(u=>u.owner))){
   const alive=b.units.filter(u=>u.owner===owner&&u.hp>0),retreat=alive.filter(u=>!u.attack&&optionalRecovery(u.objectivePlan));
   if(retreat.length>1){overlap+=STEP;if(retreat.length===alive.length)allHidden+=STEP;}
  }
  if(done!=null)break;
 }
 const party=b.units.filter(u=>u.owner===focal),max=party.reduce((n,u)=>n+u.maxHp,0);
 const groups=placementGroups(b);let placement=1;for(const g of groups){if(g.includes(focal)){placement+=(g.length-1)/2;break;}placement+=g.length;}
 return {policy,scenario,hp:party.reduce((n,u)=>n+Math.max(0,u.hp),0)/max,placement,win:groups[0]?.includes(focal),elimination:party.some(u=>u.hp>0)&&b.units.filter(u=>u.owner!==focal).every(u=>u.hp<=0),timeout:b.time>=29.99,overlap,allHidden,adjustments:Object.values(b.moduleTelemetry).reduce((n,m)=>n+(m.objective?.coordinatedRecovery||0),0)};
}
function controlled(seed,policy,scenario){
 const squad=[makeChassis('rogue'),makeChassis('ranged')];
 if(scenario!=='bare'){equipNamedCard(squad,0,'regen');equipNamedCard(squad,1,'regen');}
 const b=spawn([{name:'A',hp:100,squad},{name:'B',hp:100,squad:[makeChassis('ranged')]}],ARENAS[0],seed);
 b.arena={name:'Recovery rotation',obstacles:[{x:280,y:200,w:40,h:80}],terrain:[],navigationMode:'exact'};
 const [u,a,e]=b.units;
 Object.assign(u,{x:258,y:228,hp:u.maxHp*(scenario==='critical'?.06:.20),cd:0,focus:e.id});
 Object.assign(a,{x:258,y:264,hp:a.maxHp*(scenario==='critical'?.08:.49),cd:0,focus:e.id});
 Object.assign(e,{x:375,y:240,focus:a.id,cd:.7});
 for(const v of [u,a])v.terrainGoal={kind:'cover',point:{x:v.x,y:v.y},path:[{x:v.x,y:v.y}],value:24,commitUntil:6,holdUntil:2.5,arrived:true};
 return simulate(b,policy,scenario);
}
const rows=[];
for(const policy of [false,true]){
 for(const scenario of ['bare','regen','critical'])for(let i=0;i<12;i++)rows.push(controlled(27100+i,policy,scenario));
 const players=['ranged','rogue','ranged','bruiser'].map((type,i)=>({name:'Team '+i,hp:100,streak:0,squad:[makeChassis(type)]}));
 for(let i=0;i<draft.length;i++){
  for(const [owner,key,index=0,recruit=false] of draft[i]){
   if(recruit)players[owner].squad.push(makeChassis(key));else equipNamedCard(players[owner].squad,index,key);
  }
  for(let j=0;j<4;j++)players[j].hp=pre[i][j];
  if(i<3)continue;
  for(let k=0;k<3;k++){
   const b=spawn(structuredClone(players),ARENAS[(i+k)%ARENAS.length],27508505+i*37+k,i+1);
   rows.push(simulate(b,policy,'match-drafts',pre[i][0]>0?0:1));
  }
 }
}
const aggregate=[];
for(const policy of [false,true])for(const scenario of ['bare','regen','critical','match-drafts']){
 const r=rows.filter(x=>x.policy===policy&&x.scenario===scenario),mean=k=>r.reduce((n,v)=>n+v[k],0)/r.length;
 aggregate.push({policy,scenario,runs:r.length,hp:100*mean('hp'),placement:mean('placement'),first:r.filter(x=>x.win).length,eliminations:r.filter(x=>x.elimination).length,timeouts:r.filter(x=>x.timeout).length,overlap:mean('overlap'),allHidden:mean('allHidden'),adjustments:r.reduce((n,v)=>n+v.adjustments,0)});
}
console.log(JSON.stringify({aggregate,rows}));
