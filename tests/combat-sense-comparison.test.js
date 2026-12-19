// Research branch only. Compare the actual PR checkout with immutable 6.1.15.
import {test,after} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
const dir=mkdtempSync(join(tmpdir(),'rr-'));
const prod='fae4fdb0896447785790ab23bbe9ebd5b7252037';
const git=(...a)=>execFileSync('git',a);
git('worktree','add','--detach',join(dir,'prod'),prod);
after(()=>{git('worktree','remove','--force',join(dir,'prod'));rmSync(dir,{recursive:true,force:true});});
async function load(root){
 const get=p=>import(new URL('src/'+p,root));
 return {sim:await get('simulation.js'),...await get('dungeon-draft.js'),...await get('dungeon-course.js'),
 ...await get('engine/geometry.js?v=engine-360-r16'),...await get('engine/combat-judgment.js?v=engine-360-r16')};
}
const arms=[await load(pathToFileURL(join(dir,'prod')+'/')),await load(new URL('../',import.meta.url))];
const quick=process.env.SMOKE==='1';
const log=data=>console.log('GATE '+JSON.stringify(data));
const hash=b=>createHash('sha256').update(JSON.stringify(b,(_,v)=>v instanceof Set?{set:[...v]}:v instanceof Map?{map:[...v]}:v)).digest('hex');
function fighter(api,type,key){
 const c=api.sim.makeChassis(type);
 if(key)api.applyDraftCard([c],0,api.moduleCards.find(m=>m.key===key));
 return c;
}
function fight(api,i,kind){
 const open=kind==='close',control=kind==='control',type=i%2?'rogue':'bruiser';
 const players=Array.from({length:4},(_,owner)=>({name:'P'+owner,hp:100,streak:0,
  squad:open?[fighter(api,[type,type==='rogue'?'bruiser':'rogue','ranged','ranged'][owner])]:
  ['bruiser','rogue','ranged'].map((t,k)=>fighter(api,t,control?'combatsense':['combatsense','persistence','skirmish','adaptability'][(owner+k+i)%4]))}));
 const b=api.sim.spawn(players,api.sim.ARENAS[open?0:i%3],8127+i,1);
 if(open){
  const a=(Math.floor(i/2)%12)*Math.PI/6,d=95+i%5*12;
  const xy=[[330,240],[330+44+Math.floor(i/24)*5,240],[330+Math.cos(a)*d,240+Math.sin(a)*d],[590,240+(i%2?110:-110)]];
  b.units.forEach((u,j)=>{[u.x,u.y]=xy[j];});
 }
 const initial=hash(b),trace=createHash('sha256'),u=b.units.find(e=>e.owner===0&&e.type===type);
 const tracked=b.units.slice();let alive=0,ready=0,windows=0,exposed=0,dead=0,watch,ended=false;
 for(let k=0;k<901;k++){
  let target,archer,x,y;
  if(u.hp>0){
   alive++;
   const st=api.sim.stats(u),reachable=b.units.filter(e=>api.currentAttackAccess(b,u,e,st));
   if(!u.attack&&u.cd<=0&&!reachable.length)ready++;
   target=reachable.find(e=>e.id===u.focus&&e.type!=='ranged');
   archer=b.units.find(e=>e.type==='ranged'&&e.focus===u.id&&api.currentAttackAccess(b,e,u,api.sim.stats(e)));
   x=u.x;y=u.y;
  }
  const result=api.sim.tick(b,api.sim.STEP);
  if(control)trace.update(hash(b));
  if(!watch&&target&&archer&&u.hp>0&&target.hp>0&&archer.hp>0&&u.move&&
    u.move.x*(x-target.x)+u.move.y*(y-target.y)>0&&Math.hypot(u.x-target.x,u.y-target.y)>Math.hypot(x-target.x,y-target.y)+.01)
   watch={until:k+15,archer};
  if(watch&&(k>=watch.until||u.hp<=0||watch.archer.hp<=0)){
   windows++;
   if(u.hp<=0)dead++;
   else if(watch.archer.hp>0&&api.currentAttackAccess(b,watch.archer,u,api.sim.stats(watch.archer)))exposed++;
   watch=null;
  }
  if(result!==null){ended=true;break;}
 }
 assert.ok(ended);
 const row={alive,ready,windows,exposed,dead,attacks:u.combatStats.attacks,damage:u.combatStats.damage,survived:+(u.hp>0),ticks:b.tick};
 for(const e of tracked){
  const group=e.chassis.tactics?.combatsense?'sense':e.type;
  for(const [key,n] of Object.entries({damage:e.combatStats.damage,attacks:e.combatStats.attacks,survived:+(e.hp>0)}))
   row[group+key]=(row[group+key]||0)+n;
 }
 return {initial,trace:trace.digest('hex'),row};
}
test('actual complete seeded fights',()=>{
 for(const kind of ['control','close','mixed']){
  const n=quick?1:kind==='control'?3:kind==='close'?72:36;
  const totals=[{},{}];let more=0,less=0;
  for(let i=0;i<n;i++){
   const pair=arms.map(api=>fight(api,i,kind));
   assert.equal(pair[0].initial,pair[1].initial);
   if(kind==='control')assert.deepEqual(pair[0],pair[1]);
   more+=+(pair[1].row.damage>pair[0].row.damage);less+=+(pair[1].row.damage<pair[0].row.damage);
   pair.forEach(({row},a)=>{for(const [k,v] of Object.entries(row))totals[a][k]=(totals[a][k]||0)+v;});
  }
  log({kind,n,more,less,totals});
 }
});
test('paired compiled Balanced FFA, identical initial states, alternating order',()=>{
 for(const n of quick?[100]:[36,100,1500])for(const benchmark of ['ffa-concentrated','ffa-distributed']){
  const ticks=quick?2:n===1500?2:90,warm=quick?1:n===1500?0:10;
  for(let i=0;i<(quick||n===1500?1:4);i++){
   const seed=8127+i;
   const runs=arms.map(api=>{
    const run=api.createCourse(seed,{worldPreset:'benchmark'+n,benchmark,utilities:true,workload:'balanced'});
    const h=api.attachCompiledTerrain(run.battle.arena);assert.ok(h);
    return {api,run,h,ms:[],live:0};
   });
   assert.equal(hash(runs[0].run.battle),hash(runs[1].run.battle));
   const sense=runs[0].run.battle.units.filter(u=>u.chassis.tactics?.combatsense).length;
   for(let k=0;k<warm+ticks;k++)for(const a of (i+k)%2?[1,0]:[0,1]){
    const {api,run,ms}=runs[a];assert.equal(run.status,'exploring');
    const start=performance.now();api.stepCourse(run);const elapsed=performance.now()-start;
    if(k>=warm){ms.push(elapsed);runs[a].live+=run.battle.units.filter(u=>u.hp>0).length;}
   }
   const results=runs.map(({run,h,ms,live})=>{
    h.detach();const units=run.battle.units;
    return {ms:ms.reduce((a,b)=>a+b)/ticks,p95:ms.sort((a,b)=>a-b)[Math.ceil(ticks*.95)-1],live:live/ticks,
     attacks:units.reduce((a,u)=>a+u.combatStats.attacks,0)};
   });
   log({benchmark,n,ticks,seed,sense,results});
  }
 }
});
