// Isolated experiment. Run with node --test tests/encirclement-impact.test.js
// Loader hooks affect only this test process. No changes to production files.
import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
let policy='full',focal=null,patched=0;
globalThis.skipRisk=u=>(focal===null||u.id===focal)&&
 (policy==='off'||policy==='module'&&!u.chassis.tactics?.skirmish);
registerHooks({load(url,context,next){
 const loaded=next(url,context);
 if(!url.includes('/engine/encirclement.js'))return loaded;
 const marker='export function encirclementContext(state,u,enemies){';
 const source=String(loaded.source);assert.ok(source.includes(marker));patched++;
 return {...loaded,source:source.replace(marker,marker+'if(globalThis.skipRisk(u))return null;')};
}});
const sim=await import('../src/simulation.js');
const {currentAttackAccess:access}=await import('../src/engine/combat-judgment.js?v=engine-360-r16');
const {attachCompiledTerrain}=await import('../src/engine/geometry.js?v=engine-360-r16');
const {createCourse,stepCourse}=await import('../src/dungeon-course.js');
const {moduleCards,applyDraftCard}=await import('../src/dungeon-draft.js');
assert.equal(patched,1);
const modes=['full','module','off'],quick=process.env.SMOKE==='1';
const log=data=>console.log('IMPACT '+JSON.stringify(data));
const order=i=>modes.slice(i%3).concat(modes.slice(0,i%3));
function roster(type,key){
 const c=sim.makeChassis(type);
 if(key)applyDraftCard([c],0,moduleCards.find(m=>m.key===key));
 return c;
}
function fight(i,open,mode){
 policy=mode;
 const type=i%2?'rogue':'bruiser';
 const players=Array.from({length:4},(_,owner)=>({name:'P'+owner,hp:100,streak:0,
  squad:open?[roster([type,type==='rogue'?'bruiser':'rogue','ranged','ranged'][owner])]:
  ['bruiser','rogue','ranged'].map((t,k)=>roster(t,['combatsense','persistence','opener','adaptability'][(owner+k+i)%4]))}));
 const b=sim.spawn(players,sim.ARENAS[open?0:i%3],8127+i,1);
 const u=b.units.find(e=>e.owner===0&&e.type===type);
 focal=u.id;
 if(open){
  const angle=(Math.floor(i/2)%12)*Math.PI/6,mirror=i%2?1:-1;
  const coords=[[330,240],[330+44+Math.floor(i/24)*5,240],[330+Math.cos(angle)*(95+i%5*12),240+Math.sin(angle)*(95+i%5*12)],[590,240+mirror*110]];
  b.units.forEach((e,j)=>{[e.x,e.y]=coords[j];});
 }
 const row={attacks:0,damage:0,taken:0,alive:0,aliveTicks:0,readyNoAccess:0,pressured:0,windows:0,stillInRange:0,escaped:0,died:0,archerDead:0,readyGap:0,away:0,exits:0,stillExposed:0,readyStranded:0,deadSoon:0};
 let watch=null,pending=null,ended=false;
 for(let k=0;k<901;k++){
  let target,archer,x,y;
  if(u.hp>0){
   row.aliveTicks++;
   const enemies=b.units.filter(e=>e.owner!==u.owner&&e.hp>0);
   const st=sim.stats(u),reachable=enemies.filter(e=>access(b,u,e,st));
   if(!u.attack&&u.cd<=0&&!reachable.length)row.readyNoAccess++;
   target=reachable.find(e=>e.id===u.focus&&e.type!=='ranged');
   archer=enemies.find(e=>e.type==='ranged'&&e.focus===u.id&&access(b,e,u,sim.stats(e)));
   if(target&&archer){row.pressured++;x=u.x;y=u.y;}
  }
  const outcome=sim.tick(b,sim.STEP);
  if(target&&archer&&u.hp>0&&target.hp>0&&archer.hp>0){
   // Compare the new position with standing still against the SAME post-tick enemy.
   const st=sim.stats(u),old={...u,x,y};
   if(Math.hypot(u.x-target.x,u.y-target.y)>Math.hypot(x-target.x,y-target.y)+.01)row.away++;
   if(!watch&&u.move&&u.move.x*(x-target.x)+u.move.y*(y-target.y)>0&&
      Math.hypot(u.x-target.x,u.y-target.y)>Math.hypot(x-target.x,y-target.y)+.01)
    watch={until:k+15,archer,gap:false};
   if(!pending&&access(b,old,target,st)&&!access(b,u,target,st)&&u.move&&
      (u.move.x*(x-target.x)+u.move.y*(y-target.y))>0){
    row.exits++;pending={until:k+15,archer,stranded:false};
   }
  }
  if(watch){
   if(u.hp>0&&!u.attack&&u.cd<=0&&!b.units.some(e=>access(b,u,e,sim.stats(u))))watch.gap=true;
   if(k>=watch.until||u.hp<=0||watch.archer.hp<=0){
    row.windows++;
    if(watch.gap)row.readyGap++;
    if(u.hp<=0)row.died++;
    else if(watch.archer.hp<=0)row.archerDead++;
    else if(access(b,watch.archer,u,sim.stats(watch.archer)))row.stillInRange++;
    else row.escaped++;
    watch=null;
   }
  }
  if(pending){
   if(u.hp>0&&!u.attack&&u.cd<=0&&!b.units.some(e=>access(b,u,e,sim.stats(u))))pending.stranded=true;
   if(k>=pending.until||u.hp<=0||outcome!==null){
    if(pending.stranded)row.readyStranded++;
    if(u.hp<=0)row.deadSoon++;
    else if(k>=pending.until&&pending.archer.hp>0&&access(b,pending.archer,u,sim.stats(pending.archer)))row.stillExposed++;
    pending=null;
   }
  }
  if(outcome!==null){ended=true;break;}
 }
 assert.ok(ended);
 Object.assign(row,{alive:+(u.hp>0),damage:u.combatStats.damage,taken:u.combatStats.damageTaken,attacks:u.combatStats.attacks});
 return row;
}
test('matched focal melee, unchanged opponents, full 30 Hz rounds',()=>{
 for(const open of [true,false]){
  const n=quick?2:open?72:36;
  const totals={full:{},off:{}};
  let more=0,less=0,different=0;
  for(let i=0;i<n;i++){
   const a=fight(i,open,'full'),b=fight(i,open,'off');
   more+=+(b.damage>a.damage);less+=+(b.damage<a.damage);
   different+=+(JSON.stringify(a)!==JSON.stringify(b));
   for(const [key,row] of [['full',a],['off',b]])for(const [k,v] of Object.entries(row))totals[key][k]=(totals[key][k]||0)+v;
  }
  log({open,n,more,less,different,totals});
 }
});
test('compiled 100 Balanced FFA, identical loadouts, rotating timing order',()=>{
 focal=null;
 for(const benchmark of ['ffa-concentrated','ffa-distributed']){
  for(let i=0;i<(quick?1:3);i++){
   const seed=8127+i,runs={},results={};
   for(const mode of modes){
    const run=createCourse(seed,{worldPreset:'benchmark100',benchmark,utilities:true,workload:'balanced'});
    const h=attachCompiledTerrain(run.battle.arena);assert.ok(h);
    runs[mode]={run,h};results[mode]={ms:0};
   }
   const skirmish=runs.full.run.battle.units.filter(u=>u.chassis.tactics?.skirmish).length;
   const warm=quick?1:6,ticks=quick?2:36;
   for(let k=0;k<warm+ticks;k++)for(const mode of order(i+k)){
    policy=mode;const {run}=runs[mode];assert.equal(run.status,'exploring');
    const t=performance.now();stepCourse(run);const elapsed=performance.now()-t;
    if(k>=warm)results[mode].ms+=elapsed/ticks;
   }
   for(const mode of modes){
    const {run,h}=runs[mode];h.detach();
    const units=run.battle.units;
    Object.assign(results[mode],{alive:units.filter(u=>u.hp>0).length,attacks:units.reduce((a,u)=>a+u.combatStats.attacks,0)});
   }
   log({benchmark,seed,skirmish,results});
  }
 }
});
